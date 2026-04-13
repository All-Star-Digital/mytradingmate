import React, { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Upload, FileText, Eye, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import KaleidConfirmCheckbox from "./KaleidConfirmCheckbox";

interface Payment {
  id: string;
  expense_id: string | null;
  description: string;
  amount: number;
  currency: string;
  payment_type: string;
  paid_at: string;
  locked: boolean;
  confirmed: boolean;
  receipt_url?: string;
  invoice_number?: string;
  receipt_number?: string;
}

interface PaymentEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  payment: Payment;
  currencies: { value: string; symbol: string }[];
  onSaved: () => void;
}

const PaymentEditDialog: React.FC<PaymentEditDialogProps> = ({ open, onOpenChange, payment, currencies, onSaved }) => {
  const [description, setDescription] = useState(payment.description);
  const [amount, setAmount] = useState(String(payment.amount));
  const [currency, setCurrency] = useState(payment.currency);
  const [paidAt, setPaidAt] = useState(payment.paid_at?.slice(0, 10) || "");
  const [paymentType, setPaymentType] = useState(payment.payment_type);
  const [invoiceNumber, setInvoiceNumber] = useState(payment.invoice_number || "");
  const [receiptNumber, setReceiptNumber] = useState(payment.receipt_number || "");
  const [receiptUrl, setReceiptUrl] = useState(payment.receipt_url || "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [kaleidConfirmed, setKaleidConfirmed] = useState((payment as any).kaleid_confirmed || false);
  const [kaleidConfirmedAt, setKaleidConfirmedAt] = useState<string | null>((payment as any).kaleid_confirmed_at || null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const path = `payments/${payment.id}/${Date.now()}_${file.name}`;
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
    toast.success("Receipt removed");
  };

  const handleSave = async () => {
    if (!description.trim() || !amount) return;
    setSaving(true);
    const hasDocumentation = !!(invoiceNumber.trim() || receiptNumber.trim() || receiptUrl);
    const { error } = await supabase.from("admin_payments").update({
      description: description.trim(),
      amount: parseFloat(amount),
      currency,
      paid_at: paidAt || payment.paid_at,
      payment_type: paymentType,
      invoice_number: invoiceNumber.trim(),
      receipt_number: receiptNumber.trim(),
      receipt_url: receiptUrl,
      confirmed: hasDocumentation ? true : payment.confirmed,
      locked: hasDocumentation ? true : payment.locked,
      kaleid_confirmed: kaleidConfirmed,
      kaleid_confirmed_at: kaleidConfirmed && !kaleidConfirmedAt ? new Date().toISOString() : kaleidConfirmedAt,
    }).eq("id", payment.id);
    setSaving(false);
    if (error) { toast.error("Save failed"); return; }
    toast.success("Payment updated");
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">Edit Payment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Description</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} className="mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Amount</Label>
              <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Currency</Label>
              <select value={currency} onChange={e => setCurrency(e.target.value)}
                className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                {currencies.map(c => <option key={c.value} value={c.value}>{c.value}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Date Paid</Label>
              <Input type="date" value={paidAt} onChange={e => setPaidAt(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Type</Label>
              <select value={paymentType} onChange={e => setPaymentType(e.target.value)}
                className="mt-1 w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="one-off">One-off</option>
                <option value="recurring">Recurring</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Invoice #</Label>
              <Input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="INV-001" className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Receipt #</Label>
              <Input value={receiptNumber} onChange={e => setReceiptNumber(e.target.value)} placeholder="REC-001" className="mt-1" />
            </div>
          </div>

          {/* Receipt / Invoice Upload */}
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
        </div>
        <KaleidConfirmCheckbox
          checked={kaleidConfirmed}
          onCheckedChange={(checked) => {
            setKaleidConfirmed(checked);
            if (checked && !kaleidConfirmedAt) setKaleidConfirmedAt(new Date().toISOString());
            if (!checked) setKaleidConfirmedAt(null);
          }}
          confirmedAt={kaleidConfirmedAt}
        />
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PaymentEditDialog;
