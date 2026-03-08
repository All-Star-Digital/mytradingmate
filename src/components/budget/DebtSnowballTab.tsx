import { useBudget } from '@/context/BudgetContext';
import { useAutoLock } from '@/hooks/useAutoLock';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Plus, Trash2, Pencil, Snowflake, TrendingDown, Calendar, Lock, Unlock, DollarSign, History, CheckCircle2, CreditCard, Trophy, ChevronDown } from 'lucide-react';
import { useState, useMemo, useEffect, useCallback } from 'react';
import DebtCelebration from '@/components/budget/DebtCelebration';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Currency, CURRENCIES, CURRENCY_COLORS, BillingCycle, BILLING_CYCLES, DebtPriority, DEBT_PRIORITIES } from '@/types/budget';
import { useDisplayName } from '@/hooks/useDisplayName';
import PersonPicker from '@/components/budget/PersonPicker';
import { useToast } from '@/hooks/use-toast';
import DebtInlineEdit from '@/components/budget/DebtInlineEdit';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { useWidgetOrder } from '@/hooks/useWidgetOrder';
import { WidgetReorderControls, ReorderToggle } from '@/components/WidgetReorderControls';
import { cn } from '@/lib/utils';

const formatCurrencyAmount = (n: number, cur: Currency = 'USD') => {
  const sym = CURRENCIES.find(c => c.value === cur)?.symbol || '$';
  return `${sym}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const freqSuffix = (f: BillingCycle) => ({ weekly: '/wk', biweekly: '/2wk', monthly: '/mo', quarterly: '/qtr', yearly: '/yr' }[f] || '/mo');

function toMonthlyPayment(amount: number, freq: BillingCycle): number {
  switch (freq) {
    case 'weekly': return amount * 4.33;
    case 'biweekly': return amount * 2.17;
    case 'monthly': return amount;
    case 'quarterly': return amount / 3;
    case 'yearly': return amount / 12;
  }
}

interface SnowballStep { month: number; debtName: string; payment: number; remainingBalance: number; totalRemaining: number; }

function calcSnowball(debts: { name: string; balance: number; minimumPayment: number; interestRate: number }[], extraPayment: number) {
  if (debts.length === 0) return { steps: [] as SnowballStep[], totalMonths: 0, totalInterest: 0 };
  let remaining = debts.map(d => ({ ...d, currentBalance: d.balance })).sort((a, b) => a.currentBalance - b.currentBalance);
  const steps: SnowballStep[] = [];
  let month = 0; let totalInterest = 0; let extra = extraPayment;

  while (remaining.some(d => d.currentBalance > 0) && month < 600) {
    month++; let availableExtra = extra;
    remaining.forEach(d => { if (d.currentBalance > 0) { const interest = (d.interestRate / 100 / 12) * d.currentBalance; d.currentBalance += interest; totalInterest += interest; } });
    remaining.forEach(d => { if (d.currentBalance > 0) { const payment = Math.min(d.minimumPayment, d.currentBalance); d.currentBalance -= payment; } });
    for (const d of remaining) {
      if (d.currentBalance > 0 && availableExtra > 0) {
        const payment = Math.min(availableExtra, d.currentBalance);
        d.currentBalance -= payment; availableExtra -= payment;
        if (d.currentBalance <= 0.01) { d.currentBalance = 0; extra += d.minimumPayment; }
        break;
      }
    }
    const totalRemaining = remaining.reduce((s, d) => s + Math.max(d.currentBalance, 0), 0);
    if (month % 3 === 0 || remaining.some(d => d.currentBalance === 0) || totalRemaining === 0) {
      steps.push({ month, debtName: remaining.find(d => d.currentBalance > 0)?.name || 'All paid!', payment: 0, remainingBalance: 0, totalRemaining: Math.max(totalRemaining, 0) });
    }
    if (totalRemaining <= 0) break;
  }
  return { steps, totalMonths: month, totalInterest };
}

export default function DebtSnowballTab() {
  const { debts, addDebt, updateDebt, deleteDebt, extraPayment, setExtraPayment, people, accounts, addTransaction, updateTransaction, deleteTransaction, updateAccount, transactions } = useBudget();
  const { user } = useAuth();
  const debtAutoLock = useAutoLock((id) => { const debt = debts.find(d => d.id === id); if (debt && !debt.locked) updateDebt({ ...debt, locked: true }); });
  const debtDeleteConfirm = useDeleteConfirm();
  const displayName = useDisplayName();
  const { toast } = useToast();

  const DEBT_SECTIONS = ['stat-cards', 'savings-summary', 'keep-going', 'extra-payment', 'payoff-order', 'payoff-timeline', 'paid-history'];
  const { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder } = useWidgetOrder('debt-snowball-widget-order', DEBT_SECTIONS);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const toggleCollapse = (id: string) => setCollapsedSections(prev => ({ ...prev, [id]: !prev[id] }));
  const [open, setOpen] = useState(false);
  const [debtReviewOpen, setDebtReviewOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [minPayment, setMinPayment] = useState('');
  const [rate, setRate] = useState('');
  const [debtCurrency, setDebtCurrency] = useState<Currency>('USD');
  const [debtPersonId, setDebtPersonId] = useState('');
  const [paymentFrequency, setPaymentFrequency] = useState<BillingCycle>('monthly');
  const [nextPaymentDate, setNextPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState('');
  const [priority, setPriority] = useState<DebtPriority>('medium');

  // Extra repayment dialog state
  const [extraRepayDebtId, setExtraRepayDebtId] = useState<string | null>(null);
  const [extraRepayAmount, setExtraRepayAmount] = useState('');
  const [extraRepayAccountId, setExtraRepayAccountId] = useState('');
  const [extraRepayDate, setExtraRepayDate] = useState(new Date().toISOString().slice(0, 10));
  const [historyDebtId, setHistoryDebtId] = useState<string | null>(null);
  const [expandedDebtId, setExpandedDebtId] = useState<string | null>(null);

  // Confirm Paid state
  const [confirmPaidDebtId, setConfirmPaidDebtId] = useState<string | null>(null);
  const [confirmPaidDate, setConfirmPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirmPaidReviewOpen, setConfirmPaidReviewOpen] = useState(false);
  const [celebrationDebtName, setCelebrationDebtName] = useState<string | null>(null);

  // Snowball redirect state
  const [snowballRedirectOpen, setSnowballRedirectOpen] = useState(false);
  const [snowballFreedAmount, setSnowballFreedAmount] = useState(0);
  const [snowballFreedCurrency, setSnowballFreedCurrency] = useState<Currency>('USD');
  const [snowballPaidDebtName, setSnowballPaidDebtName] = useState('');
  const [snowballTargetDebtId, setSnowballTargetDebtId] = useState<string | null>(null);
  const [paidDebts, setPaidDebts] = useState<{ id: string; name: string; original_balance: number; total_paid: number; currency: string; paid_off_date: string }[]>([]);
  const [showPaidHistory, setShowPaidHistory] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);
  const [manualPaidOpen, setManualPaidOpen] = useState(false);
  const [manualPaidName, setManualPaidName] = useState('');
  const [manualPaidAmount, setManualPaidAmount] = useState('');
  const [manualPaidCurrency, setManualPaidCurrency] = useState<Currency>('USD');
  const [manualPaidDate, setManualPaidDate] = useState(new Date().toISOString().slice(0, 10));
  const [editPaidId, setEditPaidId] = useState<string | null>(null);
  const [editPaidName, setEditPaidName] = useState('');
  const [editPaidAmount, setEditPaidAmount] = useState('');
  const [editPaidCurrency, setEditPaidCurrency] = useState<Currency>('USD');
  const [editPaidDate, setEditPaidDate] = useState('');

  // Keep Going custom allocation state
  const [keepGoingCustomDebtId, setKeepGoingCustomDebtId] = useState<string | null>(null);
  const [keepGoingCustomAmount, setKeepGoingCustomAmount] = useState('');
  const [keepGoingSourceDebtName, setKeepGoingSourceDebtName] = useState('');

  // Inline debt summary editing state
  const [inlineEditDebtId, setInlineEditDebtId] = useState<string | null>(null);
  const [inlineBalance, setInlineBalance] = useState('');
  const [inlineRate, setInlineRate] = useState('');
  const [inlineMinPayment, setInlineMinPayment] = useState('');
  const [inlineFrequency, setInlineFrequency] = useState<BillingCycle>('monthly');
  const [inlineNextDate, setInlineNextDate] = useState('');
  const [inlinePriority, setInlinePriority] = useState<DebtPriority>('medium');
  const [inlineAccountId, setInlineAccountId] = useState('');

  const startInlineEdit = (d: typeof debts[0]) => {
    setInlineEditDebtId(d.id);
    setInlineBalance(String(d.balance));
    setInlineRate(String(d.interestRate));
    setInlineMinPayment(String(d.minimumPayment));
    setInlineFrequency((d.paymentFrequency || 'monthly') as BillingCycle);
    setInlineNextDate(d.nextPaymentDate || '');
    setInlinePriority((d.priority || 'medium') as DebtPriority);
    setInlineAccountId(d.accountId || '');
  };

  const saveInlineEdit = () => {
    if (!inlineEditDebtId) return;
    const debt = debts.find(d => d.id === inlineEditDebtId);
    if (!debt) return;
    const newBalance = parseFloat(inlineBalance);
    const newRate = parseFloat(inlineRate);
    const newMin = parseFloat(inlineMinPayment);
    if (isNaN(newBalance) || isNaN(newRate) || isNaN(newMin)) return;
    updateDebt({
      ...debt,
      balance: newBalance,
      interestRate: newRate,
      minimumPayment: newMin,
      paymentFrequency: inlineFrequency,
      nextPaymentDate: inlineNextDate || undefined,
      priority: inlinePriority,
      accountId: inlineAccountId && inlineAccountId !== 'none' ? inlineAccountId : undefined,
    });
    setInlineEditDebtId(null);
    toast({ title: '✅ Debt updated', description: `${debt.name} details have been updated.` });
  };

  // Edit debt transaction state
  const [editTxId, setEditTxId] = useState<string | null>(null);
  const [editTxAmount, setEditTxAmount] = useState('');
  const [editTxDate, setEditTxDate] = useState('');
  const [editTxDescription, setEditTxDescription] = useState('');
  const [editTxDebtName, setEditTxDebtName] = useState('');

  const startEditTx = (t: { id: string; amount: number; date: string; description: string }, debtName: string) => {
    setEditTxId(t.id);
    setEditTxAmount(String(t.amount));
    setEditTxDate(t.date);
    setEditTxDescription(t.description);
    setEditTxDebtName(debtName);
  };

  const saveEditTx = () => {
    if (!editTxId || !editTxAmount) return;
    const amount = parseFloat(editTxAmount);
    if (isNaN(amount) || amount <= 0) return;
    const tx = transactions.find(t => t.id === editTxId);
    if (!tx) return;
    const oldAmount = tx.amount;
    const diff = amount - oldAmount;

    updateTransaction({ ...tx, amount, date: editTxDate, description: editTxDescription });

    // Adjust debt balance if the amount changed
    if (diff !== 0) {
      const debt = debts.find(d => editTxDebtName && tx.description?.includes(d.name));
      if (debt) {
        const newBalance = Math.max(0, debt.balance - diff);
        updateDebt({ ...debt, balance: newBalance });
        toast({ title: '✅ Transaction updated', description: `Amount changed by ${diff > 0 ? '+' : ''}${formatCurrencyAmount(diff, debt.currency)}. Debt balance adjusted to ${formatCurrencyAmount(newBalance, debt.currency)}.` });
      } else {
        toast({ title: '✅ Transaction updated', description: 'Payment record updated.' });
      }
    } else {
      toast({ title: '✅ Transaction updated', description: 'Payment record updated.' });
    }
    setEditTxId(null);
  };

  const handleDeleteTx = (txId: string, debtName: string) => {
    const tx = transactions.find(t => t.id === txId);
    if (!tx) return;
    const debt = debts.find(d => tx.description?.includes(d.name));
    deleteTransaction(txId);
    if (debt) {
      const newBalance = debt.balance + tx.amount;
      updateDebt({ ...debt, balance: newBalance });
      toast({ title: '🗑️ Payment deleted', description: `${formatCurrencyAmount(tx.amount, debt.currency)} reversed. Debt balance adjusted to ${formatCurrencyAmount(newBalance, debt.currency)}.` });
    } else {
      toast({ title: '🗑️ Payment deleted', description: 'Transaction removed.' });
    }
  };
  const fetchPaidDebts = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase.from('budget_paid_debts').select('*').eq('user_id', user.id).order('paid_off_date', { ascending: false }) as any;
    if (data) setPaidDebts(data);
  }, [user?.id]);

  useEffect(() => { fetchPaidDebts(); }, [fetchPaidDebts]);

  const savePaidDebt = async (debtName: string, originalBalance: number, totalPaid: number, currency: string) => {
    if (!user?.id) return;
    await supabase.from('budget_paid_debts').insert({ user_id: user.id, name: debtName, original_balance: originalBalance, total_paid: totalPaid, currency, paid_off_date: new Date().toISOString().slice(0, 10) } as any);
    fetchPaidDebts();
  };

  const deletePaidDebt = async (id: string) => {
    if (!user?.id) return;
    await supabase.from('budget_paid_debts').delete().eq('id', id) as any;
    setPaidDebts(prev => prev.filter(d => d.id !== id));
  };

  const startEditPaidDebt = (pd: typeof paidDebts[0]) => {
    setEditPaidId(pd.id);
    setEditPaidName(pd.name);
    setEditPaidAmount(String(pd.total_paid));
    setEditPaidCurrency(pd.currency as Currency);
    setEditPaidDate(pd.paid_off_date);
  };

  const saveEditPaidDebt = async () => {
    if (!user?.id || !editPaidId || !editPaidName || !editPaidAmount) return;
    const amount = parseFloat(editPaidAmount);
    if (isNaN(amount) || amount <= 0) return;
    await supabase.from('budget_paid_debts').update({
      name: editPaidName, total_paid: amount, original_balance: amount,
      currency: editPaidCurrency, paid_off_date: editPaidDate,
    } as any).eq('id', editPaidId);
    setPaidDebts(prev => prev.map(d => d.id === editPaidId ? { ...d, name: editPaidName, total_paid: amount, original_balance: amount, currency: editPaidCurrency, paid_off_date: editPaidDate } : d));
    setEditPaidId(null);
    toast({ title: 'Updated', description: 'Paid debt record updated.' });
  };

  const handleManualPaidDebt = async () => {
    if (!user?.id || !manualPaidName || !manualPaidAmount) return;
    const amount = parseFloat(manualPaidAmount);
    if (isNaN(amount) || amount <= 0) return;
    await supabase.from('budget_paid_debts').insert({
      user_id: user.id, name: manualPaidName, original_balance: amount,
      total_paid: amount, currency: manualPaidCurrency, paid_off_date: manualPaidDate,
    } as any);
    fetchPaidDebts();
    setManualPaidOpen(false);
    setManualPaidName('');
    setManualPaidAmount('');
    setManualPaidCurrency('USD');
    setManualPaidDate(new Date().toISOString().slice(0, 10));
    toast({ title: '🏆 Past debt added', description: `${manualPaidName} added to your paid-off history.` });
  };

  const normalizedDebts = useMemo(() => debts.map(d => ({
    ...d,
    minimumPayment: toMonthlyPayment(d.minimumPayment, (d.paymentFrequency || 'monthly') as BillingCycle),
  })), [debts]);
  const snowball = useMemo(() => calcSnowball(normalizedDebts, extraPayment), [normalizedDebts, extraPayment]);
  const snowballNoExtra = useMemo(() => calcSnowball(normalizedDebts, 0), [normalizedDebts]);
  const monthsSaved = snowballNoExtra.totalMonths - snowball.totalMonths;
  const interestSaved = snowballNoExtra.totalInterest - snowball.totalInterest;
  const totalDebt = debts.reduce((s, d) => s + d.balance, 0);
  const totalMinPayments = normalizedDebts.reduce((s, d) => s + d.minimumPayment, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !balance || !minPayment || !rate) return;
    setOpen(false);
    setDebtReviewOpen(true);
  };

  const confirmDebt = () => {
    const data = {
      name, balance: parseFloat(balance), minimumPayment: parseFloat(minPayment), interestRate: parseFloat(rate),
      currency: debtCurrency, personId: debtPersonId && debtPersonId !== 'none' ? debtPersonId : undefined,
      paymentFrequency, nextPaymentDate, accountId: accountId && accountId !== 'none' ? accountId : undefined,
      priority,
    };
    if (editId) updateDebt({ id: editId, ...data });
    else addDebt(data);
    setDebtReviewOpen(false);
    resetForm();
  };
  const resetForm = () => { setName(''); setBalance(''); setMinPayment(''); setRate(''); setEditId(null); setOpen(false); setDebtCurrency('USD'); setDebtPersonId(''); setPaymentFrequency('monthly'); setNextPaymentDate(new Date().toISOString().slice(0, 10)); setAccountId(''); setPriority('medium'); };
  const startEdit = (d: typeof debts[0]) => { setEditId(d.id); setName(d.name); setBalance(String(d.balance)); setMinPayment(String(d.minimumPayment)); setRate(String(d.interestRate)); setDebtCurrency(d.currency || 'USD'); setDebtPersonId(d.personId || ''); setPaymentFrequency((d.paymentFrequency || 'monthly') as BillingCycle); setNextPaymentDate(d.nextPaymentDate || new Date().toISOString().slice(0, 10)); setAccountId(d.accountId || ''); setPriority((d.priority || 'medium') as DebtPriority); setOpen(true); };
  const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
  const sortedDebts = useMemo(() => [...debts].sort((a, b) => {
    const pa = priorityOrder[(a.priority || 'medium')] ?? 1;
    const pb = priorityOrder[(b.priority || 'medium')] ?? 1;
    if (pa !== pb) return pa - pb;
    return a.balance - b.balance;
  }), [debts]);

  const [extraRepayReviewOpen, setExtraRepayReviewOpen] = useState(false);

  const openExtraRepayReview = () => {
    const debt = debts.find(d => d.id === extraRepayDebtId);
    if (!debt || !extraRepayAmount) return;
    const amount = parseFloat(extraRepayAmount);
    if (isNaN(amount) || amount <= 0) return;
    setExtraRepayDebtId(extraRepayDebtId); // keep the debt id
    setExtraRepayReviewOpen(true);
  };

  const handleExtraRepayment = async () => {
    const debt = debts.find(d => d.id === extraRepayDebtId);
    if (!debt || !extraRepayAmount) return;
    const amount = parseFloat(extraRepayAmount);
    if (isNaN(amount) || amount <= 0) return;

    const newBalance = Math.max(0, debt.balance - amount);

    const payAccountId = extraRepayAccountId && extraRepayAccountId !== 'none' ? extraRepayAccountId : debt.accountId;
    addTransaction({
      type: 'expense', amount, category: 'Debt Payment',
      description: `One-off payment - ${debt.name}`, date: extraRepayDate,
      accountId: payAccountId, currency: debt.currency,
    });

    // Note: addTransaction already auto-deducts linked bank account balance

    if (newBalance <= 0) {
      const totalPaid = transactions.filter(t => t.category === 'Debt Payment' && t.description?.includes(debt.name)).reduce((s, t) => s + t.amount, 0) + amount;
      savePaidDebt(debt.name, debt.balance + totalPaid - amount, totalPaid, debt.currency || 'USD');
      const freedAmount = debt.minimumPayment;
      const paidName = debt.name;
      const paidCurrency = (debt.currency || 'USD') as Currency;
      deleteDebt(debt.id);
      setCelebrationDebtName(paidName);
      const remainingDebts = debts.filter(d => d.id !== debt.id);
      if (remainingDebts.length > 0) {
        setTimeout(() => {
          setSnowballFreedAmount(freedAmount);
          setSnowballFreedCurrency(paidCurrency);
          setSnowballPaidDebtName(paidName);
          setSnowballTargetDebtId(null);
          setSnowballRedirectOpen(true);
        }, 3000);
      }
    } else {
      updateDebt({ ...debt, balance: newBalance });
      toast({ title: '✅ One-off payment recorded', description: `${formatCurrencyAmount(amount, debt.currency)} paid towards ${debt.name}. New balance: ${formatCurrencyAmount(newBalance, debt.currency)}` });
    }
    setExtraRepayReviewOpen(false);
    setExtraRepayDebtId(null);
    setExtraRepayAmount('');
    setExtraRepayAccountId('');
    setExtraRepayDate(new Date().toISOString().slice(0, 10));
  };

  const getNextDate = (current: string, freq: BillingCycle): string => {
    const d = new Date(current + 'T00:00:00');
    switch (freq) {
      case 'weekly': d.setDate(d.getDate() + 7); break;
      case 'biweekly': d.setDate(d.getDate() + 14); break;
      case 'monthly': d.setMonth(d.getMonth() + 1); break;
      case 'quarterly': d.setMonth(d.getMonth() + 3); break;
      case 'yearly': d.setFullYear(d.getFullYear() + 1); break;
    }
    return d.toISOString().slice(0, 10);
  };

  const openConfirmPaidReview = (debtId: string) => {
    setConfirmPaidDebtId(debtId);
    setConfirmPaidDate(new Date().toISOString().slice(0, 10));
    setConfirmPaidReviewOpen(true);
  };

  const handleConfirmPaid = () => {
    const debt = debts.find(d => d.id === confirmPaidDebtId);
    if (!debt) return;
    const freq = (debt.paymentFrequency || 'monthly') as BillingCycle;
    const actualPayment = Math.min(debt.minimumPayment, debt.balance);
    const newBalance = Math.max(0, debt.balance - actualPayment);
    const nextDate = getNextDate(debt.nextPaymentDate || new Date().toISOString().slice(0, 10), freq);

    addTransaction({
      type: 'expense', amount: actualPayment, category: 'Debt Payment',
      description: `${debt.name} - scheduled payment`, date: confirmPaidDate,
      accountId: debt.accountId, currency: debt.currency,
    });

    if (newBalance <= 0) {
      const totalPaid = transactions.filter(t => t.category === 'Debt Payment' && t.description?.includes(debt.name)).reduce((s, t) => s + t.amount, 0) + actualPayment;
      savePaidDebt(debt.name, debt.balance + totalPaid - actualPayment, totalPaid, debt.currency || 'USD');
      const freedAmount = debt.minimumPayment;
      const paidName = debt.name;
      const paidCurrency = (debt.currency || 'USD') as Currency;
      deleteDebt(debt.id);
      setCelebrationDebtName(paidName);
      // Trigger snowball redirect if other debts remain
      const remainingDebts = debts.filter(d => d.id !== debt.id);
      if (remainingDebts.length > 0) {
        setTimeout(() => {
          setSnowballFreedAmount(freedAmount);
          setSnowballFreedCurrency(paidCurrency);
          setSnowballPaidDebtName(paidName);
          setSnowballTargetDebtId(null);
          setSnowballRedirectOpen(true);
        }, 3000); // Show after celebration
      }
    } else {
      updateDebt({ ...debt, balance: newBalance, nextPaymentDate: nextDate });
      toast({ title: '✅ Debt payment confirmed', description: `${formatCurrencyAmount(actualPayment, debt.currency)} paid on ${debt.name}. Balance: ${formatCurrencyAmount(newBalance, debt.currency)}. Next: ${nextDate}` });
    }
    setConfirmPaidReviewOpen(false);
    setConfirmPaidDebtId(null);
    setConfirmPaidDate(new Date().toISOString().slice(0, 10));
  };

  const handleSnowballRedirect = () => {
    const targetDebt = debts.find(d => d.id === snowballTargetDebtId);
    if (!targetDebt) return;
    const newMin = targetDebt.minimumPayment + snowballFreedAmount;
    updateDebt({ ...targetDebt, minimumPayment: newMin });
    toast({
      title: '❄️ Snowball Effect Applied!',
      description: `${formatCurrencyAmount(snowballFreedAmount, snowballFreedCurrency)} from ${snowballPaidDebtName} added to ${targetDebt.name}'s minimum payment (now ${formatCurrencyAmount(newMin, targetDebt.currency)}).`,
    });
    setSnowballRedirectOpen(false);
  };

  const renderSection = (sectionId: string, idx: number) => {
    const isFirst = idx === 0;
    const isLast = idx === order.length - 1;
    const reorderHandle = isReordering ? (
      <WidgetReorderControls id={sectionId} isFirst={isFirst} isLast={isLast} onMoveUp={moveUp} onMoveDown={moveDown} />
    ) : null;
    const isCollapsed = collapsedSections[sectionId] ?? false;

    const sectionLabels: Record<string, string> = {
      'stat-cards': 'Summary Stats',
      'savings-summary': 'Snowball Savings',
      'keep-going': 'Keep Going',
      'extra-payment': 'Extra Payment Slider',
      'payoff-order': 'Payoff Order',
      'payoff-timeline': 'Payoff Timeline',
      'paid-history': 'Debts Paid Off',
    };

    const CollapsibleSection = ({ children, id }: { children: React.ReactNode; id: string }) => (
      <Collapsible open={!isCollapsed} onOpenChange={() => toggleCollapse(id)}>
        <div className={cn(isReordering && 'ring-1 ring-primary/20 rounded-lg p-1')}>
          <div className="flex items-center gap-2 mb-2">
            {reorderHandle}
            <CollapsibleTrigger asChild>
              <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", isCollapsed && "-rotate-90")} />
                {sectionLabels[id] || id}
              </button>
            </CollapsibleTrigger>
          </div>
          <CollapsibleContent>{children}</CollapsibleContent>
        </div>
      </Collapsible>
    );

    switch (sectionId) {
      case 'stat-cards':
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-5 pb-4"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Total Debt</p><p className="text-2xl font-bold tracking-tight font-mono text-loss">{formatCurrencyAmount(totalDebt)}</p></CardContent></Card>
              <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-5 pb-4"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Monthly Min</p><p className="text-2xl font-bold tracking-tight font-mono">{formatCurrencyAmount(totalMinPayments)}</p></CardContent></Card>
              <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-5 pb-4"><div className="flex items-center gap-1 mb-1"><Calendar className="h-3 w-3 text-muted-foreground" /><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Debt-Free In</p></div><p className="text-2xl font-bold tracking-tight font-mono text-primary">{snowball.totalMonths > 0 ? `${Math.floor(snowball.totalMonths / 12)}y ${snowball.totalMonths % 12}m` : '—'}</p></CardContent></Card>
              <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-5 pb-4"><div className="flex items-center gap-1 mb-1"><TrendingDown className="h-3 w-3 text-muted-foreground" /><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Interest Paid</p></div><p className="text-2xl font-bold tracking-tight font-mono text-warning">{formatCurrencyAmount(snowball.totalInterest)}</p></CardContent></Card>
            </div>
          </CollapsibleSection>
        );
      case 'savings-summary':
        if (!(extraPayment > 0 && debts.length > 0)) return null;
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            <Card className="bg-primary/5 border border-primary/20 shadow-sm">
              <CardContent className="pt-5 pb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Snowflake className="h-5 w-5 text-primary" />
                  <h3 className="text-sm font-semibold text-foreground">Snowball Savings Summary</h3>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Months Saved</p>
                    <p className="text-xl font-bold font-mono text-primary">{monthsSaved > 0 ? monthsSaved : '0'}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Interest Saved</p>
                    <p className="text-xl font-bold font-mono text-profit">{interestSaved > 0 ? formatCurrencyAmount(interestSaved) : formatCurrencyAmount(0)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-0.5">Extra/Month</p>
                    <p className="text-xl font-bold font-mono text-primary">{formatCurrencyAmount(extraPayment)}</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  {monthsSaved > 0 ? (
                    <>By paying an extra {formatCurrencyAmount(extraPayment)}/mo, you'll be debt-free{' '}
                    <span className="font-semibold text-primary">{monthsSaved} month{monthsSaved !== 1 ? 's' : ''} sooner</span>
                    {interestSaved > 0 && <> and save <span className="font-semibold text-profit">{formatCurrencyAmount(interestSaved)}</span> in interest</>}.</>
                  ) : (
                    <>You're paying an extra {formatCurrencyAmount(extraPayment)}/mo towards your debts. Keep it up!</>
                  )}
                </p>
              </CardContent>
            </Card>
          </CollapsibleSection>
        );
      case 'keep-going': {
        const nearlyPaidDebts = debts.filter(d => d.balance > 0 && d.balance <= d.minimumPayment);
        const otherDebts = debts.filter(d => d.balance > 0 && d.balance > d.minimumPayment);
        if (nearlyPaidDebts.length === 0 || otherDebts.length === 0) return null;
        const validNpd = nearlyPaidDebts.filter(npd => npd.minimumPayment - npd.balance > 0);
        if (validNpd.length === 0) return null;
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            {validNpd.map(npd => {
              const surplus = npd.minimumPayment - npd.balance;
              return (
                <Card key={`keepgoing-${npd.id}`} className="bg-profit/5 border border-profit/20 shadow-sm mb-3">
                  <CardContent className="pt-5 pb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-lg">🚀</span>
                      <h3 className="text-sm font-semibold text-foreground">Keep Going!</h3>
                    </div>
                    <p className="text-xs text-muted-foreground mb-3">
                      <strong>{npd.name}</strong> only has <span className="font-mono font-semibold text-profit">{formatCurrencyAmount(npd.balance, npd.currency)}</span> left.
                      You have <span className="font-mono font-semibold text-primary">{formatCurrencyAmount(surplus, npd.currency)}</span> available next month — allocate this money to reduce debt faster!
                    </p>
                    <div className="space-y-2">
                      {otherDebts.map(od => (
                        <button
                          key={od.id}
                          onClick={() => {
                            const newMin = od.minimumPayment + surplus;
                            updateDebt({ ...od, minimumPayment: newMin });
                            toast({
                              title: '🚀 Extra allocation applied!',
                              description: `${formatCurrencyAmount(surplus, npd.currency)} from ${npd.name} surplus added to ${od.name}'s payment (now ${formatCurrencyAmount(newMin, od.currency)}).`,
                            });
                          }}
                          className="w-full flex items-center justify-between p-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-primary/10 hover:border-primary/30 transition-colors"
                        >
                          <div className="text-left">
                            <p className="font-medium text-sm">{od.name}</p>
                            <p className="text-xs text-muted-foreground">
                              Balance: {formatCurrencyAmount(od.balance, od.currency)} · Min: {formatCurrencyAmount(od.minimumPayment, od.currency)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-primary font-medium">
                              → {formatCurrencyAmount(od.minimumPayment + surplus, od.currency)}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                    {/* Custom allocation button */}
                    {keepGoingCustomDebtId && keepGoingSourceDebtName === npd.name ? (
                      <div className="mt-3 p-3 rounded-lg border border-primary/30 bg-muted/20 space-y-3">
                        <p className="text-xs font-medium text-foreground">Custom allocation from {npd.name}</p>
                        <div className="space-y-1">
                          <Label className="text-xs">Amount to allocate</Label>
                          <Input type="number" step="0.01" min="0" max={surplus} value={keepGoingCustomAmount} onChange={e => setKeepGoingCustomAmount(e.target.value)} placeholder="0.00" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Allocate to</Label>
                          <Select value={keepGoingCustomDebtId} onValueChange={setKeepGoingCustomDebtId}>
                            <SelectTrigger><SelectValue placeholder="Select debt" /></SelectTrigger>
                            <SelectContent>
                              {otherDebts.map(od => (
                                <SelectItem key={od.id} value={od.id}>{od.name} ({formatCurrencyAmount(od.balance, od.currency)})</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" className="flex-1" disabled={!keepGoingCustomAmount || parseFloat(keepGoingCustomAmount) <= 0} onClick={() => {
                            const amount = parseFloat(keepGoingCustomAmount);
                            if (isNaN(amount) || amount <= 0) return;
                            const targetDebt = debts.find(d => d.id === keepGoingCustomDebtId);
                            if (!targetDebt) return;
                            const newMin = targetDebt.minimumPayment + amount;
                            updateDebt({ ...targetDebt, minimumPayment: newMin });
                            toast({
                              title: '🚀 Custom allocation applied!',
                              description: `${formatCurrencyAmount(amount, npd.currency)} from ${npd.name} surplus added to ${targetDebt.name}'s payment (now ${formatCurrencyAmount(newMin, targetDebt.currency)}).`,
                            });
                            setKeepGoingCustomDebtId(null);
                            setKeepGoingCustomAmount('');
                            setKeepGoingSourceDebtName('');
                          }}>Apply</Button>
                          <Button size="sm" variant="ghost" onClick={() => { setKeepGoingCustomDebtId(null); setKeepGoingCustomAmount(''); setKeepGoingSourceDebtName(''); }}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full mt-3 gap-2 border-dashed border-profit/30 text-profit hover:bg-profit/10"
                        onClick={() => {
                          setKeepGoingCustomDebtId(otherDebts[0]?.id || null);
                          setKeepGoingCustomAmount(String(surplus));
                          setKeepGoingSourceDebtName(npd.name);
                        }}
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Custom Allocation
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </CollapsibleSection>
        );
      }
      case 'extra-payment': {
        const totalMonthlyOngoing = totalMinPayments + extraPayment;
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
              <CardContent className="pt-5 pb-4 space-y-4">
                <div className="flex items-center justify-between mb-1">
                  <Label className="text-sm font-medium">Extra Monthly Payment</Label>
                  <span className="font-mono font-semibold text-primary text-lg">{formatCurrencyAmount(extraPayment)}</span>
                </div>
                <Slider value={[extraPayment]} onValueChange={([v]) => setExtraPayment(v)} min={0} max={2000} step={25} className="w-full" />
                <div className="flex justify-between mt-1"><span className="text-xs text-muted-foreground">$0</span><span className="text-xs text-muted-foreground">$2,000</span></div>

                {/* Monthly ongoing summary */}
                <div className="rounded-lg bg-primary/5 border border-primary/20 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-primary" />
                    <span className="text-xs font-semibold text-foreground">Monthly Ongoing Payments</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Min Payments</p>
                      <p className="font-mono font-semibold text-sm text-foreground">{formatCurrencyAmount(totalMinPayments)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Extra Added</p>
                      <p className="font-mono font-semibold text-sm text-primary">+{formatCurrencyAmount(extraPayment)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total /mo</p>
                      <p className="font-mono font-bold text-sm text-profit">{formatCurrencyAmount(totalMonthlyOngoing)}</p>
                    </div>
                  </div>
                  {extraPayment > 0 && (
                    <p className="text-[10px] text-muted-foreground text-center mt-1">
                      Now available: <span className="font-mono font-semibold text-primary">{formatCurrencyAmount(extraPayment)}</span> added to your monthly ongoing debt repayments
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </CollapsibleSection>
        );
      }
      case 'payoff-order':
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">Payoff Order (Priority → Smallest Balance)</h2>
        {sortedDebts.map((d, i) => {
          const linkedAccount = d.accountId ? accounts.find(a => a.id === d.accountId) : null;
          const freqLabel = BILLING_CYCLES.find(b => b.value === (d.paymentFrequency || 'monthly'))?.label || 'Monthly';
          const totalPaidSoFar = transactions.filter(t => t.category === 'Debt Payment' && t.description?.includes(d.name)).reduce((s, t) => s + t.amount, 0);
          const startingBalance = d.balance + totalPaidSoFar;
          return (
            <Card key={d.id} className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm group">
              <CardContent className="pt-4 pb-4">
                <div
                  className="flex items-center justify-between cursor-pointer"
                  onClick={() => { if (inlineEditDebtId === d.id) return; setExpandedDebtId(expandedDebtId === d.id ? null : d.id); }}
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">{i + 1}</div>
                    <div>
                      <p className="font-medium flex items-center gap-1.5 flex-wrap">{d.name}{d.locked && <Lock className="h-3 w-3 text-muted-foreground" />}
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${DEBT_PRIORITIES.find(p => p.value === (d.priority || 'medium'))?.color}`}>{DEBT_PRIORITIES.find(p => p.value === (d.priority || 'medium'))?.label}</Badge>
                        {d.balance <= d.minimumPayment && d.balance > 0 && (
                          <Badge className="text-[10px] px-1.5 py-0 bg-profit/15 text-profit border-profit/30">🎯 Nearly Paid Off</Badge>
                        )}
                        {d.nextPaymentDate && (() => {
                          const today = new Date(); today.setHours(0,0,0,0);
                          const next = new Date(d.nextPaymentDate); next.setHours(0,0,0,0);
                          const diff = Math.ceil((next.getTime() - today.getTime()) / (1000*60*60*24));
                          if (diff < 0) return <Badge variant="destructive" className="text-[10px] px-1.5 py-0 animate-pulse">⚠ Overdue {Math.abs(diff)}d</Badge>;
                          if (diff === 0) return <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Due today</Badge>;
                          if (diff <= 3) return <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{diff}d left</Badge>;
                          return null;
                        })()}
                      </p>
                      <p className="text-xs text-muted-foreground">{d.interestRate}% APR · Started: {formatCurrencyAmount(startingBalance, d.currency || 'USD')} · Next payment: {formatCurrencyAmount(Math.min(d.minimumPayment, d.balance), d.currency || 'USD')}{freqSuffix((d.paymentFrequency || 'monthly') as BillingCycle)}</p>
                    </div>
                  </div>
                    <div className="flex items-center gap-3">
                     <p className={`font-mono font-semibold text-lg ${CURRENCY_COLORS[d.currency || 'USD'] || 'text-loss'}`}>{formatCurrencyAmount(d.balance, d.currency || 'USD')}</p>
                     <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold text-profit border-profit/30 hover:bg-profit/10" onClick={(e) => { e.stopPropagation(); openConfirmPaidReview(d.id); }} title="Confirm scheduled payment"><CheckCircle2 className="h-3.5 w-3.5" /> Confirm Paid</Button>
                     <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs font-semibold text-primary border-primary/30 hover:bg-primary/10" onClick={(e) => { e.stopPropagation(); setExtraRepayDebtId(d.id); setExtraRepayAccountId(d.accountId || ''); }}><DollarSign className="h-3.5 w-3.5" /> One-Off Payment</Button>
                     <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setHistoryDebtId(d.id); }} title="Payment History"><History className="h-4 w-4" /></Button>
                     <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); const newLocked = !d.locked; updateDebt({ ...d, locked: newLocked }); if (!newLocked) debtAutoLock.trackUnlock(d.id); else debtAutoLock.trackLock(d.id); }}>{d.locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}</Button>
                      {!d.locked && <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); startEdit(d); }}><Pencil className="h-4 w-4" /></Button>}
                      {!d.locked && <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); debtDeleteConfirm.requestDelete(d.id); }}><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  </div>
                </div>

                {/* Expanded Quick Review */}
                {expandedDebtId === d.id && (
                  <div className="mt-3 pt-3 border-t border-border/50 animate-fade-in" onClick={(e) => e.stopPropagation()}>
                    {/* Edit / Save toggle */}
                    {!d.locked && (
                      <div className="flex justify-end mb-2">
                        {inlineEditDebtId === d.id ? (
                          <div className="flex gap-2">
                            <Button size="sm" variant="default" className="h-7 text-xs gap-1" onClick={(e) => { e.stopPropagation(); saveInlineEdit(); }}><CheckCircle2 className="h-3 w-3" /> Save</Button>
                            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={(e) => { e.stopPropagation(); setInlineEditDebtId(null); }}>Cancel</Button>
                          </div>
                        ) : (
                          <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={(e) => { e.stopPropagation(); startInlineEdit(d); }}><Pencil className="h-3 w-3" /> Edit Details</Button>
                        )}
                      </div>
                    )}
                    {inlineEditDebtId === d.id ? (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-3">
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Starting Balance</p>
                            <p className="text-sm font-bold font-mono text-foreground">{formatCurrencyAmount(startingBalance, d.currency || 'USD')}</p>
                            <p className="text-[9px] text-muted-foreground mt-0.5">Auto-calculated</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Current Balance</p>
                            <Input type="text" inputMode="decimal" className="h-7 text-sm font-mono" value={inlineBalance} onChange={e => setInlineBalance(e.target.value)} onClick={e => e.stopPropagation()} onFocus={e => e.stopPropagation()} />
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Min Payment</p>
                            <Input type="text" inputMode="decimal" className="h-7 text-sm font-mono" value={inlineMinPayment} onChange={e => setInlineMinPayment(e.target.value)} onClick={e => e.stopPropagation()} onFocus={e => e.stopPropagation()} />
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Interest Rate (%)</p>
                            <Input type="text" inputMode="decimal" className="h-7 text-sm font-mono" value={inlineRate} onChange={e => setInlineRate(e.target.value)} onClick={e => e.stopPropagation()} onFocus={e => e.stopPropagation()} />
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Priority</p>
                            <Select value={inlinePriority} onValueChange={(v) => setInlinePriority(v as DebtPriority)}>
                              <SelectTrigger className="h-7 text-xs" onClick={e => e.stopPropagation()}><SelectValue /></SelectTrigger>
                              <SelectContent>{DEBT_PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}><span className={p.color}>{p.label}</span></SelectItem>)}</SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Frequency</p>
                            <Select value={inlineFrequency} onValueChange={(v) => setInlineFrequency(v as BillingCycle)}>
                              <SelectTrigger className="h-7 text-xs" onClick={e => e.stopPropagation()}><SelectValue /></SelectTrigger>
                              <SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                            </Select>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Next Payment Date</p>
                            <Input type="date" className="h-7 text-xs" value={inlineNextDate} onChange={e => setInlineNextDate(e.target.value)} onClick={e => e.stopPropagation()} />
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Linked Account</p>
                            <Select value={inlineAccountId || 'none'} onValueChange={setInlineAccountId}>
                              <SelectTrigger className="h-7 text-xs" onClick={e => e.stopPropagation()}><SelectValue placeholder="None" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">No account</SelectItem>
                                {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-3">
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Starting Balance</p>
                            <p className="text-sm font-bold font-mono text-foreground">{formatCurrencyAmount(startingBalance, d.currency || 'USD')}</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Current Balance</p>
                            <p className="text-sm font-bold font-mono text-loss">{formatCurrencyAmount(d.balance, d.currency || 'USD')}</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Next Payment</p>
                            <p className="text-sm font-bold font-mono">{formatCurrencyAmount(Math.min(d.minimumPayment, d.balance), d.currency || 'USD')}{freqSuffix((d.paymentFrequency || 'monthly') as BillingCycle)}</p>
                            {d.balance < d.minimumPayment && <p className="text-[9px] text-profit mt-0.5">Capped at remaining balance</p>}
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Interest Rate</p>
                            <p className="text-sm font-bold font-mono">{d.interestRate}%</p>
                          </div>
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Priority</p>
                            <p className={`text-sm font-bold ${DEBT_PRIORITIES.find(p => p.value === (d.priority || 'medium'))?.color}`}>{DEBT_PRIORITIES.find(p => p.value === (d.priority || 'medium'))?.label}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <div className="bg-muted/50 rounded-lg p-3">
                            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Frequency</p>
                            <p className="text-sm font-medium">{freqLabel}</p>
                          </div>
                          {d.nextPaymentDate && (
                            <div className="bg-muted/50 rounded-lg p-3">
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Next Payment</p>
                              <p className="text-sm font-medium flex items-center gap-1"><Calendar className="h-3 w-3" />{d.nextPaymentDate}</p>
                            </div>
                          )}
                          {linkedAccount && (
                            <div className="bg-muted/50 rounded-lg p-3">
                              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Linked Account</p>
                              <p className="text-sm font-medium">{linkedAccount.icon} {linkedAccount.name}</p>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                    {/* Recent payments for this debt */}
                    {(() => {
                      const debtPayments = transactions
                        .filter(t => t.category === 'Debt Payment' && t.description?.includes(d.name))
                        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                        .slice(0, 5);
                      if (debtPayments.length === 0) return null;
                      return (
                         <div className="mt-3">
                           <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">Recent Payments</p>
                           <div className="space-y-1">
                             {debtPayments.map(t => (
                               <div key={t.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-md bg-muted/30 group/tx">
                                 <span className="text-muted-foreground">{t.date} · {t.description}</span>
                                 <div className="flex items-center gap-1.5">
                                   <span className="font-mono font-semibold text-profit">-{formatCurrencyAmount(t.amount, d.currency || 'USD')}</span>
                                   <Button variant="ghost" size="icon" className="h-5 w-5 opacity-0 group-hover/tx:opacity-100" onClick={(e) => { e.stopPropagation(); startEditTx(t, d.name); }}><Pencil className="h-3 w-3" /></Button>
                                   <Button variant="ghost" size="icon" className="h-5 w-5 opacity-0 group-hover/tx:opacity-100 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); handleDeleteTx(t.id, d.name); }}><Trash2 className="h-3 w-3" /></Button>
                                 </div>
                               </div>
                             ))}
                           </div>
                         </div>
                      );
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
            </div>
          </CollapsibleSection>
        );
      case 'payoff-timeline':
        if (snowball.steps.length === 0) return null;
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
              <CardContent className="pt-5 pb-4">
                <button onClick={() => setShowTimeline(!showTimeline)} className="w-full flex items-center justify-between">
                  <CardTitle className="text-base">Payoff Timeline</CardTitle>
                  <span className="text-xs text-muted-foreground">{showTimeline ? 'Hide' : 'Show'}</span>
                </button>
                {showTimeline && (
                  <div className="relative mt-4">
                    <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />
                    <div className="space-y-4">
                      {snowball.steps.map((step, i) => (
                        <div key={i} className="flex items-center gap-4 relative">
                          <div className={`z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${step.totalRemaining === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{step.month}</div>
                          <div className="flex-1 flex items-center justify-between">
                            <div><p className="text-sm font-medium">Month {step.month}</p><p className="text-xs text-muted-foreground">{step.totalRemaining === 0 ? '🎉 Debt free!' : `Focusing on: ${step.debtName}`}</p></div>
                            <span className="font-mono text-sm font-medium">{formatCurrencyAmount(step.totalRemaining)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </CollapsibleSection>
        );
      case 'paid-history': {
        const totalPaidOffFull = paidDebts.reduce((s, d) => s + Number(d.total_paid), 0);
        const totalActiveDebtPayments = transactions
          .filter(t => t.category === 'Debt Payment')
          .reduce((s, t) => s + t.amount, 0);
        const totalDebtPaidOverall = totalPaidOffFull + totalActiveDebtPayments;
        return (
          <CollapsibleSection key={sectionId} id={sectionId}>
            <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
              <CardContent className="pt-5 pb-4">
                <button onClick={() => setShowPaidHistory(!showPaidHistory)} className="w-full flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-warning" />
                    <h2 className="text-lg font-semibold">Debts Paid Off</h2>
                    {paidDebts.length > 0 && <Badge variant="secondary" className="text-xs">{paidDebts.length}</Badge>}
                  </div>
                  <span className="text-xs text-muted-foreground">{showPaidHistory ? 'Hide' : 'Show'}</span>
                </button>
                {(paidDebts.length > 0 || totalActiveDebtPayments > 0) && (
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-lg bg-profit/5 border border-profit/20">
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide mb-0.5">Debts Paid Off In Full</p>
                      <p className="text-xl font-bold font-mono text-profit">${totalPaidOffFull.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{paidDebts.length} debt{paidDebts.length !== 1 ? 's' : ''} cleared</p>
                    </div>
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide mb-0.5">Total Debt Paid Overall</p>
                      <p className="text-xl font-bold font-mono text-primary">${totalDebtPaidOverall.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Including active debt payments</p>
                    </div>
                  </div>
                )}
                {showPaidHistory && (
                  <div className="mt-4 space-y-3">
                    {paidDebts.length === 0 && (
                      <p className="text-sm text-muted-foreground text-center py-4">No debts paid off yet. Keep going! 💪</p>
                    )}
                    {paidDebts.map(pd => {
                      const sym = CURRENCIES.find(c => c.value === pd.currency)?.symbol || '$';
                      if (editPaidId === pd.id) {
                        return (
                          <div key={pd.id} className="p-3 rounded-lg border border-primary/30 bg-muted/20 space-y-3">
                            <Input value={editPaidName} onChange={e => setEditPaidName(e.target.value)} placeholder="Debt name" />
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <Label className="text-xs">Total Paid</Label>
                                <Input type="number" step="0.01" min="0" value={editPaidAmount} onChange={e => setEditPaidAmount(e.target.value)} />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-xs">Currency</Label>
                                <Select value={editPaidCurrency} onValueChange={(v) => setEditPaidCurrency(v as Currency)}>
                                  <SelectTrigger><SelectValue /></SelectTrigger>
                                  <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                                </Select>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Date Paid Off</Label>
                              <Input type="date" value={editPaidDate} onChange={e => setEditPaidDate(e.target.value)} />
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" className="flex-1" onClick={saveEditPaidDebt} disabled={!editPaidName || !editPaidAmount}>Save</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditPaidId(null)}>Cancel</Button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div key={pd.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/30 group/paid">
                          <div className="flex items-center gap-3">
                            <span className="text-xl">🏆</span>
                            <div>
                              <p className="font-medium text-sm">{pd.name}</p>
                              <p className="text-xs text-muted-foreground">Paid off {new Date(pd.paid_off_date + 'T00:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <p className="font-mono text-sm font-bold text-profit">{sym}{Number(pd.total_paid).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                              <p className="text-xs text-muted-foreground">total paid</p>
                            </div>
                            <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover/paid:opacity-100 hover:opacity-100 text-muted-foreground hover:text-primary" onClick={() => startEditPaidDebt(pd)}>
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover/paid:opacity-100 hover:opacity-100 text-muted-foreground hover:text-destructive" onClick={() => deletePaidDebt(pd.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    {!manualPaidOpen ? (
                      <Button variant="outline" size="sm" className="w-full gap-2 border-dashed" onClick={() => setManualPaidOpen(true)}>
                        <Plus className="h-3.5 w-3.5" /> Add Past Paid-Off Debt
                      </Button>
                    ) : (
                      <div className="p-4 rounded-lg border border-border/50 bg-muted/20 space-y-3">
                        <p className="text-sm font-medium">Add a previously paid-off debt</p>
                        <div className="space-y-2">
                          <Input placeholder="Debt name" value={manualPaidName} onChange={e => setManualPaidName(e.target.value)} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">Total Amount Paid</Label>
                            <Input type="number" step="0.01" min="0" placeholder="0.00" value={manualPaidAmount} onChange={e => setManualPaidAmount(e.target.value)} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Currency</Label>
                            <Select value={manualPaidCurrency} onValueChange={(v) => setManualPaidCurrency(v as Currency)}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Date Paid Off</Label>
                          <Input type="date" value={manualPaidDate} onChange={e => setManualPaidDate(e.target.value)} />
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" className="flex-1" onClick={handleManualPaidDebt} disabled={!manualPaidName || !manualPaidAmount}>Add to History</Button>
                          <Button size="sm" variant="ghost" onClick={() => { setManualPaidOpen(false); setManualPaidName(''); setManualPaidAmount(''); }}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </CollapsibleSection>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2"><Snowflake className="h-8 w-8 text-primary" /> {displayName ? `${displayName}'s Debt Snowball` : "Debt Snowball"}</h1>
          <p className="text-muted-foreground">Pay off debt fast, smallest balance first</p>
        </div>
        <div className="flex items-center gap-2">
          <ReorderToggle isReordering={isReordering} onToggle={() => setIsReordering(!isReordering)} onReset={resetOrder} />
          <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); setOpen(v); }}>
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> Add Debt</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Edit' : 'Add'} Debt</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2"><Label>Debt Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Credit Card" required /></div>
                <div className="space-y-2"><Label>Current Balance</Label><Input type="number" step="0.01" min="0" value={balance} onChange={e => setBalance(e.target.value)} placeholder="0.00" required /></div>
                <div className="space-y-2"><Label>Minimum {BILLING_CYCLES.find(b => b.value === paymentFrequency)?.label || 'Monthly'} Payment</Label><Input type="number" step="0.01" min="0" value={minPayment} onChange={e => setMinPayment(e.target.value)} placeholder="0.00" required /></div>
                <div className="space-y-2"><Label>Interest Rate (%)</Label><Input type="number" step="0.01" min="0" value={rate} onChange={e => setRate(e.target.value)} placeholder="0.00" required /></div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Currency</Label>
                    <Select value={debtCurrency} onValueChange={(v) => setDebtCurrency(v as Currency)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Payment Frequency</Label>
                    <Select value={paymentFrequency} onValueChange={(v) => setPaymentFrequency(v as BillingCycle)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent></Select>
                  </div>
                </div>
                <div className="space-y-2"><Label>Next Payment Date</Label><Input type="date" value={nextPaymentDate} onChange={e => setNextPaymentDate(e.target.value)} /></div>
                {accounts.length > 0 && (
                  <div className="space-y-2">
                    <Label>Linked Bank Account (optional)</Label>
                    <Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger><SelectContent><SelectItem value="none">No account</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Priority</Label>
                  <Select value={priority} onValueChange={(v) => setPriority(v as DebtPriority)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{DEBT_PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}><span className={p.color}>{p.label}</span></SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <PersonPicker value={debtPersonId} onChange={setDebtPersonId} />
                <Button type="submit" className="w-full">Review Debt</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {order.map((sectionId, idx) => renderSection(sectionId, idx))}

      {/* Debt Review Dialog */}
      <Dialog open={debtReviewOpen} onOpenChange={(v) => { if (!v) { setDebtReviewOpen(false); setOpen(true); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? 'Review Debt Changes' : 'Review Debt'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-muted/50 space-y-2">
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Name</span><span className="font-medium">{name}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Balance</span><span className="font-mono font-semibold text-loss">{CURRENCIES.find(c => c.value === debtCurrency)?.symbol}{balance}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Min Payment</span><span className="font-mono">{CURRENCIES.find(c => c.value === debtCurrency)?.symbol}{minPayment}</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Interest Rate</span><span>{rate}%</span></div>
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Frequency</span><span>{BILLING_CYCLES.find(b => b.value === paymentFrequency)?.label}</span></div>
              {nextPaymentDate && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Next Payment</span><span>{nextPaymentDate}</span></div>}
              {accountId && accountId !== 'none' && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Account</span><span>{accounts.find(a => a.id === accountId)?.icon} {accounts.find(a => a.id === accountId)?.name}</span></div>}
              <div className="flex justify-between text-sm"><span className="text-muted-foreground">Priority</span><span className={DEBT_PRIORITIES.find(p => p.value === priority)?.color}>{DEBT_PRIORITIES.find(p => p.value === priority)?.label}</span></div>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 gap-2" onClick={confirmDebt}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
              <Button variant="outline" className="flex-1 gap-2" onClick={() => { setDebtReviewOpen(false); setOpen(true); }}><Pencil className="h-4 w-4" /> Edit</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Extra Repayment Dialog */}
      <Dialog open={!!extraRepayDebtId} onOpenChange={(v) => { if (!v) { setExtraRepayDebtId(null); setExtraRepayAmount(''); setExtraRepayAccountId(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>One-Off Payment</DialogTitle></DialogHeader>
          {(() => {
            const debt = debts.find(d => d.id === extraRepayDebtId);
            if (!debt) return null;
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Make a one-off extra payment towards <strong>{debt.name}</strong></p>
                <p className="text-xs text-muted-foreground">Current balance: <span className="font-mono font-semibold text-loss">{formatCurrencyAmount(debt.balance, debt.currency || 'USD')}</span></p>
                <div className="space-y-2"><Label>Payment Amount</Label><Input type="number" step="0.01" min="0" value={extraRepayAmount} onChange={e => setExtraRepayAmount(e.target.value)} placeholder="0.00" /></div>
                <div className="space-y-2"><Label>Payment Date</Label><Input type="date" value={extraRepayDate} onChange={e => setExtraRepayDate(e.target.value)} /></div>
                {accounts.length > 0 && (
                  <div className="space-y-2">
                    <Label>Pay From Account</Label>
                    <Select value={extraRepayAccountId} onValueChange={setExtraRepayAccountId}>
                      <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No account</SelectItem>
                        {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name} ({formatCurrencyAmount(a.balance, a.currency || 'USD')})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Button className="w-full gap-2" onClick={openExtraRepayReview} disabled={!extraRepayAmount || parseFloat(extraRepayAmount) <= 0}>
                  <DollarSign className="h-4 w-4" /> Review Payment
                </Button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* One-Off Payment Review Dialog */}
      <Dialog open={extraRepayReviewOpen} onOpenChange={(v) => { if (!v) { setExtraRepayReviewOpen(false); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Review One-Off Payment</DialogTitle></DialogHeader>
          {(() => {
            const debt = debts.find(d => d.id === extraRepayDebtId);
            if (!debt) return null;
            const amount = parseFloat(extraRepayAmount) || 0;
            const newBalance = Math.max(0, debt.balance - amount);
            const payAcct = accounts.find(a => a.id === (extraRepayAccountId && extraRepayAccountId !== 'none' ? extraRepayAccountId : debt.accountId));
            return (
              <div className="space-y-3">
                <div className="rounded-lg border p-3 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Debt</span><span className="font-semibold">{debt.name}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Payment Amount</span><span className="font-mono font-semibold text-primary">{formatCurrencyAmount(amount, debt.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Current Balance</span><span className="font-mono text-loss">{formatCurrencyAmount(debt.balance, debt.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">New Balance</span><span className="font-mono font-semibold text-profit">{formatCurrencyAmount(newBalance, debt.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{extraRepayDate}</span></div>
                  {payAcct && <div className="flex justify-between"><span className="text-muted-foreground">From Account</span><span>{payAcct.icon} {payAcct.name}</span></div>}
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={handleExtraRepayment}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
                  <Button variant="outline" className="flex-1 gap-2" onClick={() => setExtraRepayReviewOpen(false)}><Pencil className="h-4 w-4" /> Edit</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Confirm Paid Review Dialog */}
      <Dialog open={confirmPaidReviewOpen} onOpenChange={(v) => { if (!v) { setConfirmPaidReviewOpen(false); setConfirmPaidDebtId(null); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Review Scheduled Payment</DialogTitle></DialogHeader>
          {(() => {
            const debt = debts.find(d => d.id === confirmPaidDebtId);
            if (!debt) return null;
            const freq = (debt.paymentFrequency || 'monthly') as BillingCycle;
            const actualPayment = Math.min(debt.minimumPayment, debt.balance);
            const newBalance = Math.max(0, debt.balance - actualPayment);
            const nextDate = getNextDate(debt.nextPaymentDate || new Date().toISOString().slice(0, 10), freq);
            const linkedAcct = accounts.find(a => a.id === debt.accountId);
            return (
              <div className="space-y-3">
                <div className="rounded-lg border p-3 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Debt</span><span className="font-semibold">{debt.name}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Payment Amount</span><span className="font-mono font-semibold text-primary">{formatCurrencyAmount(actualPayment, debt.currency)}</span></div>
                  {debt.balance < debt.minimumPayment && (
                    <p className="text-xs text-profit">✓ Final payment — capped at remaining balance</p>
                  )}
                  <div className="flex justify-between"><span className="text-muted-foreground">Current Balance</span><span className="font-mono text-loss">{formatCurrencyAmount(debt.balance, debt.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">New Balance</span><span className="font-mono font-semibold text-profit">{formatCurrencyAmount(newBalance, debt.currency)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Payment Date</span><span>{confirmPaidDate}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Next Due Date</span><span className="font-semibold">{nextDate}</span></div>
                  {linkedAcct && (
                    <div className="flex justify-between"><span className="text-muted-foreground">Deduct From</span><span>{linkedAcct.icon} {linkedAcct.name} ({formatCurrencyAmount(linkedAcct.balance, linkedAcct.currency)})</span></div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">This will log an expense, reduce the debt balance, {linkedAcct ? 'deduct from your account, ' : ''}and advance the next payment date.</p>
                <div className="space-y-2">
                  <Label className="text-xs">Payment Date</Label>
                  <Input type="date" value={confirmPaidDate} onChange={e => setConfirmPaidDate(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={handleConfirmPaid}><CheckCircle2 className="h-4 w-4" /> Confirm Payment</Button>
                  <Button variant="outline" className="flex-1" onClick={() => { setConfirmPaidReviewOpen(false); setConfirmPaidDebtId(null); }}>Cancel</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Payment History Dialog */}
      <Dialog open={!!historyDebtId} onOpenChange={(v) => { if (!v) setHistoryDebtId(null); }}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><History className="h-4 w-4" /> Payment History</DialogTitle></DialogHeader>
          {(() => {
            const debt = debts.find(d => d.id === historyDebtId);
            if (!debt) return null;
            const sym = CURRENCIES.find(c => c.value === (debt.currency || 'USD'))?.symbol || '$';
            const history = transactions
              .filter(t => t.type === 'expense' && t.category === 'Debt Payment' && t.description?.includes(debt.name))
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-border/50">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-xs">💳</div>
                  <div>
                    <p className="text-sm font-semibold">{debt.name}</p>
                    <p className="text-xs text-muted-foreground">Current balance: {formatCurrencyAmount(debt.balance, debt.currency || 'USD')}</p>
                  </div>
                </div>
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No one-off payments recorded yet</p>
                ) : (
                  <div className="space-y-2">
                    {history.map(t => (
                      <div key={t.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50 group/htx">
                        <div>
                          <p className="text-sm font-medium">{new Date(t.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                          <p className="text-[10px] text-muted-foreground">{t.description}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-loss font-semibold">-{sym}{t.amount.toFixed(2)}</span>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover/htx:opacity-100" onClick={() => startEditTx(t, debt.name)}><Pencil className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover/htx:opacity-100 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteTx(t.id, debt.name)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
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
      <DeleteConfirmDialog open={debtDeleteConfirm.isOpen} onOpenChange={() => debtDeleteConfirm.cancelDelete()} onConfirm={() => debtDeleteConfirm.confirmDelete(deleteDebt)} title="Delete Debt" description="Are you sure you want to delete this debt? This action cannot be undone." />
      <DebtCelebration open={!!celebrationDebtName} onClose={() => setCelebrationDebtName(null)} debtName={celebrationDebtName || ''} />

      {/* Snowball Redirect Dialog */}
      <Dialog open={snowballRedirectOpen} onOpenChange={setSnowballRedirectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Snowflake className="h-5 w-5 text-primary" /> Snowball Effect!
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              🎉 <strong>{snowballPaidDebtName}</strong> is paid off! You now have{' '}
              <strong className="text-primary">{formatCurrencyAmount(snowballFreedAmount, snowballFreedCurrency)}</strong>{' '}
              freed up. Where would you like to redirect this payment?
            </p>
            <div className="space-y-2">
              <Label>Add to which debt?</Label>
              {debts.map(d => (
                <button
                  key={d.id}
                  onClick={() => setSnowballTargetDebtId(d.id)}
                  className={`w-full flex items-center justify-between p-3 rounded-lg border transition-colors ${
                    snowballTargetDebtId === d.id
                      ? 'border-primary bg-primary/10'
                      : 'border-border/50 bg-muted/20 hover:bg-muted/40'
                  }`}
                >
                  <div className="text-left">
                    <p className="font-medium text-sm">{d.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Balance: {formatCurrencyAmount(d.balance, d.currency)} · Min: {formatCurrencyAmount(d.minimumPayment, d.currency)}
                    </p>
                  </div>
                  {snowballTargetDebtId === d.id && (
                    <div className="text-right">
                      <p className="text-xs text-primary font-medium">
                        New min: {formatCurrencyAmount(d.minimumPayment + snowballFreedAmount, d.currency)}
                      </p>
                    </div>
                  )}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                className="flex-1 gap-2"
                onClick={handleSnowballRedirect}
                disabled={!snowballTargetDebtId}
              >
                <Snowflake className="h-4 w-4" /> Apply Snowball
              </Button>
              <Button variant="ghost" onClick={() => setSnowballRedirectOpen(false)}>
                Skip
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      {/* Edit Debt Transaction Dialog */}
      <Dialog open={!!editTxId} onOpenChange={(v) => { if (!v) setEditTxId(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Pencil className="h-4 w-4" /> Edit Debt Payment</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input type="number" step="0.01" min="0" value={editTxAmount} onChange={e => setEditTxAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={editTxDate} onChange={e => setEditTxDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={editTxDescription} onChange={e => setEditTxDescription(e.target.value)} />
            </div>
            <p className="text-xs text-muted-foreground">⚠️ Changing the amount will automatically adjust the associated debt balance.</p>
            <div className="flex gap-2">
              <Button className="flex-1 gap-2" onClick={saveEditTx} disabled={!editTxAmount || parseFloat(editTxAmount) <= 0}><CheckCircle2 className="h-4 w-4" /> Save</Button>
              <Button variant="outline" className="flex-1" onClick={() => setEditTxId(null)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
