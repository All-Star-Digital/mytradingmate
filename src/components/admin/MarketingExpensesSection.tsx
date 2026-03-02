import React, { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Plus, Trash2, Edit2, X, Tag, Calendar as CalendarIcon, Upload, FileText, Eye, Lock, Unlock } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const ADMIN_CURRENCIES = [
  { value: "USD", symbol: "$" }, { value: "AUD", symbol: "A$" }, { value: "EUR", symbol: "€" },
  { value: "GBP", symbol: "£" }, { value: "CAD", symbol: "C$" }, { value: "JPY", symbol: "¥" },
  { value: "CHF", symbol: "Fr" }, { value: "NZD", symbol: "NZ$" }, { value: "SGD", symbol: "S$" },
  { value: "INR", symbol: "₹" }, { value: "BRL", symbol: "R$" }, { value: "ZAR", symbol: "R" },
];

function getCurrencySymbol(code: string) {
  return ADMIN_CURRENCIES.find(c => c.value === code)?.symbol || "$";
}

interface MarketingExpense {
  id: string;
  name: string;
  amount: number;
  currency: string;
  category: string;
  icon: string;
  notes: string;
  expense_date: string;
  is_recurring: boolean;
  frequency: string;
  receipt_number: string;
  invoice_number: string;
  receipt_url: string;
  locked: boolean;
  contact_campaign_id: string | null;
  created_at: string;
}

