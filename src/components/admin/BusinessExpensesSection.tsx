import React, { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Plus, Trash2, Edit2, X, Check, Tag, Calendar as CalendarIcon, Upload, FileText, Eye, Lock, Unlock } from "lucide-react";
import AdminAccountPicker from "./AdminAccountPicker";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { BUDGET_CHART_COLORS } from '@/lib/chartColors';
import KaleidConfirmCheckbox from "./KaleidConfirmCheckbox";

const ADMIN_CURRENCIES = [
  { value: "USD", symbol: "$" }, { value: "AUD", symbol: "A$" }, { value: "EUR", symbol: "€" },
  { value: "GBP", symbol: "£" }, { value: "CAD", symbol: "C$" }, { value: "JPY", symbol: "¥" },
  { value: "CHF", symbol: "Fr" }, { value: "NZD", symbol: "NZ$" }, { value: "SGD", symbol: "S$" },
  { value: "INR", symbol: "₹" }, { value: "BRL", symbol: "R$" }, { value: "ZAR", symbol: "R" },
];

function getCurrencySymbol(code: string) {
  return ADMIN_CURRENCIES.find(c => c.value === code)?.symbol || "$";
}

interface BusinessExpense {
  id: string; name: string; amount: number; currency: string; category: string;
  icon: string; notes: string; expense_date: string; frequency: string;
  is_recurring: boolean; receipt_number: string; invoice_number: string;
  receipt_url: string; locked: boolean; created_at: string;
}

interface BECategory {
  id: string; name: string; icon: string; sort_order: number;
}

const DEFAULT_CATEGORIES = ["Office", "Travel", "Meals", "Utilities", "Insurance", "Professional Services", "Equipment", "Supplies", "General"];
const FREQUENCIES = ["once", "weekly", "fortnightly", "monthly", "quarterly", "yearly"];
const ICONS = ["💼", "🏢", "✈️", "🍽️", "⚡", "🛡️", "🖨️", "📦", "🔧", "📋", "💡", "📞"];

interface Props { onSync?: () => void; }

