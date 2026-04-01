import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import { Plus, Pencil, Trash2, Lock, Unlock, Bell, CalendarIcon, FolderOpen, X, CheckCircle2, Briefcase, RefreshCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CURRENCIES, Currency, EXPENSE_CATEGORIES, BILLING_CYCLES, BillingCycle } from '@/types/budget';
import { useBudget } from '@/context/BudgetContext';
import { differenceInDays } from 'date-fns';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { BUDGET_CHART_COLORS } from '@/lib/chartColors';

interface BusinessExpenseCategory {
  id: string;
  user_id: string;
  name: string;
  icon: string;
  sort_order: number;
}

export interface BusinessExpense {
  id: string;
  user_id: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  icon: string;
  category: string;
  categories: string[];
  expense_date: string;
  account_id: string | null;
  reminder_days: number[];
  locked: boolean;
  priority: string;
  status: string;
  is_recurring: boolean;
  payment_frequency: string;
  next_payment_date: string | null;
  paused: boolean;
  created_at: string;
}

const REMINDER_OPTIONS = [
  { value: 60, label: '60 days' },
  { value: 30, label: '30 days' },
  { value: 14, label: '14 days' },
  { value: 7, label: '7 days' },
  { value: 3, label: '3 days' },
];

const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const STATUSES = ['planned', 'researching', 'approved', 'purchased', 'cancelled'];

const PRIORITY_COLORS: Record<string, string> = {
  low: 'text-muted-foreground bg-muted',
  medium: 'text-foreground bg-primary/10',
  high: 'text-orange-500 bg-orange-500/10',
  urgent: 'text-destructive bg-destructive/10',
};

const STATUS_COLORS: Record<string, string> = {
  planned: 'text-muted-foreground bg-muted',
  researching: 'text-blue-400 bg-blue-400/10',
  approved: 'text-profit bg-profit/10',
  purchased: 'text-primary bg-primary/10',
  cancelled: 'text-destructive bg-destructive/10 line-through',
};

