import React, { useState, useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Plus, Trash2, Edit2, X, Check, Tag, Calendar as CalendarIcon, Upload, FileText, Eye, Lock, Unlock, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { BUDGET_CHART_COLORS, getCategoryColor, buildColorMap } from '@/lib/chartColors';
import CategoryColorPicker from '@/components/budget/CategoryColorPicker';

const ADMIN_CURRENCIES = [
  { value: "USD", symbol: "$" }, { value: "AUD", symbol: "A$" }, { value: "EUR", symbol: "€" },
  { value: "GBP", symbol: "£" }, { value: "CAD", symbol: "C$" }, { value: "JPY", symbol: "¥" },
  { value: "CHF", symbol: "Fr" }, { value: "NZD", symbol: "NZ$" }, { value: "SGD", symbol: "S$" },
  { value: "INR", symbol: "₹" }, { value: "BRL", symbol: "R$" }, { value: "ZAR", symbol: "R" },
];

function getCurrencySymbol(code: string) {
  return ADMIN_CURRENCIES.find(c => c.value === code)?.symbol || "$";
}

interface FuturePurchase {
  id: string;
  name: string;
  amount: number;
  currency: string;
  category: string;
  icon: string;
  notes: string;
  purchase_date: string;
  priority: string;
  status: string;
  receipt_number: string;
  invoice_number: string;
  receipt_url: string;
  created_at: string;
  locked: boolean;
}

const DEFAULT_CATEGORIES = ["Equipment", "Software", "Services", "Hardware", "Subscriptions", "Marketing", "Education", "General"];
const ICONS = ["🛒", "💻", "🖥️", "📱", "🎧", "📦", "🔧", "⚙️", "📡", "🎨", "📚", "💡"];
const PRIORITIES = ["low", "medium", "high", "urgent"];
const STATUSES = ["planned", "researching", "approved", "purchased", "cancelled"];

const PRIORITY_COLORS: Record<string, string> = {
  low: "text-muted-foreground bg-muted",
  medium: "text-foreground bg-primary/10",
  high: "text-orange-500 bg-orange-500/10",
  urgent: "text-destructive bg-destructive/10",
};

const STATUS_COLORS: Record<string, string> = {
  planned: "text-muted-foreground bg-muted",
  researching: "text-blue-400 bg-blue-400/10",
  approved: "text-profit bg-profit/10",
  purchased: "text-primary bg-primary/10",
  cancelled: "text-destructive bg-destructive/10 line-through",
};

interface FPCategory {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

const FuturePurchasesSection: React.FC = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<FuturePurchase[]>([]);
  const [categories, setCategories] = useState<FPCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FuturePurchase | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("General");
  const [icon, setIcon] = useState("🛒");
  const [notes, setNotes] = useState("");
  const [purchaseDate, setPurchaseDate] = useState<Date>(new Date());
  const [priority, setPriority] = useState("medium");
  const [status, setStatus] = useState("planned");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState("once");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [filterStatus, setFilterStatus] = useState<string | null>(null);

  // Category form
  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("🛒");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [itemsRes, catRes] = await Promise.all([
      supabase.from("admin_future_purchases" as any).select("*").order("purchase_date", { ascending: true }),
      supabase.from("admin_future_purchase_categories" as any).select("*").order("sort_order"),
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
    await supabase.from("admin_future_purchase_categories" as any).insert({
      name: newCatName.trim(), icon: newCatIcon, created_by: user.id, sort_order: categories.length,
    });
    toast.success(`Category "${newCatName.trim()}" added`);
    setNewCatName(""); setNewCatIcon("🛒"); setShowCatForm(false);
    fetchAll();
  };

  const handleDeleteCategory = async (cat: FPCategory) => {
    await supabase.from("admin_future_purchase_categories" as any).delete().eq("id", cat.id);
    toast.success("Category removed");
    fetchAll();
  };

  const FREQUENCIES = ["once", "weekly", "fortnightly", "monthly", "quarterly", "yearly"];

  const resetForm = () => {
    setName(""); setAmount(""); setCurrency("USD"); setCategory("General"); setIcon("🛒");
    setNotes(""); setPurchaseDate(new Date()); setPriority("medium"); setStatus("planned");
    setReceiptNumber(""); setInvoiceNumber(""); setReceiptFile(null); setEditing(null);
    setIsRecurring(false); setFrequency("once"); setShowForm(false);
  };

  const uploadReceipt = async (file: File, itemId: string): Promise<string> => {
    const ext = file.name.split('.').pop();
    const path = `future-purchases/${itemId}/${Date.now()}.${ext}`;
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
        purchase_date: format(purchaseDate, "yyyy-MM-dd"),
        priority, status, created_by: user.id,
        receipt_number: receiptNumber, invoice_number: invoiceNumber,
        is_recurring: isRecurring, frequency: isRecurring ? frequency : "once",
      };

      if (editing) {
        if (receiptFile) {
          const path = await uploadReceipt(receiptFile, editing.id);
          data.receipt_url = path;
        }
        await supabase.from("admin_future_purchases" as any).update(data).eq("id", editing.id);
        toast.success("Purchase updated");
      } else {
        const { data: inserted, error } = await supabase.from("admin_future_purchases" as any).insert(data).select().single();
        if (error) throw error;
        if (inserted && receiptFile) {
          const path = await uploadReceipt(receiptFile, (inserted as any).id);
          await supabase.from("admin_future_purchases" as any).update({ receipt_url: path }).eq("id", (inserted as any).id);
        }
        toast.success("Future purchase added");
      }
      resetForm();
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    }
    setUploading(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_future_purchases" as any).delete().eq("id", id);
    toast.success("Purchase deleted");
    fetchAll();
  };

  const toggleLock = async (e: FuturePurchase) => {
    await supabase.from("admin_future_purchases" as any).update({ locked: !e.locked }).eq("id", e.id);
    toast.success(e.locked ? "Unlocked" : "Locked");
    fetchAll();
  };

  const startEdit = (e: FuturePurchase) => {
    setEditing(e); setName(e.name); setAmount(String(e.amount)); setCurrency(e.currency);
    setCategory(e.category); setIcon(e.icon); setNotes(e.notes);
    setPurchaseDate(new Date(e.purchase_date)); setPriority(e.priority); setStatus(e.status);
    setReceiptNumber(e.receipt_number || ""); setInvoiceNumber(e.invoice_number || "");
    setIsRecurring((e as any).is_recurring || false); setFrequency((e as any).frequency || "once");
    setShowForm(true);
  };

  const viewReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load receipt");
  };

  const handleSyncToBudget = async (item: FuturePurchase) => {
    if (!user) return;
    try {
      // Insert into admin_business_expenses
      await supabase.from("admin_business_expenses" as any).insert({
        name: item.name,
        amount: item.amount,
        currency: item.currency,
        category: item.category,
        icon: item.icon,
        notes: `Synced from Future Purchases. ${item.notes}`.trim(),
        expense_date: item.purchase_date,
        is_recurring: (item as any).is_recurring || false,
        frequency: (item as any).frequency || "once",
        receipt_number: item.receipt_number,
        invoice_number: item.invoice_number,
        receipt_url: item.receipt_url,
        created_by: user.id,
      });
      // Mark as synced
      await supabase.from("admin_future_purchases" as any).update({ synced_to_budget: true }).eq("id", item.id);
      toast.success(`"${item.name}" synced to Business Expenses`);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to sync");
    }
  };

  const filtered = filterStatus ? items.filter(i => i.status === filterStatus) : items;
  const totalPlanned = useMemo(() => items.filter(i => i.status !== 'cancelled' && i.status !== 'purchased').reduce((s, e) => s + e.amount, 0), [items]);
  const totalPurchased = useMemo(() => items.filter(i => i.status === 'purchased').reduce((s, e) => s + e.amount, 0), [items]);

  const donutData = useMemo(() => {
    const map: Record<string, number> = {};
    items.filter(i => i.status !== 'cancelled').forEach(e => { map[e.category] = (map[e.category] || 0) + e.amount; });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [items]);

  if (loading) return <div className="text-center py-4 text-muted-foreground text-sm">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          🛒 Future Purchases
        </h3>
        <div className="flex gap-2">
          <button onClick={() => setShowCatForm(!showCatForm)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Tag className="w-3 h-3" /> Categories
          </button>
          <button onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
            <Plus className="w-3 h-3" /> Add Purchase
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
                  {custom && (
                    <button onClick={() => handleDeleteCategory(custom)} className="text-muted-foreground hover:text-destructive">
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="text-xs text-muted-foreground">New Category</label>
              <input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="e.g. Office"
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

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="rounded-lg bg-muted/50 border border-border p-3">
          <div className="text-[10px] text-muted-foreground">Planned Spend</div>
          <div className="text-lg font-bold text-foreground font-mono">${totalPlanned.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="rounded-lg bg-muted/50 border border-border p-3">
          <div className="text-[10px] text-muted-foreground">Already Purchased</div>
          <div className="text-lg font-bold text-profit font-mono">${totalPurchased.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
        </div>
        <div className="rounded-lg bg-muted/50 border border-border p-3">
          <div className="text-[10px] text-muted-foreground">Total Items</div>
          <div className="text-lg font-bold text-foreground">{items.length}</div>
        </div>
      </div>

      {/* Donut */}
      {donutData.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-32 h-32">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={donutData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={30} outerRadius={55} paddingAngle={2} stroke="none">
                  {donutData.map((entry, i) => (
                    <Cell key={entry.name} fill={BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `$${v.toFixed(2)}`} />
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

      {/* Status filter */}
      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setFilterStatus(null)} className={cn("px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors", !filterStatus ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
          All ({items.length})
        </button>
        {STATUSES.map(s => {
          const count = items.filter(i => i.status === s).length;
          return (
            <button key={s} onClick={() => setFilterStatus(s)} className={cn("px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors capitalize", filterStatus === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
              {s} ({count})
            </button>
          );
        })}
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
          <h4 className="text-xs font-bold text-foreground">{editing ? "Edit Purchase" : "Add Future Purchase"}</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. New Monitor"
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
              <label className="text-xs text-muted-foreground">Target Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full mt-1 justify-start text-left font-normal text-sm h-[38px]">
                    <CalendarIcon className="mr-2 h-3.5 w-3.5" />
                    {format(purchaseDate, "dd MMM yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={purchaseDate} onSelect={(d) => d && setPurchaseDate(d)}
                    captionLayout="dropdown-buttons" fromYear={2020} toYear={2030}
                    initialFocus className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Priority</label>
              <select value={priority} onChange={e => setPriority(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground capitalize">
                {PRIORITIES.map(p => <option key={p} value={p} className="capitalize">{p}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground capitalize">
                {STATUSES.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Notes</label>
              <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Links, specs, reasons..."
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
          </div>
          {/* Receipt/Invoice fields */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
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
          </div>

          {/* Recurring payment toggle */}
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)}
                className="rounded border-border" />
              <span className="text-xs text-foreground">Recurring Payment</span>
            </label>
            {isRecurring && (
              <select value={frequency} onChange={e => setFrequency(e.target.value)}
                className="px-3 py-1.5 text-xs bg-muted border border-border rounded-lg text-foreground capitalize">
                {FREQUENCIES.filter(f => f !== "once").map(f => <option key={f} value={f} className="capitalize">{f}</option>)}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">Icon:</label>
            <div className="flex gap-1">
              {ICONS.slice(0, 8).map(i => (
                <button key={i} onClick={() => setIcon(i)}
                  className={cn("w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-colors",
                    icon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
                  {i}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} disabled={!name || !amount || uploading} size="sm" className="gap-1.5">
              <Check className="w-3.5 h-3.5" /> {uploading ? "Saving…" : editing ? "Update" : "Add"} Purchase
            </Button>
            <Button variant="ghost" size="sm" onClick={resetForm}>Cancel</Button>
          </div>
        </div>
      )}

      {/* List */}
      <div className="space-y-2">
        {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-6">No future purchases yet.</p>}
        {filtered.map(item => (
          <div key={item.id} className={cn("rounded-xl border border-border bg-card p-3 flex items-start gap-3 group transition-all hover:border-primary/30", item.status === 'cancelled' && "opacity-60")}>
            <span className="text-xl mt-0.5">{item.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={cn("font-semibold text-sm text-foreground", item.status === 'cancelled' && "line-through")}>{item.name}</span>
                <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold capitalize", PRIORITY_COLORS[item.priority] || "")}>
                  {item.priority}
                </span>
                <span className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold capitalize", STATUS_COLORS[item.status] || "")}>
                  {item.status}
                </span>
                {item.locked && <Lock className="w-3 h-3 text-muted-foreground" />}
                {(item as any).synced_to_budget && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold border border-green-500/30 text-green-400">✓ In Budget</span>
                )}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1">
                <span className="font-mono font-bold text-foreground">{getCurrencySymbol(item.currency)}{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                <span>{item.category}</span>
                {item.purchase_date && <span>Target: {item.purchase_date}</span>}
                {(item as any).is_recurring && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold border border-blue-500/30 text-blue-400 capitalize">
                    🔄 {(item as any).frequency}
                  </span>
                )}
                {item.receipt_number && <span className="font-mono">R# {item.receipt_number}</span>}
                {item.invoice_number && <span className="font-mono">I# {item.invoice_number}</span>}
              </div>
              {item.notes && <p className="text-[11px] text-muted-foreground mt-1 truncate">{item.notes}</p>}
            </div>
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
              {item.receipt_url && (
                <button onClick={() => viewReceipt(item.receipt_url)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                  <Eye className="w-3.5 h-3.5" />
                </button>
              )}
              {!item.locked && (
                <>
                  <button onClick={() => startEdit(item)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(item.id)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <button onClick={() => toggleLock(item)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                {item.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              {!(item as any).synced_to_budget && item.status !== 'cancelled' && (
                <button onClick={() => handleSyncToBudget(item)} title="Sync to Business Expenses"
                  className="p-1.5 rounded-lg hover:bg-primary/20 text-primary transition-colors">
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FuturePurchasesSection;
