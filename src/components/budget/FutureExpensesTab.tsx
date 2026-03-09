import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import { Plus, Pencil, Trash2, Lock, Unlock, Bell, CalendarIcon, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CURRENCIES, Currency, EXPENSE_CATEGORIES } from '@/types/budget';
import { useBudget } from '@/context/BudgetContext';
import { differenceInDays } from 'date-fns';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';

export interface FutureExpense {
  id: string;
  user_id: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  icon: string;
  category: string;
  expense_date: string;
  account_id: string | null;
  reminder_days: number[];
  locked: boolean;
  created_at: string;
}

const REMINDER_OPTIONS = [
  { value: 60, label: '60 days' },
  { value: 30, label: '30 days' },
  { value: 14, label: '14 days' },
  { value: 7, label: '7 days' },
  { value: 3, label: '3 days' },
];

const formatCurrency = (n: number, cur: string = 'USD') => {
  const sym = CURRENCIES.find(c => c.value === cur)?.symbol || '$';
  return `${sym}${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

export default function FutureExpensesTab() {
  const { user } = useAuth();
  const { accounts } = useBudget();
  const { toast } = useToast();
  const deleteConfirm = useDeleteConfirm();
  const [expenses, setExpenses] = useState<FutureExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [icon, setIcon] = useState('📅');
  const [category, setCategory] = useState('Other');
  const [expenseDate, setExpenseDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [reminderDays, setReminderDays] = useState<number[]>([60, 30, 14, 7, 3]);

  const fetchExpenses = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase
      .from('budget_future_expenses')
      .select('*')
      .eq('user_id', user.id)
      .order('expense_date', { ascending: true });
    if (data) setExpenses(data.map(d => ({ ...d, amount: Number(d.amount), reminder_days: Array.isArray(d.reminder_days) ? (d.reminder_days as number[]) : [60, 30, 14, 7, 3] })));
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { fetchExpenses(); }, [fetchExpenses]);

  const resetForm = () => {
    setName(''); setDescription(''); setAmount(''); setCurrency('USD');
    setIcon('📅'); setCategory('Other'); setExpenseDate(''); setAccountId('');
    setReminderDays([60, 30, 14, 7, 3]); setEditId(null); setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !expenseDate || !user?.id) return;

    const payload = {
      user_id: user.id,
      name, description, amount: parseFloat(amount), currency, icon, category,
      expense_date: expenseDate,
      account_id: accountId && accountId !== 'none' ? accountId : null,
      reminder_days: reminderDays,
    };

    if (editId) {
      await supabase.from('budget_future_expenses').update(payload).eq('id', editId);
      toast({ title: '✅ Updated', description: `${name} updated` });
    } else {
      await supabase.from('budget_future_expenses').insert(payload);
      toast({ title: '📅 Added', description: `${name} — ${formatCurrency(parseFloat(amount), currency)}` });
    }
    resetForm();
    fetchExpenses();
  };

  const startEdit = (exp: FutureExpense) => {
    if (exp.locked) return;
    setEditId(exp.id); setName(exp.name); setDescription(exp.description);
    setAmount(String(exp.amount)); setCurrency(exp.currency as Currency);
    setIcon(exp.icon); setCategory(exp.category); setExpenseDate(exp.expense_date);
    setAccountId(exp.account_id || ''); setReminderDays(exp.reminder_days);
    setOpen(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from('budget_future_expenses').delete().eq('id', id);
    toast({ title: '🗑️ Deleted' });
    fetchExpenses();
  };

  const toggleLock = async (exp: FutureExpense) => {
    await supabase.from('budget_future_expenses').update({ locked: !exp.locked }).eq('id', exp.id);
    fetchExpenses();
  };

  const toggleReminder = (day: number) => {
    setReminderDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort((a, b) => b - a));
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

  if (loading) return <div className="text-center py-8 text-muted-foreground text-sm">Loading...</div>;

  return (
    <div className="space-y-4 max-w-3xl animate-fade-in">
      {/* Header */}
      <Card className="border-primary/20 glow-primary">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-primary" />
              Future Expenses
            </CardTitle>
            <Button size="sm" className="h-7 text-xs gap-1" onClick={() => { resetForm(); setOpen(true); }}>
              <Plus className="w-3.5 h-3.5" /> Add Expense
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Plan upcoming expenses and set reminder notifications
          </p>
        </CardHeader>
      </Card>

      {/* Expense List */}
      {expenses.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground text-sm">No future expenses planned yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Add your first upcoming expense to start planning.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {expenses.map(exp => {
            const daysUntil = getDaysUntil(exp.expense_date);
            const acct = accounts.find(a => a.id === exp.account_id);
            return (
              <Card key={exp.id} className={cn("transition-all", daysUntil < 0 && "border-destructive/30")}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="text-xl mt-0.5">{exp.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm">{exp.name}</p>
                          {exp.locked && <Lock className="w-3 h-3 text-muted-foreground" />}
                          {getCountdownBadge(daysUntil)}
                        </div>
                        {exp.description && <p className="text-xs text-muted-foreground mt-0.5">{exp.description}</p>}
                        <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <CalendarIcon className="w-3 h-3" />
                            {new Date(exp.expense_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                          <Badge variant="outline" className="text-[10px]">{exp.category}</Badge>
                          {acct && <span className="text-[10px] text-muted-foreground">{acct.icon} {acct.name}</span>}
                        </div>
                        {exp.reminder_days.length > 0 && (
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
                      <span className="font-mono font-bold text-sm text-loss">
                        {formatCurrency(exp.amount, exp.currency)}
                      </span>
                      <div className="flex gap-0.5">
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
      {expenses.length > 0 && (
        <Card>
          <CardContent className="py-3 px-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground font-medium">Total Planned</span>
              <span className="font-mono font-bold text-loss">
                {formatCurrency(expenses.reduce((s, e) => s + e.amount, 0))}
              </span>
            </div>
            <div className="flex justify-between items-center mt-1">
              <span className="text-xs text-muted-foreground">{expenses.filter(e => getDaysUntil(e.expense_date) <= 30 && getDaysUntil(e.expense_date) >= 0).length} due within 30 days</span>
              <span className="text-xs text-muted-foreground">{expenses.filter(e => getDaysUntil(e.expense_date) < 0).length} overdue</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); else setOpen(true); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm">{editId ? 'Edit' : 'Add'} Future Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Icon</Label>
                <BudgetEmojiPicker value={icon} onChange={setIcon} />
              </div>
              <div className="flex-1 space-y-1">
                <Label className="text-xs">Name <span className="text-destructive">*</span></Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Weekend Away" required className="h-8 text-xs" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional details" className="h-8 text-xs" />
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
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Date <span className="text-destructive">*</span></Label>
                <Input type="date" value={expenseDate} onChange={e => setExpenseDate(e.target.value)} required className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{EXPENSE_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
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
              {editId ? 'Update' : 'Add'} Future Expense
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteConfirm.isOpen}
        onOpenChange={deleteConfirm.cancel}
        onConfirm={() => { handleDelete(deleteConfirm.targetId!); deleteConfirm.cancel(); }}
        title="Delete Future Expense"
        description="Are you sure you want to delete this planned expense?"
      />
    </div>
  );
}