const formatCurrency = (n: number, cur: string = 'USD') => {
  const sym = CURRENCIES.find(c => c.value === cur)?.symbol || '$';
  return `${sym}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function BusinessExpensesTab() {
  const { user } = useAuth();
  const { accounts, addTransaction } = useBudget();
  const { toast } = useToast();
  const deleteConfirm = useDeleteConfirm();
  const [expenses, setExpenses] = useState<BusinessExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);

  const [customCategories, setCustomCategories] = useState<BusinessExpenseCategory[]>([]);
  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('📁');

  const allCategories = useMemo(() => {
    const defaults = [...EXPENSE_CATEGORIES] as string[];
    const custom = customCategories.map(c => c.name).filter(n => !defaults.includes(n));
    return [...defaults, ...custom];
  }, [customCategories]);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [icon, setIcon] = useState('💼');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(['Other']);
  const [expenseDate, setExpenseDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [reminderDays, setReminderDays] = useState<number[]>([60, 30, 14, 7, 3]);
  const [priority, setPriority] = useState('medium');
  const [status, setStatus] = useState('planned');
  const [isRecurring, setIsRecurring] = useState(false);
  const [paymentFrequency, setPaymentFrequency] = useState<BillingCycle>('monthly');
  const [nextPaymentDate, setNextPaymentDate] = useState('');

  const toggleCategory = (cat: string) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? (prev.length > 1 ? prev.filter(c => c !== cat) : prev) : [...prev, cat]
    );
  };

  // Confirm Paid state
  const [confirmPaidOpen, setConfirmPaidOpen] = useState(false);
  const [confirmPaidExpense, setConfirmPaidExpense] = useState<BusinessExpense | null>(null);
  const [confirmPaidAccountId, setConfirmPaidAccountId] = useState('');
  const [confirmPaidDate, setConfirmPaidDate] = useState(new Date().toISOString().slice(0, 10));

  const fetchCategories = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from('budget_business_expense_categories' as any)
      .select('*')
      .eq('user_id', user.id)
      .order('sort_order', { ascending: true });
    if (data) setCustomCategories(data as any as BusinessExpenseCategory[]);
  }, [user?.id]);

  const fetchExpenses = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from('budget_business_expenses' as any)
      .select('*')
      .eq('user_id', user.id)
      .order('expense_date', { ascending: true });
    if (data) setExpenses((data as any[]).map(d => ({
      ...d,
      amount: Number(d.amount),
      reminder_days: Array.isArray(d.reminder_days) ? (d.reminder_days as number[]) : [60, 30, 14, 7, 3],
      priority: d.priority || 'medium',
      status: d.status || 'planned',
      categories: Array.isArray(d.categories) && d.categories.length > 0 ? d.categories : (d.category ? [d.category] : ['Other']),
      is_recurring: d.is_recurring ?? false,
      payment_frequency: d.payment_frequency || 'monthly',
      next_payment_date: d.next_payment_date || null,
      paused: d.paused ?? false,
    })));
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchExpenses(); fetchCategories(); }, [fetchExpenses, fetchCategories]);

  const addCategory = async () => {
    if (!newCatName.trim() || !user?.id) return;
    if (allCategories.includes(newCatName.trim())) {
      toast({ title: 'Category already exists', variant: 'destructive' });
      return;
    }
    await supabase.from('budget_business_expense_categories' as any).insert({
      user_id: user.id,
      name: newCatName.trim(),
      icon: newCatIcon,
      sort_order: customCategories.length,
    } as any);
    setNewCatName('');
    setNewCatIcon('📁');
    fetchCategories();
    toast({ title: '✅ Category added' });
  };

  const deleteCategory = async (id: string) => {
    await supabase.from('budget_business_expense_categories' as any).delete().eq('id', id);
    fetchCategories();
    toast({ title: '🗑️ Category removed' });
  };

  const resetForm = () => {
    setName(''); setDescription(''); setAmount(''); setCurrency('USD');
    setIcon('💼'); setSelectedCategories(['Other']); setExpenseDate(''); setAccountId('');
    setReminderDays([60, 30, 14, 7, 3]); setPriority('medium'); setStatus('planned');
    setIsRecurring(false); setPaymentFrequency('monthly'); setNextPaymentDate('');
    setEditId(null); setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !expenseDate || !user?.id) return;

    const payload = {
      user_id: user.id,
      name, description, amount: parseFloat(amount), currency, icon,
      category: selectedCategories[0] || 'Other',
      categories: selectedCategories,
      expense_date: expenseDate,
      account_id: accountId && accountId !== 'none' ? accountId : null,
      reminder_days: reminderDays,
      priority, status,
      is_recurring: isRecurring,
      payment_frequency: paymentFrequency,
      next_payment_date: isRecurring && nextPaymentDate ? nextPaymentDate : null,
    };

    if (editId) {
      await supabase.from('budget_business_expenses' as any).update(payload as any).eq('id', editId);
      toast({ title: '✅ Updated', description: `${name} updated` });
    } else {
      await supabase.from('budget_business_expenses' as any).insert(payload as any);
      toast({ title: '💼 Added', description: `${name} — ${formatCurrency(parseFloat(amount), currency)}` });
    }
    resetForm();
    fetchExpenses();
  };

  const startEdit = (exp: BusinessExpense) => {
    if (exp.locked) return;
    setEditId(exp.id); setName(exp.name); setDescription(exp.description);
    setAmount(String(exp.amount)); setCurrency(exp.currency as Currency);
    setIcon(exp.icon); setSelectedCategories(exp.categories?.length > 0 ? exp.categories : [exp.category || 'Other']); setExpenseDate(exp.expense_date);
    setAccountId(exp.account_id || ''); setReminderDays(exp.reminder_days);
    setPriority(exp.priority); setStatus(exp.status);
    setIsRecurring(exp.is_recurring); setPaymentFrequency((exp.payment_frequency || 'monthly') as BillingCycle);
    setNextPaymentDate(exp.next_payment_date || '');
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('budget_business_expenses' as any).delete().eq('id', id);
    toast({ title: '🗑️ Deleted' });
    fetchExpenses();
  };

  const toggleLock = async (exp: BusinessExpense) => {
    await supabase.from('budget_business_expenses' as any).update({ locked: !exp.locked } as any).eq('id', exp.id);
    fetchExpenses();
  };

  const toggleReminder = (day: number) => {
    setReminderDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort((a, b) => b - a));
  };

  const openConfirmPaid = (exp: BusinessExpense) => {
    setConfirmPaidExpense(exp);
    setConfirmPaidAccountId(exp.account_id || '');
    setConfirmPaidDate(new Date().toISOString().slice(0, 10));
    setConfirmPaidOpen(true);
  };

  const handleConfirmPaid = async () => {
    if (!confirmPaidExpense || !user?.id) return;
    const exp = confirmPaidExpense;
    const payAccountId = confirmPaidAccountId && confirmPaidAccountId !== 'none' ? confirmPaidAccountId : null;

    addTransaction({
      type: 'expense',
      amount: exp.amount,
      category: (exp.categories?.length > 0 ? exp.categories : [exp.category || 'Other']).join(', '),
      description: `Business expense paid — ${exp.name}`,
      date: confirmPaidDate,
      accountId: payAccountId || undefined,
      currency: exp.currency as any,
    });

    await supabase.from('budget_business_expenses' as any).delete().eq('id', exp.id);

    toast({
      title: '✅ Expense confirmed as paid',
      description: `${formatCurrency(exp.amount, exp.currency)} for "${exp.name}" recorded${payAccountId ? ` and deducted from ${accounts.find(a => a.id === payAccountId)?.name || 'account'}` : ''}.`,
    });

    setConfirmPaidOpen(false);
    setConfirmPaidExpense(null);
    fetchExpenses();
  };

  const getDaysUntil = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return differenceInDays(d, new Date());
  };

  const getCountdownBadge = (daysUntil: number) => {
    if (daysUntil < 0) return <Badge variant="destructive" className="text-[10px]">Overdue</Badge>;
    if (daysUntil <= 3) return <Badge variant="destructive" className="text-[10px]">{daysUntil}d left</Badge>;
    if (daysUntil <= 7) return <Badge className="text-[10px] bg-orange-500/20 text-orange-400 border-orange-500/30">{daysUntil}d left</Badge>;
    if (daysUntil <= 14) return <Badge className="text-[10px] bg-yellow-500/20 text-yellow-400 border-yellow-500/30">{daysUntil}d left</Badge>;
    if (daysUntil <= 30) return <Badge className="text-[10px] bg-blue-500/20 text-blue-400 border-blue-500/30">{daysUntil}d left</Badge>;
    return <Badge variant="outline" className="text-[10px]">{daysUntil}d away</Badge>;
  };

  const recurringMonthly = useMemo(() => {
    const byCurrency: Record<string, number> = {};
    expenses.filter(e => e.is_recurring && !e.paused && e.status !== 'cancelled').forEach(e => {
      const freq = e.payment_frequency;
      let monthly = e.amount;
      if (freq === 'weekly') monthly = e.amount * 4.33;
      else if (freq === 'biweekly') monthly = e.amount * 2.17;
      else if (freq === 'quarterly') monthly = e.amount / 3;
      else if (freq === 'yearly') monthly = e.amount / 12;
      const cur = e.currency || 'USD';
      byCurrency[cur] = (byCurrency[cur] || 0) + monthly;
    });
    return byCurrency;
  }, [expenses]);

  const totalPlannedByCurrency = useMemo(() => {
    const byCurrency: Record<string, number> = {};
    expenses.filter(e => e.status !== 'cancelled' && e.status !== 'purchased').forEach(e => {
      const cur = e.currency || 'USD';
      byCurrency[cur] = (byCurrency[cur] || 0) + e.amount;
    });
    return byCurrency;
  }, [expenses]);

  const totalPurchased = useMemo(() => expenses.filter(e => e.status === 'purchased').reduce((s, e) => s + e.amount, 0), [expenses]);

  const donutData = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.filter(e => e.status !== 'cancelled' && e.status !== 'purchased').forEach(e => {
      const cats = e.categories?.length > 0 ? e.categories : [e.category || 'Other'];
      const share = e.amount / cats.length;
      cats.forEach(cat => { map[cat] = (map[cat] || 0) + share; });
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [expenses]);

  const activeExpenses = expenses.filter(e => e.status !== 'purchased');
  const filtered = filterStatus ? activeExpenses.filter(e => e.status === filterStatus) : activeExpenses;

  if (loading) return <div className="text-center py-8 text-muted-foreground text-sm">Loading...</div>;

  return (
    <div className="space-y-4 max-w-3xl animate-fade-in">
      {/* Header */}
      <Card className="border-primary/20 glow-primary">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary" />
              Business Expenses
            </CardTitle>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setCatOpen(true)}>
                <FolderOpen className="w-3.5 h-3.5" /> Categories
              </Button>
              <Button size="sm" className="h-7 text-xs gap-1" onClick={() => { resetForm(); setOpen(true); }}>
                <Plus className="w-3.5 h-3.5" /> Add Expense
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Track business expenses with priority, status tracking & reminders
          </p>
        </CardHeader>
      </Card>

      {/* Stats Cards */}
      {activeExpenses.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">Monthly Recurring</div>
              {Object.keys(recurringMonthly).length > 0 ? (
                <div className="space-y-0.5">
                  {Object.entries(recurringMonthly).map(([cur, val]) => (
                    <div key={cur} className="text-sm font-bold font-mono text-loss">{formatCurrency(val, cur)}</div>
                  ))}
                </div>
              ) : (
                <div className="text-sm font-bold font-mono text-muted-foreground">—</div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">Already Purchased</div>
              <div className="text-lg font-bold font-mono text-profit">{formatCurrency(totalPurchased)}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="text-[10px] text-muted-foreground">Total Items</div>
              <div className="text-lg font-bold text-foreground">{activeExpenses.length}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Donut Chart */}
      {donutData.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-28 h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donutData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={25} outerRadius={50} paddingAngle={2} stroke="none">
                      {donutData.map((entry, i) => (
                        <Cell key={entry.name} fill={BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-2">
                {donutData.map((d, i) => (
                  <span key={d.name} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length] }} />
                    {d.name}: {formatCurrency(d.value)}
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Status Filter */}
      {activeExpenses.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => setFilterStatus(null)} className={cn("px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors", !filterStatus ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
            All ({activeExpenses.length})
          </button>
          {STATUSES.filter(s => s !== 'purchased').map(s => {
            const count = activeExpenses.filter(e => e.status === s).length;
            if (count === 0) return null;
            return (
              <button key={s} onClick={() => setFilterStatus(s)} className={cn("px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors capitalize", filterStatus === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground")}>
                {s} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Expense List */}
      {filtered.length === 0 && activeExpenses.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground text-sm">No business expenses planned yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Add your first business expense to start tracking.</p>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-center">
            <p className="text-muted-foreground text-sm">No expenses with status "{filterStatus}"</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map(exp => {
            const daysUntil = getDaysUntil(exp.expense_date);
            const acct = accounts.find(a => a.id === exp.account_id);
            return (
              <Card key={exp.id} className={cn("transition-all", daysUntil < 0 && exp.status !== 'purchased' && exp.status !== 'cancelled' && "border-destructive/30")}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="text-xl mt-0.5">{exp.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className={cn("font-semibold text-sm", exp.status === 'cancelled' && "line-through text-muted-foreground")}>{exp.name}</p>
                          {exp.locked && <Lock className="w-3 h-3 text-muted-foreground" />}
                          {exp.status !== 'purchased' && exp.status !== 'cancelled' && getCountdownBadge(daysUntil)}
                        </div>
                        {exp.description && <p className="text-xs text-muted-foreground mt-0.5">{exp.description}</p>}
                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <CalendarIcon className="w-3 h-3" />
                            {new Date(exp.expense_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                          {(exp.categories?.length > 0 ? exp.categories : [exp.category || 'Other']).map(cat => (
                            <Badge key={cat} variant="outline" className="text-[10px]">{cat}</Badge>
                          ))}
                          <span className={cn("px-1.5 py-0.5 rounded-full text-[10px] font-medium capitalize", PRIORITY_COLORS[exp.priority] || PRIORITY_COLORS.medium)}>
                            {exp.priority}
                          </span>
                          <span className={cn("px-1.5 py-0.5 rounded-full text-[10px] font-medium capitalize", STATUS_COLORS[exp.status] || STATUS_COLORS.planned)}>
                            {exp.status}
                          </span>
                          {acct && <span className="text-[10px] text-muted-foreground">{acct.icon} {acct.name}</span>}
                          {exp.is_recurring && (
                            <Badge className="text-[10px] bg-primary/10 text-primary border-primary/30">
                              <RefreshCcw className="w-2.5 h-2.5 mr-0.5" /> {exp.payment_frequency}
                            </Badge>
                          )}
                        </div>
                        {exp.reminder_days.length > 0 && exp.status !== 'purchased' && exp.status !== 'cancelled' && (
                          <div className="flex items-center gap-1 mt-1.5">
                            <Bell className="w-3 h-3 text-primary" />
                            <span className="text-[10px] text-muted-foreground">
                              Reminders: {exp.reminder_days.sort((a, b) => b - a).map(d => `${d}d`).join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={cn("font-mono font-bold text-sm", exp.status === 'purchased' ? "text-profit" : "text-loss")}>
                        {formatCurrency(exp.amount, exp.currency)}
                      </span>
                      <div className="flex gap-0.5">
                        {exp.status !== 'purchased' && exp.status !== 'cancelled' && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs gap-1 text-profit border-profit/30 hover:bg-profit/10"
                            onClick={() => openConfirmPaid(exp)}
                          >
                            <CheckCircle2 className="h-3 w-3" /> Confirm Paid
                          </Button>
                        )}
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleLock(exp)}>
                          {exp.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                        </Button>
                        {!exp.locked && (
                          <>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(exp)}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteConfirm.requestDelete(exp.id)}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Summary */}
      {activeExpenses.length > 0 && (
        <Card>
          <CardContent className="py-3 px-4">
            <div className="space-y-1">
              {Object.entries(totalPlannedByCurrency).map(([cur, val]) => (
                <div key={cur} className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground font-medium">Total Planned ({cur})</span>
                  <span className="font-mono font-bold text-loss">{formatCurrency(val, cur)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between items-center mt-1">
              <span className="text-xs text-muted-foreground">{activeExpenses.filter(e => getDaysUntil(e.expense_date) <= 30 && getDaysUntil(e.expense_date) >= 0 && e.status !== 'cancelled').length} due within 30 days</span>
              <span className="text-xs text-muted-foreground">{activeExpenses.filter(e => getDaysUntil(e.expense_date) < 0 && e.status !== 'cancelled').length} overdue</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); else setOpen(true); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">{editId ? 'Edit' : 'Add'} Business Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Icon</Label>
                <BudgetEmojiPicker value={icon} onChange={setIcon} />
              </div>
              <div className="flex-1 space-y-1">
                <Label className="text-xs">Name <span className="text-destructive">*</span></Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Software License" required className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description / Notes</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional details, links, invoice notes..." className="text-xs min-h-[60px]" rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Amount <span className="text-destructive">*</span></Label>
                <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Currency</Label>
                <Select value={currency} onValueChange={v => setCurrency(v as Currency)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Date <span className="text-destructive">*</span></Label>
              <Input type="date" value={expenseDate} onChange={e => setExpenseDate(e.target.value)} required className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Categories (select multiple)</Label>
              <div className="flex flex-wrap gap-1.5 p-2 rounded-md border border-input bg-background min-h-[36px]">
                {allCategories.map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCategory(c)}
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors",
                      selectedCategories.includes(c)
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger className="h-8 text-xs capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map(p => (
                      <SelectItem key={p} value={p} className="capitalize">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-8 text-xs capitalize"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map(s => (
                      <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Linked Account</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="None (optional)" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Recurring Payment Toggle */}
            <div className="space-y-2 rounded-lg border border-border/50 p-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox checked={isRecurring} onCheckedChange={(v) => setIsRecurring(!!v)} />
                <span className="text-xs font-medium flex items-center gap-1.5">
                  <RefreshCcw className="w-3 h-3 text-primary" /> This is a recurring expense
                </span>
              </label>
              {isRecurring && (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Frequency</Label>
                    <Select value={paymentFrequency} onValueChange={v => setPaymentFrequency(v as BillingCycle)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Next Payment Date</Label>
                    <Input type="date" value={nextPaymentDate} onChange={e => setNextPaymentDate(e.target.value)} className="h-8 text-xs" />
                  </div>
                </div>
              )}
            </div>

            {/* Reminder notifications */}
            <div className="space-y-2">
              <Label className="text-xs flex items-center gap-1.5">
                <Bell className="w-3 h-3 text-primary" /> Reminder Notifications
              </Label>
              <div className="flex flex-wrap gap-2">
                {REMINDER_OPTIONS.map(opt => (
                  <label key={opt.value} className="flex items-center gap-1.5 cursor-pointer">
                    <Checkbox
                      checked={reminderDays.includes(opt.value)}
                      onCheckedChange={() => toggleReminder(opt.value)}
                    />
                    <span className="text-xs">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full h-8 text-xs">
              {editId ? 'Update' : 'Add'} Business Expense
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Management Dialog */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-primary" /> Manage Categories
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Icon</Label>
                <BudgetEmojiPicker value={newCatIcon} onChange={setNewCatIcon} />
              </div>
              <div className="flex-1 space-y-1">
                <Label className="text-xs">New Category</Label>
                <Input
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  placeholder="e.g. Software"
                  className="h-8 text-xs"
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
                />
              </div>
              <Button size="sm" className="h-8 text-xs" onClick={addCategory} disabled={!newCatName.trim()}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>

            <div>
              <p className="text-[10px] text-muted-foreground mb-1.5 uppercase tracking-wider font-medium">Default Categories</p>
              <div className="flex flex-wrap gap-1.5">
                {(EXPENSE_CATEGORIES as readonly string[]).map(c => (
                  <Badge key={c} variant="outline" className="text-[11px]">{c}</Badge>
                ))}
              </div>
            </div>

            {customCategories.length > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground mb-1.5 uppercase tracking-wider font-medium">Your Categories</p>
                <div className="space-y-1">
                  {customCategories.map(cat => (
                    <div key={cat.id} className="flex items-center justify-between rounded-md border border-border px-3 py-1.5">
                      <span className="text-xs flex items-center gap-2">
                        <span>{cat.icon}</span>
                        {cat.name}
                      </span>
                      <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => deleteCategory(cat.id)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteConfirm.isOpen}
        onOpenChange={deleteConfirm.cancelDelete}
        onConfirm={() => { deleteConfirm.confirmDelete(handleDelete); }}
        title="Delete Business Expense"
        description="Are you sure you want to delete this business expense?"
      />

      {/* Confirm Paid Dialog */}
      <Dialog open={confirmPaidOpen} onOpenChange={(v) => { if (!v) { setConfirmPaidOpen(false); setConfirmPaidExpense(null); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-profit" /> Confirm Expense Paid
            </DialogTitle>
          </DialogHeader>
          {confirmPaidExpense && (
            <div className="space-y-4">
              <div className="rounded-lg border border-border/50 p-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Expense</span>
                  <span className="font-semibold">{confirmPaidExpense.icon} {confirmPaidExpense.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-mono font-bold text-loss">{formatCurrency(confirmPaidExpense.amount, confirmPaidExpense.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Categories</span>
                  <span>{(confirmPaidExpense.categories?.length > 0 ? confirmPaidExpense.categories : [confirmPaidExpense.category || 'Other']).join(', ')}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Payment Date</Label>
                <Input type="date" value={confirmPaidDate} onChange={e => setConfirmPaidDate(e.target.value)} className="h-8 text-xs" />
              </div>

              <div className="space-y-2">
                <Label className="text-xs">Deduct From Account</Label>
                <Select value={confirmPaidAccountId || 'none'} onValueChange={setConfirmPaidAccountId}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select account" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No account</SelectItem>
                    {accounts.map(a => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.icon} {a.name} ({formatCurrency(a.balance, a.currency || 'USD')})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {confirmPaidAccountId && confirmPaidAccountId !== 'none' && (() => {
                const acct = accounts.find(a => a.id === confirmPaidAccountId);
                if (!acct) return null;
                const newBal = acct.balance - confirmPaidExpense.amount;
                return (
                  <div className="rounded-lg bg-muted/50 p-2.5 text-xs space-y-1">
                    <div className="flex justify-between"><span className="text-muted-foreground">Current balance</span><span className="font-mono">{formatCurrency(acct.balance, acct.currency || 'USD')}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">After payment</span><span className={cn("font-mono font-semibold", newBal < 0 ? "text-destructive" : "text-profit")}>{formatCurrency(newBal, acct.currency || 'USD')}</span></div>
                  </div>
                );
              })()}

              <div className="flex gap-2">
                <Button className="flex-1 gap-2 text-xs h-8" onClick={handleConfirmPaid}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Paid
                </Button>
                <Button variant="outline" className="flex-1 text-xs h-8" onClick={() => { setConfirmPaidOpen(false); setConfirmPaidExpense(null); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