const BusinessExpensesSection: React.FC<Props> = ({ onSync }) => {
  const { user } = useAuth();
  const [items, setItems] = useState<BusinessExpense[]>([]);
  const [categories, setCategories] = useState<BECategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BusinessExpense | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("General");
  const [icon, setIcon] = useState("💼");
  const [notes, setNotes] = useState("");
  const [expenseDate, setExpenseDate] = useState<Date>(new Date());
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState("once");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [paidFromAccount, setPaidFromAccount] = useState("");
  const [kaleidConfirmed, setKaleidConfirmed] = useState(false);
  const [kaleidConfirmedAt, setKaleidConfirmedAt] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("💼");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [itemsRes, catRes] = await Promise.all([
      supabase.from("admin_business_expenses" as any).select("*").order("expense_date", { ascending: false }),
      supabase.from("admin_business_expense_categories" as any).select("*").order("sort_order"),
    ]);
    if (itemsRes.data) setItems(itemsRes.data as any);
    if (catRes.data) setCategories(catRes.data as any);
    setLoading(false);
  };

  const allCategories = useMemo(() => {
    const custom = categories.map(c => c.name);
    return [...new Set([...DEFAULT_CATEGORIES, ...custom])];
  }, [categories]);

  const handleAddCategory = async () => {
    if (!newCatName.trim() || !user) return;
    await supabase.from("admin_business_expense_categories" as any).insert({
      name: newCatName.trim(), icon: newCatIcon, created_by: user.id, sort_order: categories.length,
    });
    toast.success(`Category "${newCatName.trim()}" added`);
    setNewCatName(""); setNewCatIcon("💼"); setShowCatForm(false);
    fetchAll();
  };

  const handleDeleteCategory = async (cat: BECategory) => {
    await supabase.from("admin_business_expense_categories" as any).delete().eq("id", cat.id);
    toast.success("Category removed");
    fetchAll();
  };

  const resetForm = () => {
    setName(""); setAmount(""); setCurrency("USD"); setCategory("General"); setIcon("💼");
    setNotes(""); setExpenseDate(new Date()); setIsRecurring(false); setFrequency("once");
    setReceiptNumber(""); setInvoiceNumber(""); setReceiptFile(null); setEditing(null); setShowForm(false); setPaidFromAccount("");
    setKaleidConfirmed(false); setKaleidConfirmedAt(null);
  };

  const uploadReceipt = async (file: File, itemId: string): Promise<string> => {
    const ext = file.name.split('.').pop();
    const path = `business/${itemId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("admin-receipts").upload(path, file);
    if (error) throw error;
    return path;
  };

  const handleSave = async () => {
    if (!name || !amount || !user) return;
    setUploading(true);
    try {
      const data: any = {
        name, amount: parseFloat(amount), currency, category, icon, notes,
        expense_date: format(expenseDate, "yyyy-MM-dd"),
        is_recurring: isRecurring, frequency: isRecurring ? frequency : "once",
        receipt_number: receiptNumber, invoice_number: invoiceNumber, created_by: user.id,
        kaleid_confirmed: kaleidConfirmed,
        kaleid_confirmed_at: kaleidConfirmed && !kaleidConfirmedAt ? new Date().toISOString() : kaleidConfirmedAt,
      };
      if (editing) {
        if (receiptFile) { data.receipt_url = await uploadReceipt(receiptFile, editing.id); }
        await supabase.from("admin_business_expenses" as any).update(data).eq("id", editing.id);
        toast.success("Expense updated");
      } else {
        const { data: inserted, error } = await supabase.from("admin_business_expenses" as any).insert(data).select().single();
        if (error) throw error;
        if (inserted && receiptFile) {
          const path = await uploadReceipt(receiptFile, (inserted as any).id);
          await supabase.from("admin_business_expenses" as any).update({ receipt_url: path }).eq("id", (inserted as any).id);
        }
        toast.success("Business expense added");
      }
      resetForm(); fetchAll(); onSync?.();
    } catch (err: any) { toast.error(err.message || "Failed to save"); }
    setUploading(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_business_expenses" as any).delete().eq("id", id);
    toast.success("Expense deleted"); fetchAll(); onSync?.();
  };

  const toggleLock = async (e: BusinessExpense) => {
    await supabase.from("admin_business_expenses" as any).update({ locked: !e.locked }).eq("id", e.id);
    toast.success(e.locked ? "Unlocked" : "Locked"); fetchAll();
  };

  const startEdit = (e: BusinessExpense) => {
    setEditing(e); setName(e.name); setAmount(String(e.amount)); setCurrency(e.currency);
    setCategory(e.category); setIcon(e.icon); setNotes(e.notes);
    setExpenseDate(new Date(e.expense_date)); setIsRecurring(e.is_recurring); setFrequency(e.frequency);
    setReceiptNumber(e.receipt_number || ""); setInvoiceNumber(e.invoice_number || "");
    setShowForm(true);
    setKaleidConfirmed((e as any).kaleid_confirmed || false);
    setKaleidConfirmedAt((e as any).kaleid_confirmed_at || null);
  };

  const viewReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load receipt");
  };

  const totalExpenses = useMemo(() => items.reduce((s, e) => s + e.amount, 0), [items]);
  const recurringCount = useMemo(() => items.filter(e => e.is_recurring).length, [items]);

  const donutData = useMemo(() => {
    const map: Record<string, number> = {};
    items.forEach(e => { map[e.category] = (map[e.category] || 0) + e.amount; });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [items]);

  if (loading) return <div className="text-center py-4 text-muted-foreground text-sm">Loading…</div>;

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">💼 Business Expenses</h3>
        <div className="flex gap-2">
          <button onClick={() => setShowCatForm(!showCatForm)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Tag className="w-3 h-3" /> Categories
          </button>
          <button onClick={() => { resetForm(); setShowForm(true); }} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
            <Plus className="w-3 h-3" /> Add Expense
          </button>
        </div>
      </div>

      {/* Category Manager */}
      {showCatForm && (
        <div className="bg-muted/50 border border-border rounded-lg p-3 space-y-3 animate-fade-in">
          <h4 className="text-xs font-bold text-foreground">Manage Categories</h4>
          <div className="flex flex-wrap gap-2">
            {allCategories.map(c => {
              const custom = categories.find(cat => cat.name === c);
              return (
                <span key={c} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-muted text-foreground border border-border">
                  {custom?.icon || "📁"} {c}
                  {custom && <button onClick={() => handleDeleteCategory(custom)} className="text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>}
                </span>
              );
            })}
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">New Category</label>
              <input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="e.g. Legal"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground"
                onKeyDown={e => { if (e.key === 'Enter') handleAddCategory(); }} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Icon</label>
              <div className="flex gap-1 mt-1">
                {ICONS.slice(0, 6).map(i => (
                  <button key={i} onClick={() => setNewCatIcon(i)}
                    className={cn("w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-colors",
                      newCatIcon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>{i}</button>
                ))}
              </div>
            </div>
            <Button size="sm" disabled={!newCatName.trim()} onClick={handleAddCategory}>Add</Button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg bg-muted/50 border border-border p-3">
          <div className="text-[10px] text-muted-foreground">Total Expenses</div>
          <div className="text-lg font-bold text-foreground font-mono">${totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="rounded-lg bg-muted/50 border border-border p-3">
          <div className="text-[10px] text-muted-foreground">Items</div>
          <div className="text-lg font-bold text-foreground">{items.length}</div>
        </div>
        <div className="rounded-lg bg-muted/50 border border-border p-3">
          <div className="text-[10px] text-muted-foreground">Recurring</div>
          <div className="text-lg font-bold text-foreground">{recurringCount}</div>
        </div>
      </div>

      {/* Donut */}
      {donutData.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-28 h-28">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={25} outerRadius={50} paddingAngle={2} stroke="none">
                  {donutData.map((_, i) => <Cell key={i} fill={BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => `$${v.toFixed(2)}`}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))", fontSize: 12 }}
                  itemStyle={{ color: "hsl(var(--foreground))" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2">
            {donutData.map((d, i) => (
              <span key={d.name} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length] }} />
                {d.name}: ${d.value.toFixed(2)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <div className="bg-muted/30 border border-border rounded-lg p-4 space-y-3 animate-fade-in">
          <h4 className="text-xs font-bold text-foreground">{editing ? "Edit Expense" : "Add Business Expense"}</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Office Rent"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Amount</label>
              <div className="flex gap-1 mt-1">
                <select value={currency} onChange={e => setCurrency(e.target.value)} className="w-20 px-2 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                  {ADMIN_CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.value}</option>)}
                </select>
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="500.00"
                  className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)} className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full mt-1 justify-start text-left font-normal text-sm h-[38px]">
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" /> {format(expenseDate, "dd MMM yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={expenseDate} onSelect={(d) => d && setExpenseDate(d)}
                    captionLayout="dropdown-buttons" fromYear={2020} toYear={2030} initialFocus className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Notes</label>
              <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Details..."
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Receipt #</label>
              <input value={receiptNumber} onChange={e => setReceiptNumber(e.target.value)} placeholder="REC-001"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Invoice #</label>
              <input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="INV-001"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
          </div>
          <AdminAccountPicker value={paidFromAccount} onChange={setPaidFromAccount} />

          {/* Upload */}
          <div>
            <label className="text-xs text-muted-foreground">Upload Receipt / Invoice</label>
            <div className="flex items-center gap-2 mt-1">
              <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
                onChange={e => { if (e.target.files?.[0]) setReceiptFile(e.target.files[0]); e.target.value = ""; }} />
              <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-3.5 h-3.5" /> {receiptFile ? "Change File" : "Choose File"}
              </Button>
              {receiptFile && (
                <span className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] bg-muted text-foreground border border-border">
                  <FileText className="w-3 h-3" /> {receiptFile.name}
                  <button onClick={() => setReceiptFile(null)} className="text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>
          </div>

          {/* Recurring */}
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} className="rounded border-border" />
              <span className="text-xs text-foreground">Recurring</span>
            </label>
            {isRecurring && (
              <select value={frequency} onChange={e => setFrequency(e.target.value)}
                className="px-3 py-1.5 text-xs bg-muted border border-border rounded-lg text-foreground capitalize">
                {FREQUENCIES.filter(f => f !== "once").map(f => <option key={f} value={f} className="capitalize">{f}</option>)}
              </select>
            )}
          </div>

          {/* Icon picker */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">Icon:</label>
            <div className="flex gap-1">
              {ICONS.slice(0, 8).map(i => (
                <button key={i} onClick={() => setIcon(i)}
                  className={cn("w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-colors",
                    icon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>{i}</button>
              ))}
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
          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} disabled={!name || !amount || uploading} size="sm" className="gap-1.5">
              <Check className="w-3.5 h-3.5" /> {uploading ? "Saving…" : editing ? "Update" : "Add"}
            </Button>
            <Button variant="ghost" size="sm" onClick={resetForm}>Cancel</Button>
          </div>
        </div>
      )}

      {/* List */}
      <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
        {items.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No business expenses yet.</p>}
        {items.map(item => (
          <div key={item.id} className="rounded-lg border border-border p-3 flex items-start gap-3 group transition-all hover:border-primary/30">
            <span className="text-xl mt-0.5">{item.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm text-foreground">{item.name}</span>
                {item.is_recurring && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold border border-blue-500/30 text-blue-400 capitalize">🔄 {item.frequency}</span>
                )}
                {item.locked && <Lock className="w-3 h-3 text-muted-foreground" />}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1">
                <span className="font-mono font-bold text-foreground">{getCurrencySymbol(item.currency)}{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                <span>{item.category}</span>
                {item.expense_date && <span>{item.expense_date}</span>}
                {item.receipt_number && <span className="font-mono">R# {item.receipt_number}</span>}
                {item.invoice_number && <span className="font-mono">I# {item.invoice_number}</span>}
              </div>
              {item.notes && <p className="text-[11px] text-muted-foreground mt-1 truncate">{item.notes}</p>}
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              {item.receipt_url && (
                <button onClick={() => viewReceipt(item.receipt_url)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"><Eye className="w-3.5 h-3.5" /></button>
              )}
              {!item.locked && (
                <>
                  <button onClick={() => startEdit(item)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button onClick={() => handleDelete(item.id)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                </>
              )}
              <button onClick={() => toggleLock(item)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                {item.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BusinessExpensesSection;
