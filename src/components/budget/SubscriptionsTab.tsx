import { useBudget } from '@/context/BudgetContext';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, CalendarClock, Pause, Play, Settings2, Lock, Unlock, CheckCircle2, Search, Landmark, Snowflake, DollarSign, History, Briefcase } from 'lucide-react';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import { useState, useMemo, useEffect, useCallback } from 'react';
import type { BusinessExpense } from '@/components/budget/BusinessExpensesTab';
import { useAutoLock } from '@/hooks/useAutoLock';
import { Subscription, BillingCycle, Currency, BILLING_CYCLES, CURRENCIES, CURRENCY_COLORS } from '@/types/budget';
import { addWeeks, addMonths, format } from 'date-fns';
import { convertCurrency } from '@/lib/currencyConversion';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { useDisplayName } from '@/hooks/useDisplayName';
import PersonPicker from '@/components/budget/PersonPicker';

const formatAmount = (n: number, currency: Currency = 'USD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(n);

function getMonthlyEquivalent(amount: number, cycle: BillingCycle): number {
  switch (cycle) {
    case 'weekly': return amount * 4.33;
    case 'biweekly': return amount * 2.17;
    case 'monthly': return amount;
    case 'quarterly': return amount / 3;
    case 'yearly': return amount / 12;
  }
}

function getDaysUntil(dateStr: string): number {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr); target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function SubscriptionsTab() {
  const { subscriptions, addSubscription, updateSubscription, deleteSubscription, accounts, subscriptionCategories, addSubscriptionCategory, updateSubscriptionCategory, deleteSubscriptionCategory, people, addTransaction, updateAccount, budgetCategories, updateBudgetCategory, deleteBudgetCategory, debts, updateDebt, deleteDebt, transactions } = useBudget();
  const { user } = useAuth();
  const subAutoLock = useAutoLock((id) => {
    const sub = subscriptions.find(s => s.id === id);
    if (sub && !sub.locked) { updateSubscription({ ...sub, locked: true }); return; }
    const cat = budgetCategories.find(c => c.id === id);
    if (cat && !cat.locked) { updateBudgetCategory({ ...cat, locked: true }); return; }
    const debt = debts.find(d => d.id === id);
    if (debt && !debt.locked) { updateDebt({ ...debt, locked: true }); }
  });
  const displayName = useDisplayName();
  const { toast } = useToast();
  const [confirmSubId, setConfirmSubId] = useState<string | null>(null);
  const [confirmSubDate, setConfirmSubDate] = useState(new Date().toISOString().slice(0, 10));
  // For recurring category confirm paid
  const [confirmCatId, setConfirmCatId] = useState<string | null>(null);
  const [confirmCatDate, setConfirmCatDate] = useState(new Date().toISOString().slice(0, 10));
  // For debt confirm paid
  const [confirmDebtId, setConfirmDebtId] = useState<string | null>(null);
  const [confirmDebtDate, setConfirmDebtDate] = useState(new Date().toISOString().slice(0, 10));
  // For debt one-off payment
  const [oneOffDebtId, setOneOffDebtId] = useState<string | null>(null);
  const [oneOffDebtAmount, setOneOffDebtAmount] = useState('');
  const [oneOffDebtAccountId, setOneOffDebtAccountId] = useState('');
  const [oneOffDebtDate, setOneOffDebtDate] = useState(new Date().toISOString().slice(0, 10));
  // Business expenses
  const [bizExpenses, setBizExpenses] = useState<BusinessExpense[]>([]);
  const [confirmBizId, setConfirmBizId] = useState<string | null>(null);
  const [confirmBizDate, setConfirmBizDate] = useState(new Date().toISOString().slice(0, 10));

  const fetchBizExpenses = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase.from('budget_business_expenses' as any).select('*').eq('user_id', user.id).eq('is_recurring', true);
    if (data) setBizExpenses((data as any[]).map(d => ({ ...d, amount: Number(d.amount), reminder_days: Array.isArray(d.reminder_days) ? d.reminder_days as number[] : [], is_recurring: d.is_recurring ?? false, payment_frequency: d.payment_frequency || 'monthly', next_payment_date: d.next_payment_date || null, paused: d.paused ?? false })));
  }, [user?.id]);

  useEffect(() => { fetchBizExpenses(); }, [fetchBizExpenses]);

  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [category, setCategory] = useState('');
  const [icon, setIcon] = useState('📺');
  const [nextBillingDate, setNextBillingDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [personId, setPersonId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const subDeleteConfirm = useDeleteConfirm();
  // Payment history
  const [historyItemId, setHistoryItemId] = useState<string | null>(null);
  const [historyItemType, setHistoryItemType] = useState<'sub' | 'cat' | null>(null);
  // Edit budget category state
  const [editCatOpen, setEditCatOpen] = useState(false);
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [ecName, setEcName] = useState('');
  const [editCatAmount, setEditCatAmount] = useState('');
  const [editCatIcon, setEditCatIcon] = useState('📁');
  const [editCatCurrency, setEditCatCurrency] = useState<Currency>('USD');
  const [editCatFrequency, setEditCatFrequency] = useState<BillingCycle>('monthly');
  const [editCatNextDate, setEditCatNextDate] = useState('');
  const [editCatAccountId, setEditCatAccountId] = useState('');
  const [editCatPersonId, setEditCatPersonId] = useState('');
  const [editCatCategory, setEditCatCategory] = useState('');

  const [catOpen, setCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');

  const checkNotifications = useCallback(() => {
    const notifiedKey = 'budget_sub_notified';
    const notified: Record<string, string[]> = JSON.parse(localStorage.getItem(notifiedKey) || '{}');
    const today = new Date().toISOString().slice(0, 10);
    if (!notified[today]) notified[today] = [];
    subscriptions.filter(s => s.active).forEach(sub => {
      const days = getDaysUntil(sub.nextBillingDate);
      const notifId3 = `${sub.id}_3day`; const notifId0 = `${sub.id}_today`;
      if (days === 3 && !notified[today].includes(notifId3)) { toast({ title: `⏰ ${sub.name} due in 3 days`, description: `${formatAmount(sub.amount, sub.currency)} due on ${sub.nextBillingDate}` }); notified[today].push(notifId3); }
      if (days === 0 && !notified[today].includes(notifId0)) { toast({ title: `🔔 ${sub.name} is due today!`, description: `${formatAmount(sub.amount, sub.currency)} payment due now`, variant: 'destructive' }); notified[today].push(notifId0); }
    });
    // Also check recurring budget categories
    budgetCategories.filter(c => c.isRecurring && !c.paused && c.nextPaymentDate).forEach(cat => {
      const days = getDaysUntil(cat.nextPaymentDate!);
      const notifId3 = `cat_${cat.id}_3day`; const notifId0 = `cat_${cat.id}_today`;
      if (days === 3 && !notified[today].includes(notifId3)) { toast({ title: `⏰ ${cat.name} due in 3 days`, description: `${CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol}${cat.budgeted.toFixed(2)} due on ${cat.nextPaymentDate}` }); notified[today].push(notifId3); }
      if (days === 0 && !notified[today].includes(notifId0)) { toast({ title: `🔔 ${cat.name} is due today!`, description: `${CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol}${cat.budgeted.toFixed(2)} payment due now`, variant: 'destructive' }); notified[today].push(notifId0); }
    });
    localStorage.setItem(notifiedKey, JSON.stringify({ [today]: notified[today] }));
  }, [subscriptions, budgetCategories, toast]);

  useEffect(() => { checkNotifications(); }, [checkNotifications]);

  const totalsByCurrency = useMemo(() => {
    const map: Record<string, number> = {};
    subscriptions.filter(s => s.active).forEach(s => { const cur = s.currency || 'USD'; map[cur] = (map[cur] || 0) + getMonthlyEquivalent(s.amount, s.billingCycle); });
    // Include recurring budget categories
    budgetCategories.filter(c => c.isRecurring && !c.paused).forEach(c => {
      const cur = c.currency || 'USD';
      map[cur] = (map[cur] || 0) + getMonthlyEquivalent(c.budgeted, (c.paymentFrequency || 'monthly') as BillingCycle);
    });
    // Include debts with payment frequency (exclude paused)
    debts.filter(d => !d.paused).forEach(d => {
      const cur = d.currency || 'USD';
      map[cur] = (map[cur] || 0) + getMonthlyEquivalent(d.minimumPayment, (d.paymentFrequency || 'monthly') as BillingCycle);
    });
    // Include recurring business expenses
    bizExpenses.filter(b => !b.paused).forEach(b => {
      const cur = b.currency || 'USD';
      map[cur] = (map[cur] || 0) + getMonthlyEquivalent(b.amount, (b.payment_frequency || 'monthly') as BillingCycle);
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [subscriptions, budgetCategories, debts, bizExpenses]);

  const recurringCategories = useMemo(() =>
    budgetCategories,
  [budgetCategories]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !category) return;
    const data = { name, amount: parseFloat(amount), billingCycle, category, icon, nextBillingDate, accountId: accountId || undefined, active: true, currency, personId: personId && personId !== 'none' ? personId : undefined };
    if (editId) updateSubscription({ ...data, id: editId, active: subscriptions.find(s => s.id === editId)?.active ?? true });
    else addSubscription(data);
    resetForm();
  };
  const resetForm = () => { setName(''); setAmount(''); setBillingCycle('monthly'); setCategory(''); setIcon('📺'); setNextBillingDate(new Date().toISOString().slice(0, 10)); setAccountId(''); setCurrency('USD'); setPersonId(''); setEditId(null); setOpen(false); };
  const startEdit = (s: Subscription) => { setEditId(s.id); setName(s.name); setAmount(String(s.amount)); setBillingCycle(s.billingCycle); setCategory(s.category); setIcon(s.icon); setNextBillingDate(s.nextBillingDate); setAccountId(s.accountId || ''); setCurrency(s.currency || 'USD'); setPersonId(s.personId || ''); setOpen(true); };
  const toggleActive = (s: Subscription) => updateSubscription({ ...s, active: !s.active });

  const startEditCat = (cat: typeof budgetCategories[0]) => {
    setEditCatId(cat.id); setEcName(cat.name); setEditCatAmount(String(cat.budgeted)); setEditCatIcon(cat.icon);
    setEditCatCurrency((cat.currency || 'USD') as Currency); setEditCatFrequency((cat.paymentFrequency || 'monthly') as BillingCycle);
    setEditCatNextDate(cat.nextPaymentDate || ''); setEditCatAccountId(cat.accountId || ''); setEditCatPersonId(cat.personId || '');
    setEditCatCategory(cat.category || '');
    setEditCatOpen(true);
  };
  const resetEditCat = () => { setEditCatId(null); setEcName(''); setEditCatAmount(''); setEditCatIcon('📁'); setEditCatCurrency('USD'); setEditCatFrequency('monthly'); setEditCatNextDate(''); setEditCatAccountId(''); setEditCatPersonId(''); setEditCatCategory(''); setEditCatOpen(false); };
  const handleEditCatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCatId || !ecName || !editCatAmount) return;
    updateBudgetCategory({ id: editCatId, name: ecName, budgeted: parseFloat(editCatAmount), icon: editCatIcon, currency: editCatCurrency, paymentFrequency: editCatFrequency, nextPaymentDate: editCatNextDate || undefined, accountId: editCatAccountId && editCatAccountId !== 'none' ? editCatAccountId : undefined, isRecurring: true, personId: editCatPersonId && editCatPersonId !== 'none' ? editCatPersonId : undefined, category: editCatCategory });
    toast({ title: '✅ Updated', description: `${ecName} has been updated` });
    resetEditCat();
  };

  const getNextDate = (currentDate: string, frequency: BillingCycle): string => {
    const base = new Date(currentDate);
    switch (frequency) {
      case 'weekly': return format(addWeeks(base, 1), 'yyyy-MM-dd');
      case 'biweekly': return format(addWeeks(base, 2), 'yyyy-MM-dd');
      case 'monthly': return format(addMonths(base, 1), 'yyyy-MM-dd');
      case 'quarterly': return format(addMonths(base, 3), 'yyyy-MM-dd');
      case 'yearly': return format(addMonths(base, 12), 'yyyy-MM-dd');
      default: return format(addMonths(base, 1), 'yyyy-MM-dd');
    }
  };

  const handleConfirmSubPaid = async (subId: string) => {
    const sub = subscriptions.find(s => s.id === subId);
    if (!sub) return;
    addTransaction({ type: 'expense', amount: sub.amount, category: sub.category, description: `${sub.name} - subscription payment`, date: confirmSubDate, accountId: sub.accountId, currency: sub.currency });
    if (sub.accountId) {
      const acct = accounts.find(a => a.id === sub.accountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const subCur = sub.currency || 'USD';
        const deductAmount = acctCur !== subCur ? await convertCurrency(sub.amount, subCur, acctCur) : sub.amount;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }
    const nextDate = getNextDate(sub.nextBillingDate, sub.billingCycle);
    updateSubscription({ ...sub, nextBillingDate: nextDate });
    toast({ title: '✅ Payment recorded', description: `${sub.name} marked as paid on ${confirmSubDate}. Next due: ${nextDate}` });
    setConfirmSubId(null);
    setConfirmSubDate(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmCatPaid = async (catId: string) => {
    const cat = budgetCategories.find(c => c.id === catId);
    if (!cat) return;
    addTransaction({ type: 'expense', amount: cat.budgeted, category: cat.name, description: `${cat.name} - recurring payment`, date: confirmCatDate, accountId: cat.accountId, currency: cat.currency });
    if (cat.accountId) {
      const acct = accounts.find(a => a.id === cat.accountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const catCur = cat.currency || 'USD';
        const deductAmount = acctCur !== catCur ? await convertCurrency(cat.budgeted, catCur, acctCur) : cat.budgeted;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }
    const nextDate = getNextDate(cat.nextPaymentDate || new Date().toISOString().slice(0, 10), (cat.paymentFrequency || 'monthly') as BillingCycle);
    updateBudgetCategory({ ...cat, nextPaymentDate: nextDate });
    toast({ title: '✅ Payment recorded', description: `${cat.name} marked as paid on ${confirmCatDate}. Next due: ${nextDate}` });
    setConfirmCatId(null);
    setConfirmCatDate(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmDebtPaid = async (debtId: string) => {
    const debt = debts.find(d => d.id === debtId);
    if (!debt) return;
    const freq = (debt.paymentFrequency || 'monthly') as BillingCycle;
    const sym = CURRENCIES.find(c => c.value === (debt.currency || 'USD'))?.symbol || '$';
    const actualPayment = Math.min(debt.minimumPayment, debt.balance);
    addTransaction({ type: 'expense', amount: actualPayment, category: 'Debt Payment', description: `${debt.name} - scheduled payment`, date: confirmDebtDate, accountId: debt.accountId, currency: debt.currency });
    if (debt.accountId) {
      const acct = accounts.find(a => a.id === debt.accountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const debtCur = debt.currency || 'USD';
        const deductAmount = acctCur !== debtCur ? await convertCurrency(actualPayment, debtCur, acctCur) : actualPayment;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }
    const newBalance = Math.max(0, debt.balance - actualPayment);
    if (newBalance <= 0) {
      // Debt fully paid - archive and delete
      const totalPaid = transactions.filter(t => t.category === 'Debt Payment' && t.description?.includes(debt.name)).reduce((s, t) => s + t.amount, 0) + actualPayment;
      if (user?.id) {
        await supabase.from('budget_paid_debts').insert({ user_id: user.id, name: debt.name, original_balance: debt.balance + totalPaid - actualPayment, total_paid: totalPaid, currency: debt.currency || 'USD', paid_off_date: new Date().toISOString().slice(0, 10) } as any);
      }
      deleteDebt(debt.id);
      toast({ title: '🎉 Debt paid off!', description: `${debt.name} is completely paid off! It has been archived to your Debts Paid Off history.` });
    } else {
      const nextDate = getNextDate(debt.nextPaymentDate || new Date().toISOString().slice(0, 10), freq);
      updateDebt({ ...debt, balance: newBalance, nextPaymentDate: nextDate });
      toast({ title: '✅ Debt payment recorded', description: `${sym}${actualPayment.toFixed(2)} paid on ${debt.name}. Balance: ${sym}${newBalance.toFixed(2)}. Next: ${nextDate}` });
    }
    setConfirmDebtId(null);
    setConfirmDebtDate(new Date().toISOString().slice(0, 10));
  };

  const handleOneOffDebtPayment = async () => {
    const debt = debts.find(d => d.id === oneOffDebtId);
    if (!debt || !oneOffDebtAmount) return;
    const amount = parseFloat(oneOffDebtAmount);
    if (isNaN(amount) || amount <= 0) return;
    const sym = CURRENCIES.find(c => c.value === (debt.currency || 'USD'))?.symbol || '$';
    const newBalance = Math.max(0, debt.balance - amount);
    updateDebt({ ...debt, balance: newBalance });
    const payAccountId = oneOffDebtAccountId && oneOffDebtAccountId !== 'none' ? oneOffDebtAccountId : debt.accountId;
    addTransaction({ type: 'expense', amount, category: 'Debt Payment', description: `One-off payment - ${debt.name}`, date: oneOffDebtDate, accountId: payAccountId, currency: debt.currency });
    if (payAccountId && payAccountId !== 'none') {
      const acct = accounts.find(a => a.id === payAccountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const debtCur = debt.currency || 'USD';
        const deductAmount = acctCur !== debtCur ? await convertCurrency(amount, debtCur, acctCur) : amount;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }
    toast({ title: '✅ One-off payment recorded', description: `${sym}${amount.toFixed(2)} paid towards ${debt.name}. New balance: ${sym}${newBalance.toFixed(2)}` });
    setOneOffDebtId(null); setOneOffDebtAmount(''); setOneOffDebtAccountId(''); setOneOffDebtDate(new Date().toISOString().slice(0, 10));
  };

  const handleConfirmBizPaid = async (bizId: string) => {
    const biz = bizExpenses.find(b => b.id === bizId);
    if (!biz) return;
    addTransaction({ type: 'expense', amount: biz.amount, category: biz.category || 'Business', description: `${biz.name} - business expense payment`, date: confirmBizDate, accountId: biz.account_id || undefined, currency: biz.currency as Currency });
    if (biz.account_id) {
      const acct = accounts.find(a => a.id === biz.account_id);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const bizCur = biz.currency || 'USD';
        const deductAmount = acctCur !== bizCur ? await convertCurrency(biz.amount, bizCur, acctCur) : biz.amount;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }
    const nextDate = getNextDate(biz.next_payment_date || new Date().toISOString().slice(0, 10), (biz.payment_frequency || 'monthly') as BillingCycle);
    await supabase.from('budget_business_expenses' as any).update({ next_payment_date: nextDate } as any).eq('id', biz.id);
    toast({ title: '✅ Payment recorded', description: `${biz.name} marked as paid on ${confirmBizDate}. Next due: ${nextDate}` });
    setConfirmBizId(null);
    setConfirmBizDate(new Date().toISOString().slice(0, 10));
    fetchBizExpenses();
  };

  const handleAddCategory = () => { if (!newCatName.trim()) return; addSubscriptionCategory(newCatName.trim()); setNewCatName(''); };
  const handleUpdateCategory = (oldName: string) => { if (!editCatName.trim()) return; updateSubscriptionCategory(oldName, editCatName.trim()); setEditingCat(null); setEditCatName(''); };

  const activeCount = subscriptions.filter(s => s.active).length + recurringCategories.filter(c => !c.paused).length + debts.filter(d => !d.paused).length + bizExpenses.filter(b => !b.paused).length;
  const pausedCount = subscriptions.filter(s => !s.active).length + recurringCategories.filter(c => c.paused).length + debts.filter(d => d.paused).length + bizExpenses.filter(b => b.paused).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold">{displayName ? `${displayName}'s Recurring Payments` : "My Recurring Payments"}</h1>
          <p className="text-muted-foreground">Track subscriptions & recurring payments</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={catOpen} onOpenChange={setCatOpen}>
            <DialogTrigger asChild><Button variant="outline" className="gap-2"><Settings2 className="h-4 w-4" /> Categories</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Manage Categories</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Input value={newCatName} onChange={e => setNewCatName(e.target.value)} placeholder="New category name" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCategory(); } }} />
                  <Button onClick={handleAddCategory} disabled={!newCatName.trim()}><Plus className="h-4 w-4" /></Button>
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {subscriptionCategories.map(cat => (
                    <div key={cat} className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted/50 group">
                      {editingCat === cat ? (
                        <div className="flex gap-2 flex-1">
                          <Input value={editCatName} onChange={e => setEditCatName(e.target.value)} className="h-8" autoFocus onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleUpdateCategory(cat); } if (e.key === 'Escape') setEditingCat(null); }} />
                          <Button size="sm" onClick={() => handleUpdateCategory(cat)}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingCat(null)}>Cancel</Button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm">{cat}</span>
                          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingCat(cat); setEditCatName(cat); }}><Pencil className="h-3 w-3" /></Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => subDeleteConfirm.requestDelete(`subCat:${cat}`)}><Trash2 className="h-3 w-3" /></Button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                  {subscriptionCategories.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No categories yet</p>}
                </div>
              </div>
            </DialogContent>
          </Dialog>
          <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); setOpen(v); }}>
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> Recurring Payment</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Edit' : 'New'} Recurring Payment</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex gap-3">
                  <div className="space-y-2"><Label>Icon</Label><BudgetEmojiPicker value={icon} onChange={setIcon} /></div>
                  <div className="space-y-2 flex-1"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Netflix" required /></div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2"><Label>Amount</Label><Input type="number" step="0.01" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" required /></div>
                  <div className="space-y-2"><Label>Currency</Label><Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-2"><Label>Billing Cycle</Label><Select value={billingCycle} onValueChange={(v) => setBillingCycle(v as BillingCycle)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Category</Label>
                    <Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setCatOpen(true)}><Plus className="h-3 w-3" /> Add</Button>
                  </div>
                  <Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent>{subscriptionCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="space-y-2"><Label>Next Billing Date</Label><Input type="date" value={nextBillingDate} onChange={e => setNextBillingDate(e.target.value)} /></div>
                {accounts.length > 0 && (
                  <div className="space-y-2"><Label>Linked Account (optional)</Label><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger><SelectContent>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select></div>
                )}
                <PersonPicker value={personId} onChange={setPersonId} />
                <Button type="submit" className="w-full">{editId ? 'Update' : 'Add'} Recurring Payment</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-4 pb-4 text-center"><p className="text-xs text-muted-foreground mb-1">Monthly Cost</p>{totalsByCurrency.length === 0 && <p className="text-2xl font-bold font-mono text-loss">{formatAmount(0)}</p>}{totalsByCurrency.map(([cur, amt]) => <p key={cur} className="text-lg font-bold font-mono text-loss"><span className={`${CURRENCY_COLORS[cur] || 'text-yellow-400'} font-extrabold`}>{cur}</span> {formatAmount(amt, cur as Currency).replace(/^[A-Z$]+\s?/, '')}</p>)}</CardContent></Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-4 pb-4 text-center"><p className="text-xs text-muted-foreground mb-1">Yearly Cost</p>{totalsByCurrency.length === 0 && <p className="text-2xl font-bold font-mono text-loss">{formatAmount(0)}</p>}{totalsByCurrency.map(([cur, amt]) => <p key={cur} className="text-lg font-bold font-mono text-loss"><span className={`${CURRENCY_COLORS[cur] || 'text-yellow-400'} font-extrabold`}>{cur}</span> {formatAmount(amt * 12, cur as Currency).replace(/^[A-Z$]+\s?/, '')}</p>)}</CardContent></Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-4 pb-4 text-center"><p className="text-xs text-muted-foreground mb-1">Active</p><p className="text-2xl font-bold font-mono text-profit">{activeCount}</p></CardContent></Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-4 pb-4 text-center"><p className="text-xs text-muted-foreground mb-1">Paused</p><p className="text-2xl font-bold font-mono text-muted-foreground">{pausedCount}</p></CardContent></Card>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search subscriptions & recurring payments..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Unified Recurring Payments List */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2"><CalendarClock className="h-4 w-4 text-primary" /> Recurring Payments</h2>
        {(() => {
          const q = searchQuery.trim().toLowerCase();
          // Build unified items
          const subItems = subscriptions.filter(s => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)).map(sub => ({
            type: 'sub' as const, id: sub.id, name: sub.name, icon: sub.icon, amount: sub.amount,
            currency: sub.currency || 'USD', frequency: sub.billingCycle, nextDate: sub.nextBillingDate,
            paused: !sub.active, locked: sub.locked ?? false, linkedAccount: accounts.find(a => a.id === sub.accountId),
            category: sub.category, raw: sub,
          }));
          const catItems = recurringCategories.filter(c => !q || c.name.toLowerCase().includes(q) || (c.category || '').toLowerCase().includes(q)).map(cat => ({
            type: 'cat' as const, id: cat.id, name: cat.name, icon: cat.icon, amount: cat.budgeted,
            currency: (cat.currency || 'USD') as string, frequency: (cat.paymentFrequency || 'monthly') as BillingCycle,
            nextDate: cat.nextPaymentDate || '', paused: cat.paused ?? false, locked: cat.locked ?? false,
            linkedAccount: cat.accountId ? accounts.find(a => a.id === cat.accountId) : undefined,
            category: cat.category || '', raw: cat,
          }));
          const bizItems = bizExpenses.filter(b => !q || b.name.toLowerCase().includes(q) || (b.category || '').toLowerCase().includes(q)).map(biz => ({
            type: 'biz' as const, id: biz.id, name: biz.name, icon: biz.icon, amount: biz.amount,
            currency: (biz.currency || 'USD') as string, frequency: (biz.payment_frequency || 'monthly') as BillingCycle,
            nextDate: biz.next_payment_date || '', paused: biz.paused ?? false, locked: biz.locked ?? false,
            linkedAccount: biz.account_id ? accounts.find(a => a.id === biz.account_id) : undefined,
            category: biz.category || '', raw: biz,
          }));
          const debtItems = debts.filter(d => !q || d.name.toLowerCase().includes(q)).map(debt => ({
            type: 'debt' as const, id: debt.id, name: debt.name, icon: '💳', amount: debt.minimumPayment,
            currency: (debt.currency || 'USD') as string, frequency: (debt.paymentFrequency || 'monthly') as BillingCycle,
            nextDate: debt.nextPaymentDate || '', paused: debt.paused ?? false, locked: debt.locked ?? false,
            linkedAccount: debt.accountId ? accounts.find(a => a.id === debt.accountId) : undefined,
            category: 'Debt Payment', raw: debt,
            interestRate: debt.interestRate, balance: debt.balance,
          }));
          const allItems = [...subItems, ...catItems, ...bizItems, ...debtItems].sort((a, b) => {
            if (!a.nextDate) return 1;
            if (!b.nextDate) return -1;
            return new Date(a.nextDate).getTime() - new Date(b.nextDate).getTime();
          });

          if (allItems.length === 0) {
            return (
              <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
                <CardContent className="py-8 text-center">
                  <p className="text-muted-foreground text-sm">No recurring payments yet</p>
                </CardContent>
              </Card>
            );
          }

          return allItems.map(item => {
            const monthly = getMonthlyEquivalent(item.amount, item.frequency);
            const daysUntil = item.nextDate ? getDaysUntil(item.nextDate) : null;
            const sym = CURRENCIES.find(c => c.value === item.currency)?.symbol || '$';
            const freqLabel = BILLING_CYCLES.find(b => b.value === item.frequency)?.label || 'Monthly';
            const freqShort = item.frequency === 'yearly' ? 'yr' : item.frequency === 'quarterly' ? 'qtr' : item.frequency === 'biweekly' ? '2wk' : item.frequency === 'weekly' ? 'wk' : 'mo';

            return (
              <Card key={`${item.type}-${item.id}`} className={`bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm group transition-opacity ${item.paused ? 'opacity-60' : ''}`}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <span className="text-3xl">{item.icon}</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-base truncate flex items-center gap-1.5">{item.name}{item.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                          {item.paused && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">⏸ Paused</Badge>}
                          {!item.paused && daysUntil !== null && daysUntil < 0 && <Badge variant="destructive" className="text-[10px] px-1.5 py-0 animate-pulse">⚠ Overdue {Math.abs(daysUntil)}d</Badge>}
                          {!item.paused && daysUntil !== null && daysUntil <= 3 && daysUntil >= 0 && <Badge variant={daysUntil === 0 ? 'destructive' : 'secondary'} className="text-[10px] px-1.5 py-0">{daysUntil === 0 ? 'Due today' : `${daysUntil}d left`}</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <Badge variant="outline" className="text-[10px] h-4 px-1">{item.type === 'biz' ? 'Business' : item.type === 'debt' ? 'Debt' : 'Recurring'}</Badge>
                          {item.type === 'biz' && <Briefcase className="h-3 w-3 text-primary" />}
                          {item.type === 'debt' && <Snowflake className="h-3 w-3 text-primary" />}
                          {item.type === 'debt' && 'interestRate' in item && <span>{(item as any).interestRate}% APR</span>}
                          {item.category && item.type !== 'debt' && <span>{item.category}</span>}
                          <span className="capitalize">· {freqLabel}</span>
                          {item.linkedAccount && <><span>·</span><span>{item.linkedAccount.icon} {item.linkedAccount.name}</span></>}
                        </div>
                        {item.nextDate && (
                           <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground"><CalendarClock className="h-3 w-3" /><span>Next: {item.nextDate}</span></div>
                         )}
                         {item.type === 'debt' && 'balance' in item && (
                           <p className="text-xs text-muted-foreground mt-0.5">Balance: {sym}{(item as any).balance.toFixed(2)}</p>
                         )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className={`font-mono font-semibold text-lg ${item.paused ? 'text-muted-foreground line-through' : 'text-loss'}`}>{sym}{item.amount.toFixed(2)}<span className="text-sm text-muted-foreground font-normal">/{freqShort}</span></p>
                      {!item.paused && (
                        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold text-profit border-profit/30 hover:bg-profit/10" onClick={() => item.type === 'sub' ? setConfirmSubId(item.id) : item.type === 'biz' ? setConfirmBizId(item.id) : item.type === 'debt' ? setConfirmDebtId(item.id) : setConfirmCatId(item.id)} title="Confirm Paid"><CheckCircle2 className="h-3.5 w-3.5" /> Confirm Paid</Button>
                      )}
                      {!item.paused && item.type === 'debt' && (
                        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/10" onClick={() => { setOneOffDebtId(item.id); setOneOffDebtAccountId((item.raw as any).accountId || ''); }}><DollarSign className="h-3.5 w-3.5" /> One-Off Payment</Button>
                      )}
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setHistoryItemId(item.id); setHistoryItemType(item.type as 'sub' | 'cat'); }} title="Payment History"><History className="h-4 w-4" /></Button>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                         <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                           if (item.type === 'sub') toggleActive(item.raw as any);
                           else if (item.type === 'biz') {
                             supabase.from('budget_business_expenses' as any).update({ paused: !item.paused } as any).eq('id', item.id).then(() => fetchBizExpenses());
                           } else if (item.type === 'debt') { updateDebt({ ...(item.raw as any), paused: !item.paused }); toast({ title: item.paused ? '▶️ Resumed' : '⏸️ Paused', description: `${item.name} ${item.paused ? 'included in' : 'excluded from'} monthly totals` }); }
                           else updateBudgetCategory({ ...(item.raw as any), paused: !item.paused });
                         }} title={item.paused ? 'Resume' : 'Pause'}>{item.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</Button>
                         <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                           const newLocked = !item.locked;
                           if (item.type === 'sub') updateSubscription({ ...(item.raw as any), locked: newLocked });
                           else if (item.type === 'biz') supabase.from('budget_business_expenses' as any).update({ locked: newLocked } as any).eq('id', item.id).then(() => fetchBizExpenses());
                           else if (item.type === 'debt') updateDebt({ ...(item.raw as any), locked: newLocked });
                           else updateBudgetCategory({ ...(item.raw as any), locked: newLocked });
                           if (!newLocked) subAutoLock.trackUnlock(item.id); else subAutoLock.trackLock(item.id);
                         }} title={item.locked ? 'Unlock' : 'Lock'}>{item.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</Button>
                         {!item.locked && item.type !== 'biz' && item.type !== 'debt' && <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => item.type === 'sub' ? startEdit(item.raw as any) : startEditCat(item.raw as any)}><Pencil className="h-4 w-4" /></Button>}
                         {!item.locked && item.type !== 'debt' && <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => subDeleteConfirm.requestDelete(`${item.type}:${item.id}`)}><Trash2 className="h-4 w-4" /></Button>}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          });
        })()}
      </div>

      {/* Debt Repayments */}
      {debts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2"><Snowflake className="h-4 w-4 text-primary" /> Debt Repayments</h2>
          {debts.filter(d => {
            if (!searchQuery.trim()) return true;
            return d.name.toLowerCase().includes(searchQuery.toLowerCase());
          }).sort((a, b) => {
            if (!a.nextPaymentDate) return 1;
            if (!b.nextPaymentDate) return -1;
            return new Date(a.nextPaymentDate).getTime() - new Date(b.nextPaymentDate).getTime();
          }).map(debt => {
            const freq = (debt.paymentFrequency || 'monthly') as BillingCycle;
            const monthly = getMonthlyEquivalent(debt.minimumPayment, freq);
            const linkedAccount = debt.accountId ? accounts.find(a => a.id === debt.accountId) : null;
            const daysUntil = debt.nextPaymentDate ? getDaysUntil(debt.nextPaymentDate) : null;
            const sym = CURRENCIES.find(c => c.value === (debt.currency || 'USD'))?.symbol || '$';
            return (
              <Card key={debt.id} className={`bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm group ${debt.paused ? 'opacity-60' : ''}`}>
                <CardContent className="pt-4 pb-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <span className="text-3xl">💳</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-base truncate flex items-center gap-1.5">{debt.name}{debt.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                          {debt.paused && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Paused</Badge>}
                          {!debt.paused && daysUntil !== null && daysUntil < 0 && <Badge variant="destructive" className="text-[10px] px-1.5 py-0 animate-pulse">⚠ Overdue {Math.abs(daysUntil)}d</Badge>}
                          {!debt.paused && daysUntil !== null && daysUntil <= 3 && daysUntil >= 0 && <Badge variant={daysUntil === 0 ? 'destructive' : 'secondary'} className="text-[10px] px-1.5 py-0">{daysUntil === 0 ? 'Due today' : `${daysUntil}d left`}</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <Badge variant="outline" className="text-[10px] h-4 px-1">Debt</Badge>
                          <span>{debt.interestRate}% APR</span>
                          <span className="capitalize">· {BILLING_CYCLES.find(b => b.value === freq)?.label || 'Monthly'}</span>
                          {linkedAccount && <><span>·</span><span>{linkedAccount.icon} {linkedAccount.name}</span></>}
                        </div>
                        {debt.nextPaymentDate && (
                          <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground"><CalendarClock className="h-3 w-3" /><span>Next: {debt.nextPaymentDate}</span></div>
                        )}
                        <p className="text-xs text-muted-foreground mt-0.5">Balance: {sym}{debt.balance.toFixed(2)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className={`font-mono font-semibold text-lg ${debt.paused ? 'text-muted-foreground line-through' : 'text-loss'}`}>{sym}{debt.minimumPayment.toFixed(2)}<span className="text-sm text-muted-foreground font-normal">/{freq === 'yearly' ? 'yr' : freq === 'quarterly' ? 'qtr' : freq === 'biweekly' ? '2wk' : freq === 'weekly' ? 'wk' : 'mo'}</span></p>
                      {!debt.paused && (
                        <>
                          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold text-profit border-profit/30 hover:bg-profit/10" onClick={() => setConfirmDebtId(debt.id)} title="Confirm Paid"><CheckCircle2 className="h-3.5 w-3.5" /> Confirm Paid</Button>
                          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/10" onClick={() => { setOneOffDebtId(debt.id); setOneOffDebtAccountId(debt.accountId || ''); }}><DollarSign className="h-3.5 w-3.5" /> One-Off Payment</Button>
                        </>
                      )}
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { updateDebt({ ...debt, paused: !debt.paused }); toast({ title: debt.paused ? '▶️ Debt resumed' : '⏸️ Debt paused', description: `${debt.name} ${debt.paused ? 'included in' : 'excluded from'} monthly totals` }); }} title={debt.paused ? 'Resume' : 'Pause'}>{debt.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { const newLocked = !debt.locked; updateDebt({ ...debt, locked: newLocked }); if (!newLocked) subAutoLock.trackUnlock(debt.id); else subAutoLock.trackLock(debt.id); }} title={debt.locked ? 'Unlock' : 'Lock'}>{debt.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Confirm Subscription Payment Dialog */}
      <Dialog open={!!confirmSubId} onOpenChange={(v) => { if (!v) setConfirmSubId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm Payment</DialogTitle></DialogHeader>
          {(() => { const sub = subscriptions.find(s => s.id === confirmSubId); if (!sub) return null; const linkedAcct = sub.accountId ? accounts.find(a => a.id === sub.accountId) : null; return (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Has <strong>{sub.name}</strong> ({formatAmount(sub.amount, sub.currency)}) been paid?</p>
              <div className="space-y-2">
                <Label>Payment Date</Label>
                <Input type="date" value={confirmSubDate} onChange={e => setConfirmSubDate(e.target.value)} />
              </div>
              {linkedAcct && <p className="text-xs text-muted-foreground">💳 {linkedAcct.icon} {linkedAcct.name} balance will be updated ({formatAmount(linkedAcct.balance, sub.currency)} → {formatAmount(linkedAcct.balance - sub.amount, sub.currency)})</p>}
              <p className="text-xs text-muted-foreground">Next payment date will auto-advance to the next {sub.billingCycle} cycle.</p>
              <div className="flex gap-2">
                <Button className="flex-1 gap-2" onClick={() => handleConfirmSubPaid(sub.id)}><CheckCircle2 className="h-4 w-4" /> Yes, Mark as Paid</Button>
                <Button variant="outline" className="flex-1" onClick={() => { setConfirmSubId(null); setConfirmSubDate(new Date().toISOString().slice(0, 10)); }}>Not Yet</Button>
              </div>
            </div>
          ); })()}
        </DialogContent>
      </Dialog>

      {/* Confirm Recurring Category Payment Dialog */}
      <Dialog open={!!confirmCatId} onOpenChange={(v) => { if (!v) setConfirmCatId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm Payment</DialogTitle></DialogHeader>
          {(() => { const cat = budgetCategories.find(c => c.id === confirmCatId); if (!cat) return null; const sym = CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol || '$'; const linkedAcct = cat.accountId ? accounts.find(a => a.id === cat.accountId) : null; return (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Has <strong>{cat.name}</strong> ({sym}{cat.budgeted.toFixed(2)}) been paid?</p>
              <div className="space-y-2">
                <Label>Payment Date</Label>
                <Input type="date" value={confirmCatDate} onChange={e => setConfirmCatDate(e.target.value)} />
              </div>
              {linkedAcct && <p className="text-xs text-muted-foreground">💳 {linkedAcct.icon} {linkedAcct.name} balance will be updated ({sym}{linkedAcct.balance.toFixed(2)} → {sym}{(linkedAcct.balance - cat.budgeted).toFixed(2)})</p>}
              <p className="text-xs text-muted-foreground">Next payment date will auto-advance to the next {BILLING_CYCLES.find(b => b.value === cat.paymentFrequency)?.label?.toLowerCase() || 'monthly'} cycle.</p>
              <div className="flex gap-2">
                <Button className="flex-1 gap-2" onClick={() => handleConfirmCatPaid(cat.id)}><CheckCircle2 className="h-4 w-4" /> Yes, Mark as Paid</Button>
                <Button variant="outline" className="flex-1" onClick={() => { setConfirmCatId(null); setConfirmCatDate(new Date().toISOString().slice(0, 10)); }}>Not Yet</Button>
              </div>
            </div>
          ); })()}
        </DialogContent>
      </Dialog>

      {/* Confirm Debt Payment Dialog */}
      <Dialog open={!!confirmDebtId} onOpenChange={(v) => { if (!v) setConfirmDebtId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm Debt Payment</DialogTitle></DialogHeader>
          {(() => { const debt = debts.find(d => d.id === confirmDebtId); if (!debt) return null; const sym = CURRENCIES.find(c => c.value === (debt.currency || 'USD'))?.symbol || '$'; const linkedAcct = debt.accountId ? accounts.find(a => a.id === debt.accountId) : null; const freq = (debt.paymentFrequency || 'monthly') as BillingCycle; return (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Has <strong>{debt.name}</strong> minimum payment of <strong>{sym}{debt.minimumPayment.toFixed(2)}</strong> been paid?</p>
              <p className="text-xs text-muted-foreground">Current balance: {sym}{debt.balance.toFixed(2)} → {sym}{Math.max(0, debt.balance - debt.minimumPayment).toFixed(2)}</p>
              <div className="space-y-2">
                <Label>Payment Date</Label>
                <Input type="date" value={confirmDebtDate} onChange={e => setConfirmDebtDate(e.target.value)} />
              </div>
              {linkedAcct && <p className="text-xs text-muted-foreground">💳 {linkedAcct.icon} {linkedAcct.name} balance will be updated</p>}
              <p className="text-xs text-muted-foreground">Next payment date will auto-advance to the next {BILLING_CYCLES.find(b => b.value === freq)?.label?.toLowerCase() || 'monthly'} cycle.</p>
              <div className="flex gap-2">
                <Button className="flex-1 gap-2" onClick={() => handleConfirmDebtPaid(debt.id)}><CheckCircle2 className="h-4 w-4" /> Yes, Mark as Paid</Button>
                <Button variant="outline" className="flex-1" onClick={() => { setConfirmDebtId(null); setConfirmDebtDate(new Date().toISOString().slice(0, 10)); }}>Not Yet</Button>
              </div>
            </div>
          ); })()}
        </DialogContent>
      </Dialog>

      {/* One-Off Debt Payment Dialog */}
      <Dialog open={!!oneOffDebtId} onOpenChange={(v) => { if (!v) { setOneOffDebtId(null); setOneOffDebtAmount(''); setOneOffDebtAccountId(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>One-Off Debt Payment</DialogTitle></DialogHeader>
          {(() => { const debt = debts.find(d => d.id === oneOffDebtId); if (!debt) return null; const sym = CURRENCIES.find(c => c.value === (debt.currency || 'USD'))?.symbol || '$'; return (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Make a one-off extra payment towards <strong>{debt.name}</strong></p>
              <p className="text-xs text-muted-foreground">Current balance: <span className="font-mono font-semibold text-loss">{sym}{debt.balance.toFixed(2)}</span></p>
              <div className="space-y-2"><Label>Payment Amount</Label><Input type="number" step="0.01" min="0.01" value={oneOffDebtAmount} onChange={e => setOneOffDebtAmount(e.target.value)} placeholder="0.00" /></div>
              <div className="space-y-2"><Label>Payment Date</Label><Input type="date" value={oneOffDebtDate} onChange={e => setOneOffDebtDate(e.target.value)} /></div>
              {accounts.length > 0 && (
                <div className="space-y-2">
                  <Label>Pay From Account</Label>
                  <Select value={oneOffDebtAccountId} onValueChange={setOneOffDebtAccountId}>
                    <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No account</SelectItem>
                      {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name} ({sym}{a.balance.toFixed(2)})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <Button className="w-full gap-2" onClick={handleOneOffDebtPayment} disabled={!oneOffDebtAmount || parseFloat(oneOffDebtAmount) <= 0}>
                <DollarSign className="h-4 w-4" /> Record Payment
              </Button>
            </div>
          ); })()}
        </DialogContent>
      </Dialog>

      {/* Payment History Dialog */}
      <Dialog open={!!historyItemId} onOpenChange={(v) => { if (!v) { setHistoryItemId(null); setHistoryItemType(null); } }}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><History className="h-4 w-4" /> Payment History</DialogTitle></DialogHeader>
          {(() => {
            if (!historyItemId || !historyItemType) return null;
            let itemName = '';
            let itemIcon = '';
            let sym = '$';
            let itemAmount = 0;
            let freq = '';
            if (historyItemType === 'sub') {
              const sub = subscriptions.find(s => s.id === historyItemId);
              if (!sub) return null;
              itemName = sub.name; itemIcon = sub.icon; itemAmount = sub.amount;
              sym = CURRENCIES.find(c => c.value === (sub.currency || 'USD'))?.symbol || '$';
              freq = BILLING_CYCLES.find(b => b.value === sub.billingCycle)?.label || 'Monthly';
            } else {
              const cat = budgetCategories.find(c => c.id === historyItemId);
              if (!cat) return null;
              itemName = cat.name; itemIcon = cat.icon; itemAmount = cat.budgeted;
              sym = CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol || '$';
              freq = BILLING_CYCLES.find(b => b.value === cat.paymentFrequency)?.label || 'Monthly';
            }
            const history = transactions
              .filter(t => t.type === 'expense' && (t.category === itemName || t.description?.includes(itemName)))
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-border/50">
                  <span className="text-xl">{itemIcon}</span>
                  <div>
                    <p className="text-sm font-semibold">{itemName}</p>
                    <p className="text-xs text-muted-foreground capitalize">{freq} · {sym}{itemAmount.toFixed(2)}</p>
                  </div>
                </div>
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No payments recorded yet</p>
                ) : (
                  <div className="space-y-2">
                    {history.map(t => (
                      <div key={t.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                        <div>
                          <p className="text-sm font-medium">{new Date(t.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                          {t.description && <p className="text-[10px] text-muted-foreground">{t.description}</p>}
                        </div>
                        <span className="font-mono text-sm text-loss font-semibold">-{sym}{t.amount.toFixed(2)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center pt-2 border-t border-border/50">
                      <span className="text-xs text-muted-foreground font-medium">{history.length} payment{history.length !== 1 ? 's' : ''}</span>
                      <span className="font-mono text-sm font-bold text-loss">Total: {sym}{history.reduce((s, t) => s + t.amount, 0).toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Edit Budget Category Dialog */}
      <Dialog open={editCatOpen} onOpenChange={(v) => { if (!v) resetEditCat(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Recurring Payment</DialogTitle></DialogHeader>
          <form onSubmit={handleEditCatSubmit} className="space-y-4">
            <div className="flex gap-3">
              <div className="space-y-2"><Label>Icon</Label><BudgetEmojiPicker value={editCatIcon} onChange={setEditCatIcon} /></div>
              <div className="space-y-2 flex-1"><Label>Name</Label><Input value={ecName} onChange={e => setEcName(e.target.value)} placeholder="e.g., Netflix, Rent" required /></div>
            </div>
            <div className="flex gap-3">
              <div className="space-y-2 flex-1"><Label>Amount</Label><Input type="number" step="0.01" min="0.01" value={editCatAmount} onChange={e => setEditCatAmount(e.target.value)} placeholder="0.00" required /></div>
              <div className="space-y-2"><Label>Currency</Label><Select value={editCatCurrency} onValueChange={(v) => setEditCatCurrency(v as Currency)}><SelectTrigger className="w-24"><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select></div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Category</Label>
                <Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setCatOpen(true)}><Plus className="h-3 w-3" /> Add</Button>
              </div>
              <Select value={editCatCategory} onValueChange={setEditCatCategory}><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent>{subscriptionCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-2">
              <Label>Frequency</Label>
              <Select value={editCatFrequency} onValueChange={(v) => setEditCatFrequency(v as BillingCycle)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="space-y-2"><Label>Next Payment Date</Label><Input type="date" value={editCatNextDate} onChange={e => setEditCatNextDate(e.target.value)} /></div>
            {accounts.length > 0 && (
              <div className="space-y-2">
                <Label>Linked Account</Label>
                <Select value={editCatAccountId} onValueChange={setEditCatAccountId}><SelectTrigger><SelectValue placeholder="None (optional)" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select>
              </div>
            )}
            <PersonPicker value={editCatPersonId} onChange={setEditCatPersonId} />
            <Button type="submit" className="w-full" disabled={!ecName || !editCatAmount}>Update Recurring Payment</Button>
          </form>
        </DialogContent>
      </Dialog>
      {/* Confirm Business Expense Payment Dialog */}
      <Dialog open={!!confirmBizId} onOpenChange={(v) => { if (!v) setConfirmBizId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm Business Expense Payment</DialogTitle></DialogHeader>
          {(() => { const biz = bizExpenses.find(b => b.id === confirmBizId); if (!biz) return null; const linkedAcct = biz.account_id ? accounts.find(a => a.id === biz.account_id) : null; return (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Has <strong>{biz.name}</strong> ({CURRENCIES.find(c => c.value === biz.currency)?.symbol}{biz.amount.toFixed(2)}) been paid?</p>
              {linkedAcct && <p className="text-xs text-muted-foreground">Will be deducted from: {linkedAcct.icon} {linkedAcct.name}</p>}
              <div className="space-y-2"><Label>Payment Date</Label><Input type="date" value={confirmBizDate} onChange={e => setConfirmBizDate(e.target.value)} /></div>
              <div className="flex gap-2">
                <Button className="flex-1 gap-2" onClick={() => handleConfirmBizPaid(biz.id)}><CheckCircle2 className="h-4 w-4" /> Yes, Mark as Paid</Button>
                <Button variant="outline" className="flex-1" onClick={() => { setConfirmBizId(null); setConfirmBizDate(new Date().toISOString().slice(0, 10)); }}>Not Yet</Button>
              </div>
            </div>
          ); })()}
        </DialogContent>
      </Dialog>
      <DeleteConfirmDialog
        open={subDeleteConfirm.isOpen}
        onOpenChange={() => subDeleteConfirm.cancelDelete()}
        onConfirm={() => subDeleteConfirm.confirmDelete((id) => {
          if (id.startsWith('subCat:')) deleteSubscriptionCategory(id.replace('subCat:', ''));
          else if (id.startsWith('sub:')) deleteSubscription(id.replace('sub:', ''));
          else if (id.startsWith('biz:')) { supabase.from('budget_business_expenses' as any).delete().eq('id', id.replace('biz:', '')).then(() => fetchBizExpenses()); }
          else if (id.startsWith('cat:')) deleteBudgetCategory(id.replace('cat:', ''));
        })}
        title="Delete Item"
        description="Are you sure you want to delete this? This action cannot be undone."
      />
    </div>
  );
}
