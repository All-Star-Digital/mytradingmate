import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Plus, Trash2, Edit2, X, Check, Tag, Calendar as CalendarIcon, Upload, FileText, Eye, Lock, Unlock, Download } from "lucide-react";
import { downloadCSV } from "@/lib/csvExport";
import AdminAccountPicker from "./AdminAccountPicker";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { BUDGET_CHART_COLORS, getCategoryColor, buildColorMap } from '@/lib/chartColors';
import CategoryColorPicker from '@/components/budget/CategoryColorPicker';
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

interface DevExpense {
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
  created_at: string;
  locked: boolean;
}

interface DevCategory {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

const DEFAULT_CATEGORIES = ["Development", "Design", "Hosting", "Domain", "Software", "Marketing", "Legal", "General"];
const ICONS = ["🏗️", "💻", "🎨", "🌐", "🔧", "📡", "⚖️", "📊", "🛡️", "💳", "📱", "🖥️"];
// Colors now imported from @/lib/chartColors

const DevExpensesSection: React.FC<{ onSync?: () => void }> = ({ onSync }) => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<DevExpense[]>([]);
  const [categories, setCategories] = useState<DevCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DevExpense | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("General");
  const [icon, setIcon] = useState("🏗️");
  const [notes, setNotes] = useState("");
  const [expenseDate, setExpenseDate] = useState<Date>(new Date());
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState("monthly");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptNumFile, setReceiptNumFile] = useState<File | null>(null);
  const [invoiceNumFile, setInvoiceNumFile] = useState<File | null>(null);
  const [notesDocFile, setNotesDocFile] = useState<File | null>(null);
  const [paidFromAccount, setPaidFromAccount] = useState("");
  const [kaleidConfirmed, setKaleidConfirmed] = useState(false);
  const [kaleidConfirmedAt, setKaleidConfirmedAt] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const receiptNumFileRef = useRef<HTMLInputElement>(null);
  const invoiceNumFileRef = useRef<HTMLInputElement>(null);
  const notesDocFileRef = useRef<HTMLInputElement>(null);

  // New category form
  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("🏗️");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [expRes, catRes, mktCatRes] = await Promise.all([
      supabase.from("admin_dev_expenses").select("*").order("expense_date", { ascending: false }),
      supabase.from("admin_dev_categories").select("*").order("sort_order"),
      supabase.from("admin_marketing_categories").select("*").order("sort_order"),
    ]);
    if (expRes.data) setExpenses(expRes.data as DevExpense[]);
    const devCats = (catRes.data || []) as DevCategory[];
    const mktCats = (mktCatRes.data || []) as DevCategory[];
    // Merge both tables, deduplicate by name (dev takes priority)
    const seen = new Set(devCats.map(c => c.name));
    const merged = [...devCats, ...mktCats.filter(c => !seen.has(c.name))];
    setCategories(merged);
    setLoading(false);
  };

  const allCategories = useMemo(() => {
    const custom = categories.map(c => c.name);
    return [...new Set([...DEFAULT_CATEGORIES, ...custom])];
  }, [categories]);

  const resetForm = () => {
    setName(""); setAmount(""); setCurrency("USD"); setCategory("General"); setIcon("🏗️");
    setNotes(""); setExpenseDate(new Date()); setIsRecurring(false);
    setFrequency("monthly"); setReceiptNumber(""); setInvoiceNumber("");
    setReceiptFile(null); setReceiptNumFile(null); setInvoiceNumFile(null);
    setNotesDocFile(null); setEditing(null); setShowForm(false); setPaidFromAccount("");
    setKaleidConfirmed(false); setKaleidConfirmedAt(null);
  };

  const uploadReceipt = async (file: File, expenseId: string): Promise<string> => {
    const ext = file.name.split('.').pop();
    const path = `${expenseId}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("admin-receipts").upload(path, file);
    if (error) throw error;
    return path;
  };

  const syncToRecurringPayments = async (expenseData: any, expenseId: string) => {
    if (!user) return;
    const syncNote = `Auto-synced from Dev Expenses (${expenseId})`;
    // Check if already synced
    const { data: existing } = await supabase.from("admin_expenses")
      .select("id").eq("notes", syncNote).limit(1);
    
    if (!expenseData.is_recurring) {
      // Remove synced entry if no longer recurring
      if (existing && existing.length > 0) {
        await supabase.from("admin_expenses").delete().eq("id", existing[0].id);
      }
      return;
    }

    const payload = {
      name: `🏗️ ${expenseData.name}`,
      amount: expenseData.amount,
      currency: expenseData.currency,
      category: expenseData.category || "Development",
      icon: expenseData.icon || "🏗️",
      frequency: expenseData.frequency,
      next_payment_date: expenseData.expense_date,
      is_recurring: true,
      notes: syncNote,
      created_by: user.id,
    };

    if (existing && existing.length > 0) {
      await supabase.from("admin_expenses").update(payload).eq("id", existing[0].id);
    } else {
      await supabase.from("admin_expenses").insert(payload);
      await supabase.from("notifications" as any).insert({
        user_id: user.id,
        title: "🏗️ Recurring Dev Expense Added",
        message: `"${expenseData.name}" has been added to your recurring payments. Due reminders will be sent 7 days before.`,
      });
    }
    onSync?.();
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
        kaleid_confirmed: kaleidConfirmed,
        kaleid_confirmed_at: kaleidConfirmed && !kaleidConfirmedAt ? new Date().toISOString() : kaleidConfirmedAt,
      };

      if (editing) {
        const filesToUpload = [receiptFile, receiptNumFile, invoiceNumFile, notesDocFile].filter(Boolean) as File[];
        let lastUploadedPath = "";
        for (const file of filesToUpload) {
          const path = await uploadReceipt(file, editing.id);
          lastUploadedPath = path;
          if (file === receiptFile) data.receipt_url = path;
        }
        // If files were uploaded but no main receiptFile, still save the path
        if (lastUploadedPath && !receiptFile) {
          data.receipt_url = lastUploadedPath;
        }
        await supabase.from("admin_dev_expenses").update(data).eq("id", editing.id);
        // Sync recurring on edit too
        await syncToRecurringPayments({ ...data, expense_date: format(expenseDate, "yyyy-MM-dd") }, editing.id);
        toast.success("Expense updated");
      } else {
        const { data: inserted, error } = await supabase.from("admin_dev_expenses").insert(data).select().single();
        if (error) throw error;
        if (inserted) {
          const filesToUpload = [receiptFile, receiptNumFile, invoiceNumFile, notesDocFile].filter(Boolean) as File[];
          let lastUploadedPath = "";
          for (const file of filesToUpload) {
            const path = await uploadReceipt(file, inserted.id);
            lastUploadedPath = path;
            if (file === receiptFile) {
              await supabase.from("admin_dev_expenses").update({ receipt_url: path }).eq("id", inserted.id);
            }
          }
          // If files were uploaded but no main receiptFile, still save the path
          if (lastUploadedPath && !receiptFile) {
            await supabase.from("admin_dev_expenses").update({ receipt_url: lastUploadedPath }).eq("id", inserted.id);
          }
          // Auto-sync recurring to admin_expenses
          await syncToRecurringPayments({ ...data, expense_date: format(expenseDate, "yyyy-MM-dd") }, inserted.id);
        }
        toast.success("Startup expense added");
      }
      resetForm();
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    }
    setUploading(false);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_dev_expenses").delete().eq("id", id);
    toast.success("Expense deleted");
    fetchAll();
  };

  const toggleLock = async (e: DevExpense) => {
    await supabase.from("admin_dev_expenses").update({ locked: !e.locked }).eq("id", e.id);
    toast.success(e.locked ? "Expense unlocked" : "Expense locked");
    fetchAll();
  };

  const startEdit = (e: DevExpense) => {
    setEditing(e); setName(e.name); setAmount(String(e.amount)); setCurrency(e.currency);
    setCategory(e.category); setIcon(e.icon); setNotes(e.notes);
    setExpenseDate(new Date(e.expense_date)); setIsRecurring(e.is_recurring);
    setFrequency(e.frequency); setReceiptNumber(e.receipt_number || "");
    setInvoiceNumber(e.invoice_number || ""); setShowForm(true);
    setKaleidConfirmed((e as any).kaleid_confirmed || false);
    setKaleidConfirmedAt((e as any).kaleid_confirmed_at || null);
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim() || !user) return;
    // Add to both dev and marketing category tables for shared access
    await Promise.all([
      supabase.from("admin_dev_categories").insert({
        name: newCatName.trim(), icon: newCatIcon, created_by: user.id,
        sort_order: categories.length,
      }),
      supabase.from("admin_marketing_categories").insert({
        name: newCatName.trim(), icon: newCatIcon, created_by: user.id,
        sort_order: categories.length,
      } as any),
    ]);
    toast.success(`Category "${newCatName.trim()}" added to all expense sections`);
    setNewCatName(""); setNewCatIcon("🏗️"); setShowCatForm(false);
    fetchAll();
  };

  const handleDeleteCategory = async (cat: DevCategory) => {
    // Delete from both tables by name for shared sync
    await Promise.all([
      supabase.from("admin_dev_categories").delete().eq("name", cat.name),
      supabase.from("admin_marketing_categories").delete().eq("name", cat.name),
    ]);
    toast.success("Category removed from all expense sections");
    fetchAll();
  };

  const viewReceipt = async (path: string) => {
    const { data } = await supabase.storage.from("admin-receipts").createSignedUrl(path, 300);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
    else toast.error("Could not load receipt");
  };

  // ─── Currency conversion for non-USD expenses ───
  const [usdRates, setUsdRates] = useState<Record<string, number>>({});
  const nonUsdCurrenciesKey = useMemo(() => {
    const currencies = new Set<string>();
    expenses.forEach(e => { if (e.currency && e.currency !== 'USD') currencies.add(e.currency); });
    return Array.from(currencies).sort().join(',');
  }, [expenses]);

  useEffect(() => {
    if (!nonUsdCurrenciesKey) return;
    const currencies = nonUsdCurrenciesKey.split(',');
    let cancelled = false;
    (async () => {
      const newRates: Record<string, number> = {};
      for (const cur of currencies) {
        try {
          const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=${cur}&symbols=USD`);
          const data = await res.json();
          if (data.rates?.USD) newRates[cur] = data.rates.USD;
        } catch { /* fallback */ }
      }
      if (!cancelled) setUsdRates(newRates);
    })();
    return () => { cancelled = true; };
  }, [nonUsdCurrenciesKey]);

  const toUsd = useCallback((amount: number, currency: string): number => {
    if (!currency || currency === 'USD') return amount;
    const rate = usdRates[currency];
    return rate ? +(amount * rate).toFixed(2) : amount;
  }, [usdRates]);

  // Totals (converted to USD)
  const totalSpent = useMemo(() => expenses.reduce((s, e) => s + toUsd(e.amount, e.currency), 0), [expenses, toUsd]);
  const donutData = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach(e => { map[e.category] = (map[e.category] || 0) + toUsd(e.amount, e.currency); });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [expenses, toUsd]);

  if (loading) return <div className="text-center py-4 text-muted-foreground text-sm">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          🏗️ Development & Startup Expenses
        </h3>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1.5"
            onClick={() => {
              const headers = ['Name', 'Amount', 'Currency', 'Category', 'Date', 'Recurring', 'Frequency', 'Receipt #', 'Invoice #', 'Notes'];
              const rows = expenses.map(e => [e.name, e.amount.toFixed(2), e.currency, e.category, e.expense_date, e.is_recurring ? 'Yes' : 'No', e.frequency, e.receipt_number || '', e.invoice_number || '', e.notes || '']);
              downloadCSV('dev-startup-expenses.csv', headers, rows);
            }}>
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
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
          <h4 className="text-xs font-bold text-foreground">Manage Categories <span className="text-muted-foreground font-normal">(shared across all expense sections)</span></h4>
          <div className="flex flex-wrap gap-2">
            {allCategories.map(c => {
              const custom = categories.find(cat => cat.name === c);
              return (
                <span key={c} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-muted text-foreground border border-border">
                  {custom?.icon || "📁"} {c}
                  {custom && (
                    <button onClick={() => handleDeleteCategory(custom)} className="text-muted-foreground hover:text-red-400">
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
              <input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="e.g. Testing"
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
          <h4 className="text-xs font-bold text-foreground">{editing ? "Edit Expense" : "Add Startup Expense"}</h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Logo Design"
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
                    captionLayout="dropdown-buttons" fromYear={2020} toYear={new Date().getFullYear()}
                    initialFocus className="pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Receipt #</label>
              <div className="flex gap-1 mt-1">
                <input value={receiptNumber} onChange={e => setReceiptNumber(e.target.value)} placeholder="REC-001"
                  className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
                <input ref={receiptNumFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
                  onChange={e => { if (e.target.files?.[0]) { setReceiptNumFile(e.target.files[0]); e.target.value = ''; } }} />
                <Button variant="outline" size="icon" className="h-[38px] w-[38px] shrink-0" title="Upload receipt file"
                  onClick={() => receiptNumFileRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" />
                </Button>
              </div>
              {receiptNumFile && (
                <span className="flex items-center gap-1 mt-1 text-[10px] text-foreground">
                  <FileText className="w-3 h-3" /> {receiptNumFile.name}
                  <button onClick={() => setReceiptNumFile(null)} className="text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Invoice #</label>
              <div className="flex gap-1 mt-1">
                <input value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} placeholder="INV-001"
                  className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
                <input ref={invoiceNumFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
                  onChange={e => { if (e.target.files?.[0]) { setInvoiceNumFile(e.target.files[0]); e.target.value = ''; } }} />
                <Button variant="outline" size="icon" className="h-[38px] w-[38px] shrink-0" title="Upload invoice file"
                  onClick={() => invoiceNumFileRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" />
                </Button>
              </div>
              {invoiceNumFile && (
                <span className="flex items-center gap-1 mt-1 text-[10px] text-foreground">
                  <FileText className="w-3 h-3" /> {invoiceNumFile.name}
                  <button onClick={() => setInvoiceNumFile(null)} className="text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Upload Receipt / Invoice</label>
              <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden"
                onChange={e => { if (e.target.files?.[0]) setReceiptFile(e.target.files[0]); }} />
              <div className="flex items-center gap-2 mt-1">
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-[38px]"
                  onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-3.5 h-3.5" />
                  {receiptFile ? receiptFile.name : (editing?.receipt_url ? "Replace File" : "Choose File")}
                </Button>
                {editing?.receipt_url && !receiptFile && (
                  <Button variant="ghost" size="sm" className="gap-1 text-xs h-[38px] text-primary"
                    onClick={() => viewReceipt(editing.receipt_url)}>
                    <Eye className="w-3.5 h-3.5" /> View Current
                  </Button>
                )}
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Icon</label>
              <div className="flex flex-wrap gap-1 mt-1">
                {ICONS.map(i => (
                  <button key={i} onClick={() => setIcon(i)}
                    className={cn("w-8 h-8 rounded-lg text-lg flex items-center justify-center border transition-colors",
                      icon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
                    {i}
                  </button>
                ))}
              </div>
            </div>
            <div className="col-span-2 md:col-span-3">
              <label className="text-xs text-muted-foreground">Notes</label>
              <div className="flex gap-1 mt-1">
                <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional details"
                  className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                <input ref={notesDocFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.txt,.csv,.xlsx" className="hidden"
                  onChange={e => { if (e.target.files?.[0]) { setNotesDocFile(e.target.files[0]); e.target.value = ''; } }} />
                <Button variant="outline" size="icon" className="h-[38px] w-[38px] shrink-0" title="Attach document to notes"
                  onClick={() => notesDocFileRef.current?.click()}>
                  <FileText className="w-3.5 h-3.5" />
                </Button>
              </div>
              {notesDocFile && (
                <span className="flex items-center gap-1 mt-1 text-[10px] text-foreground">
                  <FileText className="w-3 h-3" /> {notesDocFile.name}
                  <button onClick={() => setNotesDocFile(null)} className="text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>
            </div>
            <div>
              <AdminAccountPicker value={paidFromAccount} onChange={setPaidFromAccount} />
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
           <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} className="accent-primary" /> Recurring
            </label>
            {isRecurring && (
              <select value={frequency} onChange={e => setFrequency(e.target.value)}
                className="px-3 py-1.5 text-sm bg-muted border border-border rounded-lg text-foreground">
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} disabled={uploading}
              className="px-4 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium disabled:opacity-50">
              {uploading ? "Saving…" : editing ? "Update" : "Add Expense"}
            </button>
            <button onClick={resetForm}
              className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Summary + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">Total Development Spend (USD)</span>
          </div>
          <p className="text-2xl font-bold text-foreground font-mono">${totalSpent.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{expenses.length} items across {donutData.length} categories{nonUsdCurrenciesKey ? ' · auto-converted' : ''}</p>
          {donutData.length > 0 && (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" paddingAngle={2} stroke="none">
                    {donutData.map((d) => <Cell key={d.name} fill={getCategoryColor(d.name)} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => `$${v.toFixed(2)}`}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))", fontSize: 12 }}
                    itemStyle={{ color: "hsl(var(--foreground))" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-1 mt-2">
                {donutData.map((d) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <CategoryColorPicker categoryName={d.name} currentColor={getCategoryColor(d.name)} onColorChange={() => fetchAll()} />
                    <span className="text-muted-foreground truncate">{d.name}</span>
                    <span className="ml-auto font-mono text-foreground">${d.value.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Expenses List */}
        <div className="bg-card border border-border rounded-xl p-4 space-y-2">
          <h4 className="text-xs font-bold text-foreground mb-2">All Development Expenses</h4>
          {expenses.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No startup expenses added yet</p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {expenses.map(e => (
                <div key={e.id} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary/30 transition-colors">
                  <span className="text-xl">{e.icon}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{e.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {e.category} · {format(new Date(e.expense_date), "dd MMM yyyy")}
                      {e.receipt_number && <> · <span className="text-primary">REC: {e.receipt_number}</span></>}
                      {e.invoice_number && <> · <span className="text-primary">INV: {e.invoice_number}</span></>}
                      {e.notes && <> · {e.notes}</>}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-sm font-bold text-foreground">
                      {getCurrencySymbol(e.currency)}{e.amount.toFixed(2)}
                    </span>
                    <p className="text-[10px] text-muted-foreground">{e.currency}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {e.receipt_url && (
                      <button onClick={() => viewReceipt(e.receipt_url)} title="View Receipt"
                        className="p-1.5 rounded-lg hover:bg-primary/20 text-primary transition-colors">
                        <FileText className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button onClick={() => toggleLock(e)} title={e.locked ? "Unlock" : "Lock"}
                      className={cn("p-1.5 rounded-lg transition-colors", e.locked ? "text-yellow-500 hover:bg-yellow-500/20" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>
                      {e.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    {!e.locked && (
                      <>
                        <button onClick={() => startEdit(e)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDelete(e.id)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DevExpensesSection;
