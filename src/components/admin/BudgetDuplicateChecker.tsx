import React, { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { AlertTriangle, Check, Trash2, Eye, ChevronDown, ChevronUp, FileText, Copy, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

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

type DuplicateGroup = {
  type: "expense" | "payment";
  matchReason: string;
  items: (Expense | Payment)[];
};

function getExpenseKey(e: Expense): string {
  return `${e.amount}-${e.currency}-${e.next_payment_date}-${e.name.toLowerCase().trim()}`;
}

function getPaymentKey(p: Payment): string {
  return `${p.amount}-${p.currency}-${p.paid_at?.slice(0, 10)}-${p.description.toLowerCase().trim()}`;
}

function findDuplicates(expenses: Expense[], payments: Payment[]): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];

  // --- Expense duplicates ---
  // Group by amount + currency + date + name
  const expByKey = new Map<string, Expense[]>();
  for (const e of expenses) {
    const key = getExpenseKey(e);
    const arr = expByKey.get(key) || [];
    arr.push(e);
    expByKey.set(key, arr);
  }
  for (const [, items] of expByKey) {
    if (items.length > 1) {
      groups.push({ type: "expense", matchReason: "Same name, amount, currency & date", items });
    }
  }

  // Expense duplicates by amount + currency + date only (different name)
  const expByAmountDate = new Map<string, Expense[]>();
  for (const e of expenses) {
    const key = `${e.amount}-${e.currency}-${e.next_payment_date}`;
    const arr = expByAmountDate.get(key) || [];
    arr.push(e);
    expByAmountDate.set(key, arr);
  }
  for (const [, items] of expByAmountDate) {
    if (items.length > 1) {
      // Avoid re-reporting exact-match groups
      const exactKey = getExpenseKey(items[0]);
      if (expByKey.get(exactKey)?.length === items.length) continue;
      groups.push({ type: "expense", matchReason: "Same amount, currency & date (different names)", items });
    }
  }

  // --- Payment duplicates ---
  // Group by amount + currency + date + description
  const payByKey = new Map<string, Payment[]>();
  for (const p of payments) {
    const key = getPaymentKey(p);
    const arr = payByKey.get(key) || [];
    arr.push(p);
    payByKey.set(key, arr);
  }
  for (const [, items] of payByKey) {
    if (items.length > 1) {
      groups.push({ type: "payment", matchReason: "Same description, amount, currency & date", items });
    }
  }

  // Payment duplicates by receipt number
  const payByReceipt = new Map<string, Payment[]>();
  for (const p of payments) {
    const rn = (p as any).receipt_number?.trim();
    if (!rn) continue;
    const arr = payByReceipt.get(rn) || [];
    arr.push(p);
    payByReceipt.set(rn, arr);
  }
  for (const [, items] of payByReceipt) {
    if (items.length > 1) {
      // Check if already caught by key match
      const keyMatch = getPaymentKey(items[0]);
      if (payByKey.get(keyMatch)?.length === items.length) continue;
      groups.push({ type: "payment", matchReason: "Same receipt number", items });
    }
  }

  // Payment duplicates by invoice number
  const payByInvoice = new Map<string, Payment[]>();
  for (const p of payments) {
    const inv = (p as any).invoice_number?.trim();
    if (!inv) continue;
    const arr = payByInvoice.get(inv) || [];
    arr.push(p);
    payByInvoice.set(inv, arr);
  }
  for (const [, items] of payByInvoice) {
    if (items.length > 1) {
      const keyMatch = getPaymentKey(items[0]);
      if (payByKey.get(keyMatch)?.length === items.length) continue;
      groups.push({ type: "payment", matchReason: "Same invoice number", items });
    }
  }

  return groups;
}

const CURRENCIES: Record<string, string> = {
  USD: "$", AUD: "A$", EUR: "€", GBP: "£", CAD: "C$", JPY: "¥",
  CHF: "Fr", NZD: "NZ$", SGD: "S$", INR: "₹", BRL: "R$", ZAR: "R",
};

interface BudgetDuplicateCheckerProps {
  expenses: Expense[];
  payments: Payment[];
  onRefresh: () => void;
}

