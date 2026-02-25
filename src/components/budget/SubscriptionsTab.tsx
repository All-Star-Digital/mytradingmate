import { useBudget } from '@/context/BudgetContext';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, CalendarClock, Pause, Play, Settings2, Lock, Unlock, CheckCircle2, Search, Landmark, Snowflake, DollarSign } from 'lucide-react';
import { useState, useMemo, useEffect, useCallback } from 'react';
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
  const { subscriptions, addSubscription, updateSubscription, deleteSubscription, accounts, subscriptionCategories, addSubscriptionCategory, updateSubscriptionCategory, deleteSubscriptionCategory, people, addTransaction, updateAccount, budgetCategories, updateBudgetCategory, debts, updateDebt } = useBudget();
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
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [subscriptions, budgetCategories, debts]);

  const recurringCategories = useMemo(() =>
    budgetCategories.filter(c => c.isRecurring),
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
    addTransaction({ type: 'expense', amount: debt.minimumPayment, category: 'Debt Payment', description: `${debt.name} - scheduled payment`, date: confirmDebtDate, accountId: debt.accountId, currency: debt.currency });
    if (debt.accountId) {
      const acct = accounts.find(a => a.id === debt.accountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const debtCur = debt.currency || 'USD';
        const deductAmount = acctCur !== debtCur ? await convertCurrency(debt.minimumPayment, debtCur, acctCur) : debt.minimumPayment;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }
    const newBalance = Math.max(0, debt.balance - debt.minimumPayment);
    const nextDate = getNextDate(debt.nextPaymentDate || new Date().toISOString().slice(0, 10), freq);
    updateDebt({ ...debt, balance: newBalance, nextPaymentDate: nextDate });
    toast({ title: '✅ Debt payment recorded', description: `${sym}${debt.minimumPayment.toFixed(2)} paid on ${debt.name}. Balance: ${sym}${newBalance.toFixed(2)}. Next: ${nextDate}` });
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

  const handleAddCategory = () => { if (!newCatName.trim()) return; addSubscriptionCategory(newCatName.trim()); setNewCatName(''); };
  const handleUpdateCategory = (oldName: string) => { if (!editCatName.trim()) return; updateSubscriptionCategory(oldName, editCatName.trim()); setEditingCat(null); setEditCatName(''); };

  const activeCount = subscriptions.filter(s => s.active).length + recurringCategories.filter(c => !c.paused).length + debts.filter(d => !d.paused).length;
  const pausedCount = subscriptions.filter(s => !s.active).length + recurringCategories.filter(c => c.paused).length + debts.filter(d => d.paused).length;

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
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteSubscriptionCategory(cat)}><Trash2 className="h-3 w-3" /></Button>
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

      {/* Subscriptions List */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2"><CalendarClock className="h-4 w-4 text-primary" /> Subscriptions</h2>
        {[...subscriptions].filter(s => {
          if (!searchQuery.trim()) return true;
          const q = searchQuery.toLowerCase();
          return s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
        }).sort((a, b) => new Date(a.nextBillingDate).getTime() - new Date(b.nextBillingDate).getTime()).map(sub => {
          const monthly = getMonthlyEquivalent(sub.amount, sub.billingCycle);
          const linkedAccount = accounts.find(a => a.id === sub.accountId);
          const daysUntil = getDaysUntil(sub.nextBillingDate);
          return (
            <Card key={sub.id} className={`bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm group transition-opacity ${!sub.active ? 'opacity-60' : ''}`}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-2xl">{sub.icon}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm truncate flex items-center gap-1.5">{sub.name}{sub.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                        {sub.active && daysUntil <= 3 && daysUntil >= 0 && <Badge variant={daysUntil === 0 ? 'destructive' : 'secondary'} className="text-[10px] px-1.5 py-0">{daysUntil === 0 ? 'Due today' : `${daysUntil}d left`}</Badge>}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{sub.category}</span><span>·</span><span className="capitalize">{sub.billingCycle}</span>
                        {linkedAccount && <><span>·</span><span>{linkedAccount.icon} {linkedAccount.name}</span></>}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground"><CalendarClock className="h-3 w-3" /><span>Next: {sub.nextBillingDate}</span></div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono font-semibold text-sm text-loss">{formatAmount(sub.amount, sub.currency)}<span className="text-muted-foreground font-normal">/{sub.billingCycle === 'yearly' ? 'yr' : sub.billingCycle === 'quarterly' ? 'qtr' : sub.billingCycle === 'biweekly' ? '2wk' : sub.billingCycle === 'weekly' ? 'wk' : 'mo'}</span></p>
                      {sub.billingCycle !== 'monthly' && <p className="text-xs text-muted-foreground">{formatAmount(monthly, sub.currency)}/mo</p>}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {sub.active && <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => setConfirmSubId(sub.id)} title="Confirm Paid"><CheckCircle2 className="h-3.5 w-3.5" /></Button>}
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateSubscription({ ...sub, locked: !sub.locked })} title={sub.locked ? 'Unlock' : 'Lock'}>{sub.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}</Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleActive(sub)} title={sub.active ? 'Pause' : 'Resume'}>{sub.active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}</Button>
                      {!sub.locked && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(sub)}><Pencil className="h-3.5 w-3.5" /></Button>}
                      {!sub.locked && <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteSubscription(sub.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {subscriptions.length === 0 && (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground text-sm">No subscriptions yet</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recurring Budget Categories */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2"><Landmark className="h-4 w-4 text-primary" /> Recurring Budget Payments</h2>
        {recurringCategories.filter(c => {
          if (!searchQuery.trim()) return true;
          const q = searchQuery.toLowerCase();
          return c.name.toLowerCase().includes(q);
        }).sort((a, b) => {
          if (!a.nextPaymentDate) return 1;
          if (!b.nextPaymentDate) return -1;
          return new Date(a.nextPaymentDate).getTime() - new Date(b.nextPaymentDate).getTime();
        }).map(cat => {
          const freq = (cat.paymentFrequency || 'monthly') as BillingCycle;
          const monthly = getMonthlyEquivalent(cat.budgeted, freq);
          const linkedAccount = cat.accountId ? accounts.find(a => a.id === cat.accountId) : null;
          const daysUntil = cat.nextPaymentDate ? getDaysUntil(cat.nextPaymentDate) : null;
          const sym = CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol || '$';
          return (
            <Card key={cat.id} className={`bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm group transition-opacity ${cat.paused ? 'opacity-60' : ''}`}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-2xl">{cat.icon}</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm truncate flex items-center gap-1.5">{cat.name}{cat.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                        {cat.paused && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">⏸ Paused</Badge>}
                        {!cat.paused && daysUntil !== null && daysUntil <= 3 && daysUntil >= 0 && <Badge variant={daysUntil === 0 ? 'destructive' : 'secondary'} className="text-[10px] px-1.5 py-0">{daysUntil === 0 ? 'Due today' : `${daysUntil}d left`}</Badge>}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline" className="text-[10px] h-4 px-1">Budget</Badge>
                        <span className="capitalize">{BILLING_CYCLES.find(b => b.value === freq)?.label || 'Monthly'}</span>
                        {linkedAccount && <><span>·</span><span>{linkedAccount.icon} {linkedAccount.name}</span></>}
                      </div>
                      {cat.nextPaymentDate && (
                        <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground"><CalendarClock className="h-3 w-3" /><span>Next: {cat.nextPaymentDate}</span></div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono font-semibold text-sm text-loss">{sym}{cat.budgeted.toFixed(2)}<span className="text-muted-foreground font-normal">/{freq === 'yearly' ? 'yr' : freq === 'quarterly' ? 'qtr' : freq === 'biweekly' ? '2wk' : freq === 'weekly' ? 'wk' : 'mo'}</span></p>
                      {freq !== 'monthly' && <p className="text-xs text-muted-foreground">{sym}{monthly.toFixed(2)}/mo</p>}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      {!cat.paused && <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => setConfirmCatId(cat.id)} title="Confirm Paid"><CheckCircle2 className="h-3.5 w-3.5" /></Button>}
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateBudgetCategory({ ...cat, paused: !cat.paused })} title={cat.paused ? 'Resume' : 'Pause'}>{cat.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateBudgetCategory({ ...cat, locked: !cat.locked })} title={cat.locked ? 'Unlock' : 'Lock'}>{cat.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}</Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {recurringCategories.length === 0 && (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardContent className="py-8 text-center">
              <p className="text-muted-foreground text-sm">No recurring budget payments</p>
              <p className="text-xs text-muted-foreground mt-1">Mark budget categories as recurring to see them here</p>
            </CardContent>
          </Card>
        )}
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
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span className="text-2xl">💳</span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm truncate flex items-center gap-1.5">{debt.name}{debt.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                          {debt.paused && <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Paused</Badge>}
                          {!debt.paused && daysUntil !== null && daysUntil <= 3 && daysUntil >= 0 && <Badge variant={daysUntil === 0 ? 'destructive' : 'secondary'} className="text-[10px] px-1.5 py-0">{daysUntil === 0 ? 'Due today' : `${daysUntil}d left`}</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="outline" className="text-[10px] h-4 px-1">Debt</Badge>
                          <span>{debt.interestRate}% APR</span>
                          <span className="capitalize">· {BILLING_CYCLES.find(b => b.value === freq)?.label || 'Monthly'}</span>
                          {linkedAccount && <><span>·</span><span>{linkedAccount.icon} {linkedAccount.name}</span></>}
                        </div>
                        {debt.nextPaymentDate && (
                          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground"><CalendarClock className="h-3 w-3" /><span>Next: {debt.nextPaymentDate}</span></div>
                        )}
                        <p className="text-[10px] text-muted-foreground mt-0.5">Balance: {sym}{debt.balance.toFixed(2)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className={`font-mono font-semibold text-sm ${debt.paused ? 'text-muted-foreground line-through' : 'text-loss'}`}>{sym}{debt.minimumPayment.toFixed(2)}<span className="text-muted-foreground font-normal">/{freq === 'yearly' ? 'yr' : freq === 'quarterly' ? 'qtr' : freq === 'biweekly' ? '2wk' : freq === 'weekly' ? 'wk' : 'mo'}</span></p>
                        {freq !== 'monthly' && <p className="text-xs text-muted-foreground">{sym}{monthly.toFixed(2)}/mo</p>}
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => setConfirmDebtId(debt.id)} title="Confirm Paid"><CheckCircle2 className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary" onClick={() => { setOneOffDebtId(debt.id); setOneOffDebtAccountId(debt.accountId || ''); }} title="One-Off Payment"><Plus className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { updateDebt({ ...debt, paused: !debt.paused }); toast({ title: debt.paused ? '▶️ Debt resumed' : '⏸️ Debt paused', description: `${debt.name} ${debt.paused ? 'included in' : 'excluded from'} monthly totals` }); }} title={debt.paused ? 'Resume' : 'Pause'}>{debt.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}</Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateDebt({ ...debt, locked: !debt.locked })} title={debt.locked ? 'Unlock' : 'Lock'}>{debt.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}</Button>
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
    </div>
  );
}
