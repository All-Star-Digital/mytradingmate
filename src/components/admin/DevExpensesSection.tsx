import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Plus, Trash2, Edit2, X, Check, Tag, Calendar as CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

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
  created_at: string;
}

interface DevCategory {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

const DEFAULT_CATEGORIES = ["Development", "Design", "Hosting", "Domain", "Software", "Marketing", "Legal", "General"];
const ICONS = ["🏗️", "💻", "🎨", "🌐", "🔧", "📡", "⚖️", "📊", "🛡️", "💳", "📱", "🖥️"];
const DONUT_COLORS = [
  "hsl(var(--primary))", "hsl(142, 71%, 45%)", "hsl(217, 91%, 60%)", "hsl(45, 93%, 47%)",
  "hsl(280, 67%, 55%)", "hsl(0, 84%, 60%)", "hsl(180, 70%, 45%)", "hsl(330, 80%, 55%)",
];

const DevExpensesSection: React.FC = () => {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<DevExpense[]>([]);
  const [categories, setCategories] = useState<DevCategory[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DevExpense | null>(null);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("General");
  const [icon, setIcon] = useState("🏗️");
  const [notes, setNotes] = useState("");
  const [expenseDate, setExpenseDate] = useState<Date>(new Date());
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState("monthly");

  // New category form
  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("🏗️");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [expRes, catRes] = await Promise.all([
      supabase.from("admin_dev_expenses").select("*").order("expense_date", { ascending: false }),
      supabase.from("admin_dev_categories").select("*").order("sort_order"),
    ]);
    if (expRes.data) setExpenses(expRes.data as DevExpense[]);
    if (catRes.data) setCategories(catRes.data as DevCategory[]);
    setLoading(false);
  };

  const allCategories = useMemo(() => {
    const custom = categories.map(c => c.name);
    return [...new Set([...DEFAULT_CATEGORIES, ...custom])];
  }, [categories]);

  const resetForm = () => {
    setName(""); setAmount(""); setCategory("General"); setIcon("🏗️");
    setNotes(""); setExpenseDate(new Date()); setIsRecurring(false);
    setFrequency("monthly"); setEditing(null); setShowForm(false);
  };

  const handleSave = async () => {
    if (!name || !amount || !user) return;
    const data = {
      name, amount: parseFloat(amount), category, icon, notes,
      expense_date: format(expenseDate, "yyyy-MM-dd"),
      is_recurring: isRecurring, frequency, created_by: user.id,
    };
    if (editing) {
      await supabase.from("admin_dev_expenses").update(data).eq("id", editing.id);
      toast.success("Expense updated");
    } else {
      await supabase.from("admin_dev_expenses").insert(data);
      toast.success("Startup expense added");
    }
    resetForm();
    fetchAll();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_dev_expenses").delete().eq("id", id);
    toast.success("Expense deleted");
    fetchAll();
  };

  const startEdit = (e: DevExpense) => {
    setEditing(e); setName(e.name); setAmount(String(e.amount));
    setCategory(e.category); setIcon(e.icon); setNotes(e.notes);
    setExpenseDate(new Date(e.expense_date)); setIsRecurring(e.is_recurring);
    setFrequency(e.frequency); setShowForm(true);
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim() || !user) return;
    await supabase.from("admin_dev_categories").insert({
      name: newCatName.trim(), icon: newCatIcon, created_by: user.id,
      sort_order: categories.length,
    });
    toast.success(`Category "${newCatName.trim()}" added`);
    setNewCatName(""); setNewCatIcon("🏗️"); setShowCatForm(false);
    fetchAll();
  };

  const handleDeleteCategory = async (id: string) => {
    await supabase.from("admin_dev_categories").delete().eq("id", id);
    toast.success("Category removed");
    fetchAll();
  };

  // Totals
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
          🏗️ Development & Startup Expenses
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
                  {custom && (
                    <button onClick={() => handleDeleteCategory(custom.id)} className="text-muted-foreground hover:text-red-400">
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

      {/* Expense Form with Calendar */}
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
              <label className="text-xs text-muted-foreground">Amount ($)</label>
              <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="500.00"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground font-mono" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Category</label>
              <div className="flex gap-1 mt-1">
                <select value={category} onChange={e => setCategory(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                  {allCategories.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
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
                  <Calendar
                    mode="single"
                    selected={expenseDate}
                    onSelect={(d) => d && setExpenseDate(d)}
                    captionLayout="dropdown-buttons"
                    fromYear={2020}
                    toYear={new Date().getFullYear()}
                    initialFocus
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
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
              <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional details"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
          </div>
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
            <button onClick={handleSave}
              className="px-4 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
              {editing ? "Update" : "Add Expense"}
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
            <span className="text-xs text-muted-foreground">Total Development Spend</span>
          </div>
          <p className="text-2xl font-bold text-foreground font-mono">${totalSpent.toFixed(2)}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{expenses.length} items across {donutData.length} categories</p>
          {donutData.length > 0 && (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={donutData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" paddingAngle={2} stroke="none">
                    {donutData.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: number) => `$${v.toFixed(2)}`}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, color: "hsl(var(--foreground))", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-1 mt-2">
                {donutData.map((d, i) => (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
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
                      {e.notes && <> · {e.notes}</>}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-foreground">${e.amount.toFixed(2)}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => startEdit(e)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(e.id)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
