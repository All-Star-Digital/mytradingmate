import React, { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Upload, FileText, Eye, Trash2, Check } from "lucide-react";

interface Expense {
  id: string;
  name: string;
  amount: number;
  currency: string;
  category: string;
  icon: string;
  frequency: string;
  next_payment_date: string;
  is_recurring: boolean;
  is_paid: boolean;
  notes: string;
  created_at: string;
  document_urls: string[];
  locked: boolean;
}

interface ConfirmPaidDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Expense | null;
  currencySymbol: string;
  onConfirm: (expense: Expense, details: {
    receiptNumber: string;
    invoiceNumber: string;
    receiptUrl: string;
    kaleidConfirmed: boolean;
  }) => void;
}

const ConfirmPaidDialog: React.FC<ConfirmPaidDialogProps> = ({
  open, onOpenChange, expense, currencySymbol, onConfirm,
}) => {
  const [receiptNumber, setReceiptNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [kaleidConfirmed, setKaleidConfirmed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setReceiptNumber("");
    setInvoiceNumber("");
    setReceiptUrl("");
    setKaleidConfirmed(false);
  };

  const handleUpload = async (file: File) => {
    if (!expense) return;
    setUploading(true);
    try {
      const path = `payments/${expense.id}/${Date.now()}_${file.name}`;
      const { error } = await supabase.storage.from("admin-receipts").upload(path, file);
      if (error) { toast.error("Upload failed"); setUploading(false); return; }
      setReceiptUrl(path);
      toast.success("File uploaded");
    } catch {
      toast.error("Upload failed");
    }
    setUploading(false);
  };

  const viewReceipt = async () => {
    if (!receiptUrl) return;
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(receiptUrl, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load file");
  };

  const removeReceipt = async () => {
    if (!receiptUrl) return;
    await supabase.storage.from("admin-receipts").remove([receiptUrl]);
    setReceiptUrl("");
    toast.success("File removed");
  };

  const handleConfirm = () => {
    if (!expense) return;
    onConfirm(expense, { receiptNumber, invoiceNumber, receiptUrl, kaleidConfirmed });
    resetForm();
    onOpenChange(false);
  };

  if (!expense) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Check className="w-4 h-4 text-profit" />
            Confirm Payment
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Payment summary */}
          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
            <p className="text-sm font-medium">{expense.icon} {expense.name}</p>
            <p className="text-lg font-bold text-profit">{currencySymbol}{expense.amount.toFixed(2)} <span className="text-xs text-muted-foreground font-normal">{expense.currency}</span></p>
            <p className="text-xs text-muted-foreground capitalize">{expense.frequency} • Due {expense.next_payment_date}</p>
          </div>

          {/* Receipt & Invoice numbers */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Receipt #</Label>
              <Input value={receiptNumber} onChange={e => setReceiptNumber(e.target.value)} placeholder="REC-001" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Invoice #</Label>
              <Input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="INV-001" className="mt-1" />
            </div>
          </div>

          {/* File upload */}
          <div className="border border-border rounded-lg p-3 space-y-2">
            <Label className="text-xs font-semibold flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-primary" /> Receipt / Invoice Document
            </Label>
            <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
              onChange={e => { if (e.target.files?.[0]) handleUpload(e.target.files[0]); e.target.value = ""; }} />
            {receiptUrl ? (
              <div className="flex items-center gap-2 text-xs">
                <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate flex-1 text-foreground">{receiptUrl.split("/").pop()}</span>
                <button onClick={viewReceipt} className="p-1 rounded hover:bg-primary/20 text-primary"><Eye className="w-3.5 h-3.5" /></button>
                <button onClick={removeReceipt} className="p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ) : (
              <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
                <Upload className="w-3.5 h-3.5" /> {uploading ? "Uploading…" : "Upload Document"}
              </Button>
            )}
          </div>

          {/* Kaleid Software checkbox */}
          <div className="flex items-start gap-3 border border-border rounded-lg p-3">
            <Checkbox
              id="kaleid-confirm"
              checked={kaleidConfirmed}
              onCheckedChange={(checked) => setKaleidConfirmed(checked === true)}
              className="mt-0.5"
            />
            <label htmlFor="kaleid-confirm" className="text-xs leading-relaxed cursor-pointer">
              I confirm that payment details have been recorded in <span className="font-semibold text-primary">Kaleid Software</span>
            </label>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={() => { resetForm(); onOpenChange(false); }}>Cancel</Button>
          <Button size="sm" onClick={handleConfirm} className="bg-profit hover:bg-profit/90 text-white gap-1.5">
            <Check className="w-3.5 h-3.5" /> Confirm Paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ConfirmPaidDialog;