interface MktCategory {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

const DEFAULT_CATEGORIES = ["Campaign", "Influencer", "Ads", "Content", "Events", "PR", "General"];
const ICONS = ["📣", "📢", "🎯", "📱", "💰", "🎪", "📰", "🤝", "🎨", "📊", "🔊", "🏷️"];
const DONUT_COLORS = [
  "hsl(var(--primary))", "hsl(142, 71%, 45%)", "hsl(217, 91%, 60%)", "hsl(45, 93%, 47%)",
  "hsl(280, 67%, 55%)", "hsl(0, 84%, 60%)", "hsl(180, 70%, 45%)", "hsl(330, 80%, 55%)",
];

const MarketingExpensesSection: React.FC = () => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<MarketingExpense[]>([]);
  const [categories, setCategories] = useState<MktCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<MarketingExpense | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("General");
  const [icon, setIcon] = useState("📣");
  const [notes, setNotes] = useState("");
  const [expenseDate, setExpenseDate] = useState<Date>(new Date());
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState("monthly");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📣");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [expRes, catRes] = await Promise.all([
      supabase.from("admin_marketing_expenses" as any).select("*").order("expense_date", { ascending: false }),
      supabase.from("admin_marketing_categories" as any).select("*").order("sort_order"),
    ]);
    if (expRes.data) setExpenses(expRes.data as any[]);
    if (catRes.data) setCategories(catRes.data as any[]);
    setLoading(false);
  };

  const allCategories = useMemo(() => {
    const custom = categories.map(c => c.name);
    return [...new Set([...DEFAULT_CATEGORIES, ...custom])];
  }, [categories]);

  const resetForm = () => {
    setName(""); setAmount(""); setCurrency("USD"); setCategory("General"); setIcon("📣");
    setNotes(""); setExpenseDate(new Date()); setIsRecurring(false);
    setFrequency("monthly"); setReceiptNumber(""); setInvoiceNumber("");
    setReceiptFile(null); setEditing(null); setShowForm(false);
  };

  const uploadReceipt = async (file: File, expenseId: string): Promise<string> => {
    const ext = file.name.split('.').pop();
    const path = `marketing/${expenseId}/${Date.now()}.${ext}`;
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
        is_recurring: isRecurring, frequency, created_by: user.id,
        receipt_number: receiptNumber, invoice_number: invoiceNumber,
      };

      if (editing) {
        if (receiptFile) {
          data.receipt_url = await uploadReceipt(receiptFile, editing.id);
        }
        await supabase.from("admin_marketing_expenses" as any).update(data).eq("id", editing.id);
        toast.success("Marketing expense updated");
      } else {
        const { data: inserted, error } = await supabase.from("admin_marketing_expenses" as any).insert(data).select().single();
        if (error) throw error;
        if (receiptFile && inserted) {
          const path = await uploadReceipt(receiptFile, (inserted as any).id);
          await supabase.from("admin_marketing_expenses" as any).update({ receipt_url: path }).eq("id", (inserted as any).id);
        }
        toast.success("Marketing expense added");
      }
      resetForm(); fetchAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    }
    setUploading(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_marketing_expenses" as any).delete().eq("id", id);
    toast.success("Expense deleted"); fetchAll();
  };

  const toggleLock = async (e: MarketingExpense) => {
    await supabase.from("admin_marketing_expenses" as any).update({ locked: !e.locked }).eq("id", e.id);
    toast.success(e.locked ? "Unlocked" : "Locked"); fetchAll();
  };

  const startEdit = (e: MarketingExpense) => {
    if (e.locked) { toast.error("Unlock to edit"); return; }
    setEditing(e); setName(e.name); setAmount(String(e.amount)); setCurrency(e.currency);
    setCategory(e.category); setIcon(e.icon); setNotes(e.notes);
    setExpenseDate(new Date(e.expense_date)); setIsRecurring(e.is_recurring);
    setFrequency(e.frequency); setReceiptNumber(e.receipt_number || "");
    setInvoiceNumber(e.invoice_number || ""); setShowForm(true);
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim() || !user) return;
    await supabase.from("admin_marketing_categories" as any).insert({
      name: newCatName.trim(), icon: newCatIcon, created_by: user.id, sort_order: categories.length,
    } as any);
    toast.success(`Category "${newCatName.trim()}" added`);
    setNewCatName(""); setNewCatIcon("📣"); setShowCatForm(false); fetchAll();
  };

  const handleDeleteCategory = async (id: string) => {
    await supabase.from("admin_marketing_categories" as any).delete().eq("id", id);
    toast.success("Category removed"); fetchAll();
  };

  const viewReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load receipt");
  };

  const totalSpent = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const donutData = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach(e => { map[e.category] = (map[e.category] || 0) + e.amount; });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [expenses]);

  if (loading) return <div className="text-center py-4 text-muted-foreground text-sm">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          📣 Marketing Expenses
        </h3>
        <div className="flex gap-2">
          <button onClick={() => setShowCatForm(!showCatForm)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Tag className="w-3 h-3" /> Categories
          </button>
          <button onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
            <Plus className="w-3 h-3" /> Add Expense
          </button>
        </div>
      </div>

      {/* Category Manager */}
      {showCatForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
          <h4 className="text-xs font-bold text-foreground">Manage Categories</h4>
          <div className="flex flex-wrap gap-2">
            {allCategories.map(c => {
              const custom = categories.find(cat => cat.name === c);
              return (
                <span key={c} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-muted text-foreground border border-border">
                  {custom?.icon || "📁"} {c}
                  {custom && <button onClick={() => handleDeleteCategory(custom.id)} className="text-muted-foreground hover:text-red-400"><X className="w-3 h-3" /></button>}
                </span>
              );
            })}
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">New Category</label>
              <input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="e.g. Sponsorship"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground"
                onKeyDown={e => { if (e.key === 'Enter') handleAddCategory(); }} />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Icon</label>
              <div className="flex gap-1 mt-1">
                {ICONS.slice(0, 6).map(i => (
                  <button key={i} onClick={() => setNewCatIcon(i)}
                    className={cn("w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-colors",
                      newCatIcon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
                    {i}
                  </button>
                ))}
              </div>
            </div>
            <Button size="sm" disabled={!newCatName.trim()} onClick={handleAddCategory}>Add</Button>
          </div>
        </div>
      )}

      {/* Expense Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
          <h4 className="text-xs font-bold text-foreground">{editing ? "Edit Marketing Expense" : "Add Marketing Expense"}</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Instagram Ad"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Amount</label>
              <div className="flex gap-1 mt-1">
                <select value={currency} onChange={e => setCurrency(e.target.value)}
                  className="w-20 px-2 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                  {ADMIN_CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.value}</option>)}
                </select>
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="500.00"
                  className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Category</label>
              <select value={category} onChange={e => setCategory(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full mt-1 justify-start text-left font-normal text-sm h-[38px]">
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {format(expenseDate, "dd MMM yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={expenseDate} onSelect={(d) => d && setExpenseDate(d)}
                    initialFocus className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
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
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Upload Receipt</label>
              <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
                onChange={e => { if (e.target.files?.[0]) setReceiptFile(e.target.files[0]); }} />
              <div className="flex items-center gap-2 mt-1">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-[38px]" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" /> {receiptFile ? receiptFile.name : "Choose file"}
                </Button>
                {receiptFile && <button onClick={() => setReceiptFile(null)} className="text-muted-foreground hover:text-destructive"><X className="w-3.5 h-3.5" /></button>}
              </div>
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">Notes</label>
            <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes"
              className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={resetForm} className="px-4 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground border border-border">Cancel</button>
            <button onClick={handleSave} disabled={uploading}
              className="px-4 py-1.5 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
              {uploading ? "Saving..." : editing ? "Update" : "Add Expense"}
            </button>
          </div>
        </div>
      )}

      {/* Summary + Donut */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <p className="text-xs text-muted-foreground mb-1">Total Marketing Spend</p>
          <p className="text-2xl font-bold text-foreground font-mono">${totalSpent.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground">{expenses.length} expense{expenses.length !== 1 ? "s" : ""}</p>
        </div>
        {donutData.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground mb-2">By Category</p>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donutData} dataKey="value" cx="50%" cy="50%" innerRadius={25} outerRadius={40} paddingAngle={2}>
                      {donutData.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => `$${v.toFixed(2)}`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1">
                {donutData.map((d, i) => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                      {d.name}
                    </span>
                    <span className="font-mono text-foreground">${d.value.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expense List */}
      {expenses.length === 0 && !showForm ? (
        <div className="bg-muted/30 border border-border rounded-xl p-6 text-center text-sm text-muted-foreground">
          No marketing expenses yet. Expenses from campaign costs will appear here automatically.
        </div>
      ) : (
        <div className="space-y-2">
          {expenses.map(e => (
            <div key={e.id} className="bg-card border border-border rounded-xl p-3 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-lg">{e.icon}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{e.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {e.category} · {e.expense_date}
                    {e.receipt_number && ` · Rec: ${e.receipt_number}`}
                    {e.invoice_number && ` · Inv: ${e.invoice_number}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-bold font-mono text-foreground">
                  {getCurrencySymbol(e.currency)}{e.amount.toFixed(2)}
                </span>
                {e.receipt_url && (
                  <button onClick={() => viewReceipt(e.receipt_url)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="View receipt">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={() => toggleLock(e)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                  {e.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                {!e.locked && (
                  <>
                    <button onClick={() => startEdit(e)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => handleDelete(e.id)} className="p-1 rounded hover:bg-muted text-destructive/50 hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MarketingExpensesSection;