const BudgetDuplicateChecker: React.FC<BudgetDuplicateCheckerProps> = ({ expenses, payments, onRefresh }) => {
  const [open, setOpen] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<number | null>(null);
  const [keepIds, setKeepIds] = useState<Record<number, string>>({});
  const [deleting, setDeleting] = useState(false);
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());

  const duplicateGroups = useMemo(() => findDuplicates(expenses, payments), [expenses, payments]);
  const totalDuplicates = duplicateGroups.reduce((s, g) => s + g.items.length - 1, 0);

  const toggleUnlock = async (item: Expense | Payment, type: "expense" | "payment") => {
    const table = type === "expense" ? "admin_expenses" : "admin_payments";
    const isCurrentlyLocked = (item as any).locked && !unlockedIds.has(item.id);
    
    if (isCurrentlyLocked) {
      // Unlock in DB
      const { error } = await supabase.from(table).update({ locked: false }).eq("id", item.id);
      if (error) {
        toast.error("Failed to unlock");
        return;
      }
      setUnlockedIds(prev => new Set(prev).add(item.id));
      toast.success("Unlocked for deletion");
    } else {
      // Re-lock in DB
      const { error } = await supabase.from(table).update({ locked: true }).eq("id", item.id);
      if (error) {
        toast.error("Failed to lock");
        return;
      }
      setUnlockedIds(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
    onRefresh();
  };

  const isItemLocked = (item: Expense | Payment) => {
    return (item as any).locked && !unlockedIds.has(item.id);
  };

  const selectKeep = (groupIdx: number, itemId: string) => {
    setKeepIds(prev => ({ ...prev, [groupIdx]: itemId }));
  };

  const handleDeleteDuplicate = async (groupIdx: number) => {
    const group = duplicateGroups[groupIdx];
    const keepId = keepIds[groupIdx];
    if (!keepId) { toast.error("Select which entry to keep first"); return; }

    const toDelete = group.items.filter(i => i.id !== keepId);
    setDeleting(true);

    let deletedCount = 0;
    let skippedCount = 0;

    try {
      const table = group.type === "expense" ? "admin_expenses" : "admin_payments";
      const idsToDelete: string[] = [];

      for (const item of toDelete) {
        if (isItemLocked(item)) {
          toast.error(`"${(item as Expense).name || (item as Payment).description}" is locked — use the unlock button first`);
          skippedCount++;
          continue;
        }
        idsToDelete.push(item.id);
      }

      if (idsToDelete.length > 0) {
        const { error, count } = await supabase
          .from(table)
          .delete()
          .in("id", idsToDelete);

        if (error) {
          console.error("Delete error:", error);
          toast.error(`Failed to delete: ${error.message}`);
          setDeleting(false);
          return;
        }
        deletedCount = idsToDelete.length;
      }

      if (deletedCount > 0) {
        toast.success(`Removed ${deletedCount} duplicate(s)${skippedCount > 0 ? `, ${skippedCount} locked` : ""}`);
        // Clear selection for this group
        setKeepIds(prev => {
          const next = { ...prev };
          delete next[groupIdx];
          return next;
        });
        onRefresh();
      } else if (skippedCount > 0) {
        toast.warning("All duplicates are locked — unlock them first");
      }
    } catch (err: any) {
      console.error("Delete failed:", err);
      toast.error("Failed to remove duplicates");
    }
    setDeleting(false);
  };

  const sym = (currency: string) => CURRENCIES[currency] || "$";

  const renderExpenseItem = (e: Expense, groupIdx: number) => {
    const isKept = keepIds[groupIdx] === e.id;
    return (
      <div
        key={e.id}
        onClick={() => selectKeep(groupIdx, e.id)}
        className={cn(
          "p-3 rounded-lg border-2 cursor-pointer transition-all",
          isKept
            ? "border-profit bg-profit/5 ring-1 ring-profit/30"
            : "border-border hover:border-primary/40"
        )}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium text-foreground">{e.icon} {e.name}</span>
          <div className="flex items-center gap-1.5">
            {isItemLocked(e) && (
              <button
                onClick={(ev) => { ev.stopPropagation(); toggleUnlock(e, "expense"); }}
                className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full flex items-center gap-1 hover:bg-amber-500/20 transition-colors"
              >
                <Lock className="w-3 h-3" /> Unlock
              </button>
            )}
            {(e as any).locked && unlockedIds.has(e.id) && (
              <button
                onClick={(ev) => { ev.stopPropagation(); toggleUnlock(e, "expense"); }}
                className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full flex items-center gap-1 hover:bg-primary/20 transition-colors"
              >
                <Unlock className="w-3 h-3" /> Unlocked
              </button>
            )}
            {isKept && (
              <span className="text-[10px] font-bold text-profit bg-profit/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Check className="w-3 h-3" /> KEEP
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
          <span>Amount: <span className="text-foreground font-mono">{sym(e.currency)}{e.amount.toFixed(2)}</span></span>
          <span>Currency: {e.currency}</span>
          <span>Date: {e.next_payment_date}</span>
          <span>Category: {e.category}</span>
          <span>Frequency: {e.frequency}</span>
          <span>Recurring: {e.is_recurring ? "Yes" : "No"}</span>
          {e.notes && <span className="col-span-2 truncate">Notes: {e.notes}</span>}
          <span className="col-span-2 text-[10px]">Created: {format(new Date(e.created_at), "dd MMM yyyy HH:mm")}</span>
        </div>
      </div>
    );
  };

  const renderPaymentItem = (p: Payment, groupIdx: number) => {
    const isKept = keepIds[groupIdx] === p.id;
    return (
      <div
        key={p.id}
        onClick={() => selectKeep(groupIdx, p.id)}
        className={cn(
          "p-3 rounded-lg border-2 cursor-pointer transition-all",
          isKept
            ? "border-profit bg-profit/5 ring-1 ring-profit/30"
            : "border-border hover:border-primary/40"
        )}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm font-medium text-foreground">{p.description}</span>
          <div className="flex items-center gap-1.5">
            {isItemLocked(p) && (
              <button
                onClick={(ev) => { ev.stopPropagation(); toggleUnlock(p, "payment"); }}
                className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full flex items-center gap-1 hover:bg-amber-500/20 transition-colors"
              >
                <Lock className="w-3 h-3" /> Unlock
              </button>
            )}
            {(p as any).locked && unlockedIds.has(p.id) && (
              <button
                onClick={(ev) => { ev.stopPropagation(); toggleUnlock(p, "payment"); }}
                className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full flex items-center gap-1 hover:bg-primary/20 transition-colors"
              >
                <Unlock className="w-3 h-3" /> Unlocked
              </button>
            )}
            {isKept && (
              <span className="text-[10px] font-bold text-profit bg-profit/10 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Check className="w-3 h-3" /> KEEP
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
          <span>Amount: <span className="text-foreground font-mono">{sym(p.currency)}{p.amount.toFixed(2)}</span></span>
          <span>Type: {p.payment_type}</span>
          <span>Paid: {format(new Date(p.paid_at), "dd MMM yyyy")}</span>
          <span>Currency: {p.currency}</span>
          {(p as any).invoice_number && <span>Invoice #: {(p as any).invoice_number}</span>}
          {(p as any).receipt_number && <span>Receipt #: {(p as any).receipt_number}</span>}
          {(p as any).receipt_url && (
            <span className="flex items-center gap-1"><FileText className="w-3 h-3 text-primary" /> Has document</span>
          )}
          <span>Confirmed: {p.confirmed ? "✅ Yes" : "No"}</span>
        </div>
      </div>
    );
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={cn("text-xs gap-1.5", totalDuplicates > 0 && "border-amber-500/50 text-amber-400 hover:bg-amber-500/10")}
        onClick={() => setOpen(true)}
      >
        <Copy className="w-3.5 h-3.5" />
        Check Duplicates
        {totalDuplicates > 0 && (
          <span className="ml-1 bg-amber-500/20 text-amber-400 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
            {totalDuplicates}
          </span>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <Copy className="w-4 h-4 text-primary" />
              Duplicate Entry Checker
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1">
            {duplicateGroups.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Check className="w-10 h-10 text-profit mx-auto" />
                <p className="text-sm font-medium text-foreground">No duplicates found!</p>
                <p className="text-xs text-muted-foreground">All expenses and payments look clean.</p>
              </div>
            ) : (
              <>
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-amber-400">
                      {duplicateGroups.length} potential duplicate group{duplicateGroups.length > 1 ? "s" : ""} found
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Click on the entry you want to <span className="text-profit font-semibold">keep</span>, then delete the rest.
                    </p>
                  </div>
                </div>

                {duplicateGroups.map((group, gIdx) => {
                  const isExpanded = expandedGroup === gIdx;
                  const firstItem = group.items[0];
                  const label = group.type === "expense"
                    ? (firstItem as Expense).name
                    : (firstItem as Payment).description;

                  return (
                    <div key={gIdx} className="border border-border rounded-xl overflow-hidden">
                      <button
                        onClick={() => setExpandedGroup(isExpanded ? null : gIdx)}
                        className="w-full flex items-center justify-between p-3 hover:bg-muted/30 transition-colors text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded-full",
                            group.type === "expense" ? "bg-primary/10 text-primary" : "bg-amber-500/10 text-amber-400"
                          )}>
                            {group.type === "expense" ? "EXPENSE" : "PAYMENT"}
                          </span>
                          <span className="text-sm font-medium text-foreground">{label}</span>
                          <span className="text-[10px] text-muted-foreground">× {group.items.length}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">{group.matchReason}</span>
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="p-3 pt-0 space-y-2">
                          <div className="space-y-2">
                            {group.items.map(item =>
                              group.type === "expense"
                                ? renderExpenseItem(item as Expense, gIdx)
                                : renderPaymentItem(item as Payment, gIdx)
                            )}
                          </div>

                          <div className="flex justify-end pt-2">
                            <Button
                              size="sm"
                              variant="destructive"
                              className="text-xs gap-1.5"
                              disabled={!keepIds[gIdx] || deleting}
                              onClick={() => handleDeleteDuplicate(gIdx)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {keepIds[gIdx]
                                ? `Delete ${group.items.length - 1} duplicate${group.items.length - 1 > 1 ? "s" : ""}`
                                : "Select one to keep first"
                              }
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default BudgetDuplicateChecker;
