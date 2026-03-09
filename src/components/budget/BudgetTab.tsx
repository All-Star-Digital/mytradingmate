import { useBudget } from '@/context/BudgetContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Plus, Pencil, Trash2, Landmark, ArrowRight, ArrowLeftRight, Settings2, DollarSign, CalendarIcon, Lock, Unlock, CheckCircle2, Pause, Play, History, ChevronDown, ChevronRight, Maximize2, GripVertical } from 'lucide-react';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import { useState, useMemo, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';
import { format, differenceInDays, addDays, addWeeks, addMonths } from 'date-fns';
import { BankAccount, INCOME_FREQUENCIES, IncomeFrequency, Currency, CURRENCIES, CURRENCY_COLORS, BillingCycle, BILLING_CYCLES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/types/budget';
import { convertCurrency } from '@/lib/currencyConversion';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import TransactionList from '@/components/budget/TransactionList';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';
import { cn } from '@/lib/utils';
import { useDisplayName } from '@/hooks/useDisplayName';
import PersonPicker from '@/components/budget/PersonPicker';

const formatCurrency = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

export default function BudgetTab({ autoAddTransaction = false, onNavigateToAccount }: { autoAddTransaction?: boolean; onNavigateToAccount?: (accountId: string) => void }) {
  const { budgetCategories, transactions, addBudgetCategory, updateBudgetCategory, deleteBudgetCategory, accounts, addAccount, updateAccount, deleteAccount, transferFunds, accountTypes, addAccountType, updateAccountType, deleteAccountType, addTransaction, incomeCategories, addIncomeCategory, recurringIncomes, addRecurringIncome, updateRecurringIncome, deleteRecurringIncome, people, subscriptionCategories } = useBudget();
  const displayName = useDisplayName();
  const { toast } = useToast();
  const [open, setOpen] = useState(autoAddTransaction);
  const [dialogMode, setDialogMode] = useState<'transaction' | 'recurring' | 'category'>('transaction');
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [budgeted, setBudgeted] = useState('');
  const [icon, setIcon] = useState('📦');
  const [catCurrency, setCatCurrency] = useState<Currency>('USD');
  const [catAccountId, setCatAccountId] = useState('');
  const [catDueDate, setCatDueDate] = useState('');
  const [catRecurring, setCatRecurring] = useState(false);
  const [catFrequency, setCatFrequency] = useState<BillingCycle>('monthly');
  const [catNextPayDate, setCatNextPayDate] = useState('');
  const [catPersonId, setCatPersonId] = useState('');
  // One-off transaction state
  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txDescription, setTxDescription] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txAccountId, setTxAccountId] = useState('');
  const [txCurrency, setTxCurrency] = useState<Currency>('USD');
  const [txPersonId, setTxPersonId] = useState('');
  const [txConfirmOpen, setTxConfirmOpen] = useState(false);
  const [txNewCat, setTxNewCat] = useState('');
  const [showTxNewCat, setShowTxNewCat] = useState(false);
  // Recurring payment state
  const [rpName, setRpName] = useState('');
  const [rpAmount, setRpAmount] = useState('');
  const [rpIcon, setRpIcon] = useState('🔄');
  const [rpCurrency, setRpCurrency] = useState<Currency>('USD');
  const [rpFrequency, setRpFrequency] = useState<BillingCycle>('monthly');
  const [rpNextDate, setRpNextDate] = useState('');
  const [rpAccountId, setRpAccountId] = useState('');
  const [rpPersonId, setRpPersonId] = useState('');
  const [rpCategory, setRpCategory] = useState('');
  const [rpReviewOpen, setRpReviewOpen] = useState(false);
  const [editBalanceId, setEditBalanceId] = useState<string | null>(null);
  // One-off payment state for budget categories
  const [oneOffCatId, setOneOffCatId] = useState<string | null>(null);
  const [oneOffAmount, setOneOffAmount] = useState('');
  const [oneOffAccountId, setOneOffAccountId] = useState('');
  const [oneOffDate, setOneOffDate] = useState(new Date().toISOString().slice(0, 10));
  const [oneOffDesc, setOneOffDesc] = useState('');
  const [oneOffHistoryCatId, setOneOffHistoryCatId] = useState<string | null>(null);
  const [showTransactions, setShowTransactions] = useState(false);
  const [editBalanceVal, setEditBalanceVal] = useState('');

  const [incomeOpen, setIncomeOpen] = useState(false);
  const [incomeEditId, setIncomeEditId] = useState<string | null>(null);
  const [incomeAmount, setIncomeAmount] = useState('');
  const [incomeCategory, setIncomeCategory] = useState('Salary');
  const [incomeDesc, setIncomeDesc] = useState('');
  const [incomeAccountId, setIncomeAccountId] = useState('');
  const [incomeFrequency, setIncomeFrequency] = useState<IncomeFrequency>('monthly');
  const [incomeNextDate, setIncomeNextDate] = useState<Date | undefined>(undefined);
  const [incomeRecurring, setIncomeRecurring] = useState(false);
  const [incomeIcon, setIncomeIcon] = useState('💵');
  const [newIncomeCat, setNewIncomeCat] = useState('');
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [incomeCurrency, setIncomeCurrency] = useState<Currency>('USD');
  const [incomeOneOff, setIncomeOneOff] = useState(false);
  const [incomeConfirmId, setIncomeConfirmId] = useState<string | null>(null);
  const [incomeConfirmDate, setIncomeConfirmDate] = useState(new Date().toISOString().slice(0, 10));
  const [incomeHistoryId, setIncomeHistoryId] = useState<string | null>(null);
  const [incomeReviewOpen, setIncomeReviewOpen] = useState(false);
  const budgetDeleteConfirm = useDeleteConfirm();

  // Drag-and-drop account reorder state
  const ACCOUNT_ORDER_KEY = 'budget-setup-accounts-order';
  const [accountOrder, setAccountOrder] = useState<string[]>([]);
  const [draggedAcctId, setDraggedAcctId] = useState<string | null>(null);
  const [dragOverAcctId, setDragOverAcctId] = useState<string | null>(null);

  useEffect(() => {
    if (accounts.length === 0) return;
    const saved = localStorage.getItem(ACCOUNT_ORDER_KEY);
    let savedOrder: string[] = [];
    if (saved) { try { savedOrder = JSON.parse(saved); } catch { /* ignore */ } }
    const accountIds = accounts.map(a => a.id);
    const ordered = savedOrder.filter(id => accountIds.includes(id));
    const newIds = accountIds.filter(id => !ordered.includes(id));
    setAccountOrder([...ordered, ...newIds]);
  }, [accounts]);

  const sortedAccounts = useMemo(() => [...accounts].sort((a, b) => {
    const aIdx = accountOrder.indexOf(a.id);
    const bIdx = accountOrder.indexOf(b.id);
    if (aIdx === -1 && bIdx === -1) return 0;
    if (aIdx === -1) return 1;
    if (bIdx === -1) return -1;
    return aIdx - bIdx;
  }), [accounts, accountOrder]);

  const handleAcctDragStart = (e: React.DragEvent, id: string) => { setDraggedAcctId(id); e.dataTransfer.effectAllowed = 'move'; };
  const handleAcctDragOver = (e: React.DragEvent, id: string) => { e.preventDefault(); if (draggedAcctId !== id) setDragOverAcctId(id); };
  const handleAcctDragEnd = () => {
    if (draggedAcctId && dragOverAcctId && draggedAcctId !== dragOverAcctId) {
      const newOrder = [...accountOrder];
      const fromIdx = newOrder.indexOf(draggedAcctId);
      const toIdx = newOrder.indexOf(dragOverAcctId);
      if (fromIdx !== -1 && toIdx !== -1) {
        newOrder.splice(fromIdx, 1);
        newOrder.splice(toIdx, 0, draggedAcctId);
        setAccountOrder(newOrder);
        localStorage.setItem(ACCOUNT_ORDER_KEY, JSON.stringify(newOrder));
      }
    }
    setDraggedAcctId(null);
    setDragOverAcctId(null);
  };

  const [acctOpen, setAcctOpen] = useState(false);
  const [acctEditId, setAcctEditId] = useState<string | null>(null);
  const [acctName, setAcctName] = useState('');
  const [acctType, setAcctType] = useState<string>('checking');
  const [acctBalance, setAcctBalance] = useState('');
  const [acctIcon, setAcctIcon] = useState('🏦');
  const [acctCurrency, setAcctCurrency] = useState<Currency>('USD');
  const [selectedAccount, setSelectedAccount] = useState<BankAccount | null>(null);

  const [transferOpen, setTransferOpen] = useState(false);
  const [transferFrom, setTransferFrom] = useState('');
  const [transferTo, setTransferTo] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDesc, setTransferDesc] = useState('');
  const [transferCategory, setTransferCategory] = useState('Transfer');
  const [convertedAmount, setConvertedAmount] = useState<number | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));

  const [typeOpen, setTypeOpen] = useState(false);
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeIcon, setNewTypeIcon] = useState('🏧');
  const [editingType, setEditingType] = useState<string | null>(null);
  const [editTypeLabel, setEditTypeLabel] = useState('');
  const [editTypeIcon, setEditTypeIcon] = useState('');

  const spendingMap = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(t => { map[t.category] = (map[t.category] || 0) + t.amount; });
    return map;
  }, [transactions]);

  const getNextDate = (currentDate: string | undefined, frequency: BillingCycle | undefined): string => {
    const base = currentDate ? new Date(currentDate) : new Date();
    switch (frequency) {
      case 'weekly': return format(addWeeks(base, 1), 'yyyy-MM-dd');
      case 'biweekly': return format(addWeeks(base, 2), 'yyyy-MM-dd');
      case 'monthly': return format(addMonths(base, 1), 'yyyy-MM-dd');
      case 'quarterly': return format(addMonths(base, 3), 'yyyy-MM-dd');
      case 'yearly': return format(addMonths(base, 12), 'yyyy-MM-dd');
      default: return format(addMonths(base, 1), 'yyyy-MM-dd');
    }
  };

  const accountSpendingMap = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense' && t.accountId).forEach(t => { map[t.accountId!] = (map[t.accountId!] || 0) + t.amount; });
    return map;
  }, [transactions]);

  const totalBudgeted = budgetCategories.filter(c => !c.paused).reduce((s, c) => s + c.budgeted, 0);
  const totalSpent = Object.values(spendingMap).reduce((s, v) => s + v, 0);
  const totalAccountBalance = accounts.reduce((s, a) => s + a.balance, 0);

  const [catReviewOpen, setCatReviewOpen] = useState(false);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !budgeted) return;
    setOpen(false);
    setCatReviewOpen(true);
  };
  const confirmCat = () => {
    const dueDateVal = catDueDate && catDueDate !== 'none' ? parseInt(catDueDate) : null;
    const catData = { name, budgeted: parseFloat(budgeted), icon, currency: catCurrency, accountId: catAccountId && catAccountId !== 'none' ? catAccountId : undefined, dueDate: dueDateVal, isRecurring: catRecurring, paymentFrequency: catFrequency, nextPaymentDate: catNextPayDate || undefined, personId: catPersonId && catPersonId !== 'none' ? catPersonId : undefined };
    if (editId) updateBudgetCategory({ id: editId, ...catData });
    else addBudgetCategory(catData);
    setCatReviewOpen(false);
    resetForm();
  };
  const resetForm = () => { setName(''); setBudgeted(''); setIcon('📦'); setEditId(null); setCatCurrency('USD'); setCatAccountId(''); setCatDueDate(''); setCatRecurring(false); setCatFrequency('monthly'); setCatNextPayDate(''); setCatPersonId(''); setTxType('expense'); setTxAmount(''); setTxCategory(''); setTxDescription(''); setTxDate(new Date().toISOString().slice(0, 10)); setTxAccountId(''); setTxCurrency('USD'); setTxPersonId(''); setTxNewCat(''); setShowTxNewCat(false); setRpName(''); setRpAmount(''); setRpIcon('🔄'); setRpCurrency('USD'); setRpFrequency('monthly'); setRpNextDate(''); setRpAccountId(''); setRpPersonId(''); setRpCategory(''); setDialogMode('transaction'); setOpen(false); };
  const startEdit = (cat: typeof budgetCategories[0]) => { setEditId(cat.id); setName(cat.name); setBudgeted(String(cat.budgeted)); setIcon(cat.icon); setCatCurrency(cat.currency || 'USD'); setCatAccountId(cat.accountId || ''); setCatDueDate(cat.dueDate ? String(cat.dueDate) : ''); setCatRecurring(cat.isRecurring || false); setCatFrequency(cat.paymentFrequency || 'monthly'); setCatNextPayDate(cat.nextPaymentDate || ''); setCatPersonId(cat.personId || ''); setDialogMode('category'); setOpen(true); };

  const handleTxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txAmount || !txCategory) return;
    setTxConfirmOpen(true);
  };

  const confirmTx = async () => {
    const amt = parseFloat(txAmount);
    addTransaction({ type: txType, amount: amt, category: txCategory, description: txDescription, date: txDate, accountId: txAccountId || undefined, currency: txCurrency, personId: txPersonId && txPersonId !== 'none' ? txPersonId : undefined });
    if (txAccountId) {
      const acct = accounts.find(a => a.id === txAccountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const deductAmount = acctCur !== txCurrency ? await convertCurrency(amt, txCurrency, acctCur) : amt;
        updateAccount({ ...acct, balance: txType === 'income' ? acct.balance + deductAmount : acct.balance - deductAmount });
      }
    }
    toast({ title: txType === 'income' ? '💰 Income recorded' : '💸 Expense recorded', description: `${CURRENCIES.find(c => c.value === txCurrency)?.symbol}${amt.toFixed(2)} ${txCategory}` });
    setTxConfirmOpen(false);
    resetForm();
  };

  const handleRpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rpName || !rpAmount) return;
    setOpen(false);
    setRpReviewOpen(true);
  };

  const confirmRp = () => {
    const amt = parseFloat(rpAmount);
    addBudgetCategory({ name: rpName, budgeted: amt, icon: rpIcon, currency: rpCurrency, accountId: rpAccountId && rpAccountId !== 'none' ? rpAccountId : undefined, isRecurring: true, paymentFrequency: rpFrequency, nextPaymentDate: rpNextDate || undefined, personId: rpPersonId && rpPersonId !== 'none' ? rpPersonId : undefined, category: rpCategory || undefined });
    toast({ title: '🔄 Recurring payment added', description: `${rpName} — ${CURRENCIES.find(c => c.value === rpCurrency)?.symbol}${amt.toFixed(2)} / ${BILLING_CYCLES.find(b => b.value === rpFrequency)?.label?.toLowerCase()}` });
    setRpReviewOpen(false);
    resetForm();
  };

  const txCategories = useMemo(() => {
    const budgetCatNames = budgetCategories.map(c => c.name);
    const defaults = txType === 'income' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];
    return txType === 'expense' ? [...new Set([...budgetCatNames, ...defaults])] : [...defaults];
  }, [txType, budgetCategories]);

  const handleIncomeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!incomeAmount || !incomeAccountId) return;
    if (incomeEditId) {
      updateRecurringIncome({ id: incomeEditId, name: incomeDesc || incomeCategory, amount: parseFloat(incomeAmount), category: incomeCategory, frequency: incomeFrequency, nextPayDate: incomeNextDate ? format(incomeNextDate, 'yyyy-MM-dd') : new Date().toISOString().split('T')[0], recurring: incomeRecurring, accountId: incomeAccountId, icon: incomeIcon, locked: true, currency: incomeCurrency });
      resetIncomeForm();
      return;
    }
    // Show review dialog
    setIncomeOpen(false);
    setIncomeReviewOpen(true);
  };
  const confirmIncome = () => {
    addTransaction({ type: 'income', amount: parseFloat(incomeAmount), category: incomeCategory, description: incomeDesc || incomeCategory, date: incomeNextDate ? format(incomeNextDate, 'yyyy-MM-dd') : new Date().toISOString().split('T')[0], accountId: incomeAccountId, currency: incomeCurrency });
    if (!incomeOneOff) {
      addRecurringIncome({ name: incomeDesc || incomeCategory, amount: parseFloat(incomeAmount), category: incomeCategory, frequency: incomeFrequency, nextPayDate: incomeNextDate ? format(incomeNextDate, 'yyyy-MM-dd') : new Date().toISOString().split('T')[0], recurring: incomeRecurring, accountId: incomeAccountId, icon: incomeIcon, locked: true, currency: incomeCurrency });
    }
    setIncomeReviewOpen(false);
    resetIncomeForm();
  };
  const resetIncomeForm = () => { setIncomeAmount(''); setIncomeCategory('Salary'); setIncomeDesc(''); setIncomeAccountId(''); setIncomeFrequency('monthly'); setIncomeNextDate(undefined); setIncomeRecurring(false); setIncomeIcon('💵'); setNewIncomeCat(''); setShowNewCatInput(false); setIncomeOpen(false); setIncomeCurrency('USD'); setIncomeOneOff(false); setIncomeEditId(null); };
  const handleAddIncomeCategory = () => { if (newIncomeCat.trim()) { addIncomeCategory(newIncomeCat.trim()); setIncomeCategory(newIncomeCat.trim()); setNewIncomeCat(''); setShowNewCatInput(false); } };
  const startIncomeEdit = (inc: typeof recurringIncomes[0]) => { setIncomeEditId(inc.id); setIncomeAmount(String(inc.amount)); setIncomeCategory(inc.category); setIncomeDesc(inc.name); setIncomeAccountId(inc.accountId); setIncomeFrequency(inc.frequency); setIncomeNextDate(new Date(inc.nextPayDate)); setIncomeRecurring(inc.recurring); setIncomeIcon(inc.icon); setIncomeCurrency((inc.currency || 'USD') as Currency); setIncomeOneOff(false); setIncomeOpen(true); };

  const handleConfirmIncomeReceived = async (incId: string) => {
    const inc = recurringIncomes.find(r => r.id === incId);
    if (!inc) return;
    const receivedAt = new Date();
    const timestamp = format(receivedAt, 'yyyy-MM-dd HH:mm');
    // Add income transaction with the chosen date
    addTransaction({ type: 'income', amount: inc.amount, category: inc.category, description: `${inc.name} - received ${timestamp}`, date: incomeConfirmDate, accountId: inc.accountId, currency: inc.currency });
    // Credit linked bank account (with currency conversion if needed)
    if (inc.accountId) {
      const acct = accounts.find(a => a.id === inc.accountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const incCur = inc.currency || 'USD';
        const creditAmount = acctCur !== incCur ? await convertCurrency(inc.amount, incCur, acctCur) : inc.amount;
        updateAccount({ ...acct, balance: acct.balance + creditAmount });
      }
    }
    // Advance next pay date
    const nextDate = getNextDate(inc.nextPayDate, inc.frequency as BillingCycle);
    updateRecurringIncome({ ...inc, nextPayDate: nextDate });
    toast({ title: '✅ Income received', description: `${inc.name} confirmed at ${timestamp}. Next due: ${nextDate}` });
    setIncomeConfirmId(null);
    setIncomeConfirmDate(new Date().toISOString().slice(0, 10));
  };

  const upcomingIncomes = useMemo(() => {
    const today = new Date();
    return recurringIncomes.filter(r => r.recurring && r.locked).map(r => {
      const nextDate = new Date(r.nextPayDate);
      const days = differenceInDays(nextDate, today);
      return { ...r, daysUntil: days };
    }).filter(r => r.daysUntil >= 0 && r.daysUntil <= 3).sort((a, b) => a.daysUntil - b.daysUntil);
  }, [recurringIncomes]);

  const handleAcctSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acctName || !acctBalance) return;
    if (acctEditId) updateAccount({ id: acctEditId, name: acctName, type: acctType, balance: parseFloat(acctBalance), icon: acctIcon, currency: acctCurrency });
    else addAccount({ name: acctName, type: acctType, balance: parseFloat(acctBalance), icon: acctIcon, currency: acctCurrency });
    resetAcctForm();
  };
  const resetAcctForm = () => { setAcctName(''); setAcctBalance(''); setAcctType('checking'); setAcctIcon('🏦'); setAcctCurrency('USD'); setAcctEditId(null); setAcctOpen(false); };
  const startAcctEdit = (a: BankAccount) => { setAcctEditId(a.id); setAcctName(a.name); setAcctType(a.type); setAcctBalance(String(a.balance)); setAcctIcon(a.icon); setAcctCurrency(a.currency || 'USD'); setAcctOpen(true); };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferFrom || !transferTo || !transferAmount || transferFrom === transferTo) return;
    const fromAcc = accounts.find(a => a.id === transferFrom);
    const toAcc = accounts.find(a => a.id === transferTo);
    if (!fromAcc || !toAcc) return;
    const amt = parseFloat(transferAmount);
    const finalConverted = (fromAcc.currency || 'USD') !== (toAcc.currency || 'USD') && convertedAmount ? convertedAmount : undefined;
    transferFunds(transferFrom, transferTo, amt, transferDesc || undefined, transferCategory, finalConverted, transferDate);
    setTransferFrom(''); setTransferTo(''); setTransferAmount(''); setTransferDesc(''); setTransferCategory('Transfer'); setConvertedAmount(null); setTransferDate(new Date().toISOString().slice(0, 10)); setTransferOpen(false);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold">{displayName ? `${displayName}'s Budget` : "My Budget"}</h1>
          <p className="text-muted-foreground">Plan and track your monthly spending</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {/* Income Dialog */}
          <Dialog open={incomeOpen} onOpenChange={(v) => { if (!v) resetIncomeForm(); setIncomeOpen(v); }}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold shadow-lg shadow-emerald-500/25"><DollarSign className="h-4 w-4" /> Income</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{incomeEditId ? 'Edit' : 'Add'} Income Source</DialogTitle></DialogHeader>
              <form onSubmit={handleIncomeSubmit} className="space-y-4">
                <div className="flex gap-3">
                  <div className="space-y-2"><Label>Icon</Label><BudgetEmojiPicker value={incomeIcon} onChange={setIncomeIcon} /></div>
                  <div className="space-y-2 flex-1"><Label>Amount</Label><Input type="number" step="0.01" min="0.01" value={incomeAmount} onChange={e => setIncomeAmount(e.target.value)} placeholder="0.00" required /></div>
                  <div className="space-y-2"><Label>Currency</Label><Select value={incomeCurrency} onValueChange={(v) => setIncomeCurrency(v as Currency)}><SelectTrigger className="w-24"><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between"><Label>Category</Label><Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setShowNewCatInput(!showNewCatInput)}><Plus className="h-3 w-3" /> Add</Button></div>
                  {showNewCatInput && <div className="flex gap-2"><Input value={newIncomeCat} onChange={e => setNewIncomeCat(e.target.value)} placeholder="New category" className="flex-1" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddIncomeCategory(); } }} /><Button type="button" size="sm" onClick={handleAddIncomeCategory} disabled={!newIncomeCat.trim()}>Add</Button></div>}
                  <Select value={incomeCategory} onValueChange={setIncomeCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{incomeCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="space-y-2">
                  <Label>Deposit Account <span className="text-destructive">*</span></Label>
                  <Select value={incomeAccountId} onValueChange={setIncomeAccountId} required><SelectTrigger><SelectValue placeholder="Select deposit account" /></SelectTrigger><SelectContent>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select>
                  {accounts.length === 0 && <p className="text-xs text-muted-foreground">Add a bank account first</p>}
                </div>
                <div className="space-y-2">
                  <Label>Payment Frequency</Label>
                  <Select value={incomeFrequency} onValueChange={(v) => setIncomeFrequency(v as IncomeFrequency)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{INCOME_FREQUENCIES.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="space-y-2">
                  <Label>Date of Next Payment</Label>
                  <Popover><PopoverTrigger asChild><Button variant="outline" className={cn("w-full justify-start text-left font-normal", !incomeNextDate && "text-muted-foreground")}><CalendarIcon className="mr-2 h-4 w-4" />{incomeNextDate ? format(incomeNextDate, 'PPP') : <span>Pick a date</span>}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={incomeNextDate} onSelect={setIncomeNextDate} initialFocus className="p-3 pointer-events-auto" /></PopoverContent></Popover>
                </div>
                {!incomeEditId && (
                  <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
                    <Checkbox id="income-oneoff" checked={incomeOneOff} onCheckedChange={(v) => { setIncomeOneOff(v === true); if (v === true) setIncomeRecurring(false); }} />
                    <label htmlFor="income-oneoff" className="text-sm font-medium leading-none cursor-pointer">One-off payment (don't track as recurring)</label>
                  </div>
                )}
                {!incomeOneOff && (
                  <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
                    <Checkbox id="income-recurring" checked={incomeRecurring} onCheckedChange={(v) => setIncomeRecurring(v === true)} />
                    <label htmlFor="income-recurring" className="text-sm font-medium leading-none cursor-pointer">Recurring — get reminders 3 days before payment is due</label>
                  </div>
                )}
                <div className="space-y-2"><Label>Description (optional)</Label><Input value={incomeDesc} onChange={e => setIncomeDesc(e.target.value)} placeholder="e.g., Monthly salary" /></div>
                <Button type="submit" className="w-full bg-emerald-500 hover:bg-emerald-600 text-white" disabled={!incomeAmount || !incomeAccountId}>{incomeEditId ? <Pencil className="h-4 w-4 mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />} {incomeEditId ? 'Update Income Source' : 'Review Income'}</Button>
              </form>
            </DialogContent>
          </Dialog>

          {/* Combined Transaction Dialog */}
          <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); setOpen(v); }}>
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> Transaction</Button></DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto">
              <DialogHeader><DialogTitle>{editId ? 'Edit Category' : 'New Transaction'}</DialogTitle></DialogHeader>

              {/* Mode tabs (only show when not editing a category) */}
              {!editId && (
                <div className="grid grid-cols-2 gap-1 p-1 bg-muted rounded-lg">
                  {([['transaction', '💸 One-Off'], ['recurring', '🔄 Recurring']] as const).map(([mode, label]) => (
                    <button key={mode} type="button" onClick={() => setDialogMode(mode)} className={cn("px-3 py-2 text-xs font-medium rounded-md transition-all", dialogMode === mode ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground")}>
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* One-Off Transaction Mode */}
              {dialogMode === 'transaction' && !editId && (
                <form onSubmit={handleTxSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="button" variant={txType === 'income' ? 'default' : 'outline'} onClick={() => { setTxType('income'); setTxCategory(''); }}>Income</Button>
                    <Button type="button" variant={txType === 'expense' ? 'default' : 'outline'} onClick={() => { setTxType('expense'); setTxCategory(''); }}>Expense</Button>
                  </div>
                  <div className="space-y-2">
                    <Label>Amount</Label>
                    <div className="flex gap-2">
                      <Input type="number" step="0.01" min="0.01" placeholder="0.00" value={txAmount} onChange={e => setTxAmount(e.target.value)} required className="flex-1" />
                      <Select value={txCurrency} onValueChange={(v) => setTxCurrency(v as Currency)}>
                        <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                        <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Category</Label>
                      <Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setShowTxNewCat(!showTxNewCat)}><Plus className="h-3 w-3" /> Add</Button>
                    </div>
                    {showTxNewCat && (
                      <div className="flex gap-2">
                        <Input value={txNewCat} onChange={e => setTxNewCat(e.target.value)} placeholder="New category name" className="flex-1" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (txNewCat.trim()) { if (txType === 'income') { addIncomeCategory(txNewCat.trim()); } else { addBudgetCategory({ name: txNewCat.trim(), budgeted: 0, icon: '📁' }); } setTxCategory(txNewCat.trim()); setTxNewCat(''); setShowTxNewCat(false); toast({ title: '✅ Category added', description: txNewCat.trim() }); } } }} />
                        <Button type="button" size="sm" disabled={!txNewCat.trim()} onClick={() => { if (txNewCat.trim()) { if (txType === 'income') { addIncomeCategory(txNewCat.trim()); } else { addBudgetCategory({ name: txNewCat.trim(), budgeted: 0, icon: '📁' }); } setTxCategory(txNewCat.trim()); setTxNewCat(''); setShowTxNewCat(false); toast({ title: '✅ Category added', description: txNewCat.trim() }); } }}>Add</Button>
                      </div>
                    )}
                    <Select value={txCategory} onValueChange={setTxCategory}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>{txCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2"><Label>Description</Label><Input placeholder="What was this for?" value={txDescription} onChange={e => setTxDescription(e.target.value)} /></div>
                  <div className="space-y-2"><Label>Date</Label><Input type="date" value={txDate} onChange={e => setTxDate(e.target.value)} /></div>
                  <div className="space-y-2">
                    <Label>Account (optional)</Label>
                    <Select value={txAccountId} onValueChange={setTxAccountId}>
                      <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                      <SelectContent><SelectItem value="none">None</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <PersonPicker value={txPersonId} onChange={setTxPersonId} />
                  <Button type="submit" className="w-full" disabled={!txAmount || !txCategory}>Review Transaction</Button>
                </form>
              )}

              {/* Recurring Payment Mode */}
              {dialogMode === 'recurring' && !editId && (
                <form onSubmit={handleRpSubmit} className="space-y-4">
                  <div className="flex gap-3">
                    <div className="space-y-2"><Label>Icon</Label><BudgetEmojiPicker value={rpIcon} onChange={setRpIcon} /></div>
                    <div className="space-y-2 flex-1"><Label>Name</Label><Input value={rpName} onChange={e => setRpName(e.target.value)} placeholder="e.g., Netflix, Rent" required /></div>
                  </div>
                  <div className="flex gap-3">
                    <div className="space-y-2 flex-1"><Label>Amount</Label><Input type="number" step="0.01" min="0.01" value={rpAmount} onChange={e => setRpAmount(e.target.value)} placeholder="0.00" required /></div>
                    <div className="space-y-2"><Label>Currency</Label><Select value={rpCurrency} onValueChange={(v) => setRpCurrency(v as Currency)}><SelectTrigger className="w-24"><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select></div>
                  </div>
                  <div className="space-y-2">
                    <Label>Frequency</Label>
                    <Select value={rpFrequency} onValueChange={(v) => setRpFrequency(v as BillingCycle)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-2"><Label>Next Payment Date</Label><Input type="date" value={rpNextDate} onChange={e => setRpNextDate(e.target.value)} /></div>
                  <div className="space-y-2">
                    <Label>Linked Account</Label>
                    <Select value={rpAccountId} onValueChange={setRpAccountId}><SelectTrigger><SelectValue placeholder="None (optional)" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select value={rpCategory} onValueChange={setRpCategory}><SelectTrigger><SelectValue placeholder="Select category (optional)" /></SelectTrigger><SelectContent>{subscriptionCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <PersonPicker value={rpPersonId} onChange={setRpPersonId} />
                  <Button type="submit" className="w-full" disabled={!rpName || !rpAmount}>
                    <Lock className="h-4 w-4 mr-2" /> Review Recurring Payment
                  </Button>
                </form>
              )}

              {/* Category Mode (only for editing existing) */}
              {editId && (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2"><Label>Icon</Label><BudgetEmojiPicker value={icon} onChange={setIcon} /></div>
                  <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Groceries" required /></div>
                  <div className="flex gap-3">
                    <div className="space-y-2 flex-1"><Label>Budget Amount</Label><Input type="number" step="0.01" min="0" value={budgeted} onChange={e => setBudgeted(e.target.value)} placeholder="0.00" required /></div>
                    <div className="space-y-2"><Label>Currency</Label><Select value={catCurrency} onValueChange={(v) => setCatCurrency(v as Currency)}><SelectTrigger className="w-24"><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select></div>
                  </div>
                  <div className="space-y-2">
                    <Label>Payment Frequency</Label>
                    <Select value={catFrequency} onValueChange={(v) => { setCatFrequency(v as BillingCycle); setCatRecurring(true); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-2"><Label>Next Payment Date</Label><Input type="date" value={catNextPayDate} onChange={e => { setCatNextPayDate(e.target.value); if (e.target.value) setCatRecurring(true); }} /></div>
                  <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
                    <Checkbox id="cat-recurring-main" checked={catRecurring} onCheckedChange={(v) => setCatRecurring(v === true)} />
                    <label htmlFor="cat-recurring-main" className="text-sm font-medium leading-none cursor-pointer">Recurring payment</label>
                  </div>
                  <div className="space-y-2">
                    <Label>Linked Account</Label>
                    <Select value={catAccountId} onValueChange={setCatAccountId}><SelectTrigger><SelectValue placeholder="None (optional)" /></SelectTrigger><SelectContent><SelectItem value="none">None</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="flex gap-3">
                    <div className="space-y-2 flex-1">
                      <Label>Due Date (day of month)</Label>
                      <Select value={catDueDate} onValueChange={setCatDueDate}>
                        <SelectTrigger><SelectValue placeholder="None (optional)" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">None</SelectItem>
                          {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
                            <SelectItem key={d} value={String(d)}>{d}{d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th'}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <PersonPicker value={catPersonId} onChange={setCatPersonId} />
                  <Button type="submit" className="w-full">Review Category</Button>
                </form>
              )}
            </DialogContent>
          </Dialog>

          {/* Transaction Confirmation Dialog */}
          <Dialog open={txConfirmOpen} onOpenChange={setTxConfirmOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>Confirm Transaction</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Type</span><span className={`font-medium capitalize ${txType === 'income' ? 'text-profit' : 'text-loss'}`}>{txType}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Amount</span><span className="font-mono font-semibold">{CURRENCIES.find(c => c.value === txCurrency)?.symbol}{txAmount}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Category</span><span>{txCategory}</span></div>
                  {txDescription && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Description</span><span>{txDescription}</span></div>}
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Date</span><span>{txDate}</span></div>
                  {txAccountId && txAccountId !== 'none' && (() => { const acct = accounts.find(a => a.id === txAccountId); return acct ? <div className="flex justify-between text-sm"><span className="text-muted-foreground">Account</span><span>{acct.icon} {acct.name}</span></div> : null; })()}
                </div>
                {txAccountId && txAccountId !== 'none' && (
                  <p className="text-xs text-muted-foreground">💳 Account balance will be {txType === 'income' ? 'credited' : 'debited'} automatically.</p>
                )}
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={confirmTx}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
                  <Button variant="outline" className="flex-1 gap-2" onClick={() => setTxConfirmOpen(false)}><Pencil className="h-4 w-4" /> Edit</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Income Review Confirmation Dialog */}
          <Dialog open={incomeReviewOpen} onOpenChange={(v) => { if (!v) { setIncomeReviewOpen(false); setIncomeOpen(true); } }}>
            <DialogContent>
              <DialogHeader><DialogTitle>Review Income</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Type</span><span className="font-medium text-profit">Income</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Amount</span><span className="font-mono font-semibold">{CURRENCIES.find(c => c.value === incomeCurrency)?.symbol}{incomeAmount}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Category</span><span>{incomeCategory}</span></div>
                  {incomeDesc && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Description</span><span>{incomeDesc}</span></div>}
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Date</span><span>{incomeNextDate ? format(incomeNextDate, 'PPP') : 'Today'}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Frequency</span><span>{INCOME_FREQUENCIES.find(f => f.value === incomeFrequency)?.label}</span></div>
                  {(() => { const acct = accounts.find(a => a.id === incomeAccountId); return acct ? <div className="flex justify-between text-sm"><span className="text-muted-foreground">Deposit Account</span><span>{acct.icon} {acct.name}</span></div> : null; })()}
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Type</span><span>{incomeOneOff ? 'One-off' : 'Recurring'}</span></div>
                </div>
                <p className="text-xs text-muted-foreground">💳 Account balance will be credited automatically.</p>
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={confirmIncome}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
                  <Button variant="outline" className="flex-1 gap-2" onClick={() => { setIncomeReviewOpen(false); setIncomeOpen(true); }}><Pencil className="h-4 w-4" /> Edit</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Category Review Dialog */}
          <Dialog open={catReviewOpen} onOpenChange={(v) => { if (!v) { setCatReviewOpen(false); setOpen(true); setDialogMode('category'); } }}>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Review Category Changes' : 'Review Category'}</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Name</span><span className="font-medium">{icon} {name}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Budgeted</span><span className="font-mono font-semibold">{CURRENCIES.find(c => c.value === catCurrency)?.symbol}{budgeted}</span></div>
                  {catRecurring && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Frequency</span><span>{BILLING_CYCLES.find(b => b.value === catFrequency)?.label}</span></div>}
                  {catNextPayDate && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Next Payment</span><span>{catNextPayDate}</span></div>}
                  {catDueDate && catDueDate !== 'none' && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Due Date</span><span>Day {catDueDate}</span></div>}
                  {catAccountId && catAccountId !== 'none' && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Account</span><span>{accounts.find(a => a.id === catAccountId)?.icon} {accounts.find(a => a.id === catAccountId)?.name}</span></div>}
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={confirmCat}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
                  <Button variant="outline" className="flex-1 gap-2" onClick={() => { setCatReviewOpen(false); setOpen(true); setDialogMode('category'); }}><Pencil className="h-4 w-4" /> Edit</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Recurring Payment Review Dialog */}
          <Dialog open={rpReviewOpen} onOpenChange={(v) => { if (!v) { setRpReviewOpen(false); setOpen(true); setDialogMode('recurring'); } }}>
            <DialogContent>
              <DialogHeader><DialogTitle>Review Recurring Payment</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Name</span><span className="font-medium">{rpIcon} {rpName}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Amount</span><span className="font-mono font-semibold">{CURRENCIES.find(c => c.value === rpCurrency)?.symbol}{rpAmount}</span></div>
                  <div className="flex justify-between text-sm"><span className="text-muted-foreground">Frequency</span><span>{BILLING_CYCLES.find(b => b.value === rpFrequency)?.label}</span></div>
                  {rpNextDate && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Next Payment</span><span>{rpNextDate}</span></div>}
                  {rpAccountId && rpAccountId !== 'none' && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Account</span><span>{accounts.find(a => a.id === rpAccountId)?.icon} {accounts.find(a => a.id === rpAccountId)?.name}</span></div>}
                  {rpCategory && <div className="flex justify-between text-sm"><span className="text-muted-foreground">Category</span><span>{rpCategory}</span></div>}
                </div>
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={confirmRp}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
                  <Button variant="outline" className="flex-1 gap-2" onClick={() => { setRpReviewOpen(false); setOpen(true); setDialogMode('recurring'); }}><Pencil className="h-4 w-4" /> Edit</Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Bank Accounts */}
      <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base flex items-center gap-2"><Landmark className="h-4 w-4 text-primary" /> Bank Accounts</CardTitle>
            <div className="flex gap-2 flex-wrap">
              <Dialog open={typeOpen} onOpenChange={setTypeOpen}>
                <DialogTrigger asChild><Button variant="outline" size="sm" className="gap-1.5"><Settings2 className="h-3.5 w-3.5" /> Types</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Manage Account Types</DialogTitle></DialogHeader>
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <BudgetEmojiPicker value={newTypeIcon} onChange={setNewTypeIcon} />
                      <Input value={newTypeLabel} onChange={e => setNewTypeLabel(e.target.value)} placeholder="New type name" className="flex-1" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (newTypeLabel.trim()) { addAccountType({ value: newTypeLabel.trim().toLowerCase().replace(/\s+/g, '-'), label: newTypeLabel.trim(), icon: newTypeIcon || '🏧' }); setNewTypeLabel(''); setNewTypeIcon('🏧'); } } }} />
                      <Button onClick={() => { if (newTypeLabel.trim()) { addAccountType({ value: newTypeLabel.trim().toLowerCase().replace(/\s+/g, '-'), label: newTypeLabel.trim(), icon: newTypeIcon || '🏧' }); setNewTypeLabel(''); setNewTypeIcon('🏧'); } }} disabled={!newTypeLabel.trim()}><Plus className="h-4 w-4" /></Button>
                    </div>
                    <div className="space-y-1 max-h-64 overflow-y-auto">
                      {accountTypes.map(t => (
                        <div key={t.value} className="flex items-center justify-between py-2 px-2 rounded-lg hover:bg-muted/50 group">
                          {editingType === t.value ? (
                            <div className="flex gap-2 flex-1 items-center">
                              <BudgetEmojiPicker value={editTypeIcon} onChange={setEditTypeIcon} className="h-8 w-10" />
                              <Input value={editTypeLabel} onChange={e => setEditTypeLabel(e.target.value)} className="h-8 flex-1" autoFocus onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (editTypeLabel.trim()) { updateAccountType(t.value, { value: editTypeLabel.trim().toLowerCase().replace(/\s+/g, '-'), label: editTypeLabel.trim(), icon: editTypeIcon }); setEditingType(null); } } if (e.key === 'Escape') setEditingType(null); }} />
                              <Button size="sm" onClick={() => { if (editTypeLabel.trim()) { updateAccountType(t.value, { value: editTypeLabel.trim().toLowerCase().replace(/\s+/g, '-'), label: editTypeLabel.trim(), icon: editTypeIcon }); setEditingType(null); } }}>Save</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditingType(null)}>Cancel</Button>
                            </div>
                          ) : (
                            <>
                              <span className="text-sm">{t.icon} {t.label}</span>
                              <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingType(t.value); setEditTypeLabel(t.label); setEditTypeIcon(t.icon); }}><Pencil className="h-3 w-3" /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => budgetDeleteConfirm.requestDelete(`acctType:${t.value}`)}><Trash2 className="h-3 w-3" /></Button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              <Dialog open={transferOpen} onOpenChange={(v) => { if (!v) { setTransferFrom(''); setTransferTo(''); setTransferAmount(''); setTransferDesc(''); setConvertedAmount(null); } setTransferOpen(v); }}>
                <DialogTrigger asChild><Button variant="outline" size="sm" className="gap-1.5" disabled={accounts.length < 2}><ArrowLeftRight className="h-3.5 w-3.5" /> Transfer</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Transfer Funds</DialogTitle></DialogHeader>
                  <form onSubmit={handleTransfer} className="space-y-4">
                    <div className="space-y-2"><Label>From</Label><Select value={transferFrom} onValueChange={(v) => { setTransferFrom(v); setConvertedAmount(null); }}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger><SelectContent>{accounts.filter(a => a.id !== transferTo).map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name} ({a.currency || 'USD'} {formatCurrency(a.balance)})</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><Label>To</Label><Select value={transferTo} onValueChange={(v) => { setTransferTo(v); setConvertedAmount(null); }}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger><SelectContent>{accounts.filter(a => a.id !== transferFrom).map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name} ({a.currency || 'USD'} {formatCurrency(a.balance)})</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><Label>Amount</Label><Input type="number" step="0.01" min="0.01" placeholder="0.00" value={transferAmount} onChange={e => { setTransferAmount(e.target.value); setConvertedAmount(null); }} required /></div>
                    {(() => {
                      const fromAcc = accounts.find(a => a.id === transferFrom);
                      const toAcc = accounts.find(a => a.id === transferTo);
                      const fromCur = fromAcc?.currency || 'USD';
                      const toCur = toAcc?.currency || 'USD';
                      if (fromCur !== toCur && transferFrom && transferTo && transferAmount) {
                        return (
                          <div className="p-3 rounded-lg bg-muted/50 space-y-2">
                            <p className="text-xs font-medium text-muted-foreground">💱 Currency Conversion: {fromCur} → {toCur}</p>
                            {convertedAmount !== null ? (
                              <p className="text-sm font-mono font-semibold">{formatCurrency(parseFloat(transferAmount))} {fromCur} = {formatCurrency(convertedAmount)} {toCur}</p>
                            ) : (
                              <Button type="button" variant="outline" size="sm" className="text-xs" disabled={isConverting} onClick={async () => {
                                setIsConverting(true);
                                const result = await convertCurrency(parseFloat(transferAmount), fromCur, toCur);
                                setConvertedAmount(result);
                                setIsConverting(false);
                              }}>{isConverting ? 'Converting...' : 'Get Live Rate'}</Button>
                            )}
                          </div>
                        );
                      }
                      return null;
                    })()}
                    <div className="space-y-2"><Label>Category</Label><Select value={transferCategory} onValueChange={setTransferCategory}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Transfer">Transfer</SelectItem>{budgetCategories.map(c => <SelectItem key={c.id} value={c.name}>{c.icon} {c.name}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><Label>Note (optional)</Label><Input placeholder="e.g., Rent money" value={transferDesc} onChange={e => setTransferDesc(e.target.value)} /></div>
                    <div className="space-y-2"><Label>Date</Label><Input type="date" value={transferDate} onChange={e => setTransferDate(e.target.value)} /></div>
                    {(() => {
                      const fromAcc = accounts.find(a => a.id === transferFrom);
                      const toAcc = accounts.find(a => a.id === transferTo);
                      const needsConversion = (fromAcc?.currency || 'USD') !== (toAcc?.currency || 'USD');
                      return <Button type="submit" className="w-full" disabled={!transferFrom || !transferTo || !transferAmount || transferFrom === transferTo || (needsConversion && convertedAmount === null)}>Transfer Funds</Button>;
                    })()}
                  </form>
                </DialogContent>
              </Dialog>
              <Dialog open={acctOpen} onOpenChange={(v) => { if (!v) resetAcctForm(); setAcctOpen(v); }}>
                <DialogTrigger asChild><Button variant="outline" size="sm" className="gap-1.5"><Plus className="h-3.5 w-3.5" /> Account</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>{acctEditId ? 'Edit' : 'New'} Account</DialogTitle></DialogHeader>
                  <form onSubmit={handleAcctSubmit} className="space-y-4">
                    <div className="space-y-2"><Label>Icon</Label><BudgetEmojiPicker value={acctIcon} onChange={setAcctIcon} /></div>
                    <div className="space-y-2"><Label>Account Name</Label><Input value={acctName} onChange={e => setAcctName(e.target.value)} placeholder="e.g., Wise USD" required /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2"><Label>Type</Label><Select value={acctType} onValueChange={setAcctType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{accountTypes.map(t => <SelectItem key={t.value} value={t.value}>{t.icon} {t.label}</SelectItem>)}</SelectContent></Select></div>
                      <div className="space-y-2"><Label>Currency</Label><Select value={acctCurrency} onValueChange={(v) => setAcctCurrency(v as Currency)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select></div>
                    </div>
                    <div className="space-y-2"><Label>Balance</Label><Input type="number" step="0.01" value={acctBalance} onChange={e => setAcctBalance(e.target.value)} placeholder="0.00" required /></div>
                    <Button type="submit" className="w-full">{acctEditId ? 'Update' : 'Add'} Account</Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sortedAccounts.map(a => (
              <div
                key={a.id}
                draggable
                onDragStart={(e) => handleAcctDragStart(e, a.id)}
                onDragOver={(e) => handleAcctDragOver(e, a.id)}
                onDragEnd={handleAcctDragEnd}
                onDragLeave={() => setDragOverAcctId(null)}
                className={cn(
                  "flex items-center justify-between p-3 rounded-lg bg-muted/50 group cursor-pointer hover:bg-muted/80 transition-all",
                  draggedAcctId === a.id && "opacity-50 scale-95",
                  dragOverAcctId === a.id && "ring-2 ring-primary scale-[1.02]"
                )}
                onClick={() => setSelectedAccount(a)}
              >
                <div className="flex items-center gap-2">
                  <GripVertical className="w-3.5 h-3.5 text-muted-foreground shrink-0 cursor-grab" />
                  <span className="text-xl">{a.icon}</span>
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5">{a.name}{a.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                    <p className="text-xs text-muted-foreground capitalize">{a.type} · {a.currency || 'USD'}</p>
                    {accountSpendingMap[a.id] > 0 && <p className="text-xs text-loss font-medium">Spent: {formatCurrency(accountSpendingMap[a.id])}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {editBalanceId === a.id ? (
                    <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); updateAccount({ ...a, balance: parseFloat(editBalanceVal) }); setEditBalanceId(null); }} onClick={e => e.stopPropagation()}>
                      <Input type="number" step="0.01" value={editBalanceVal} onChange={e => setEditBalanceVal(e.target.value)} className="h-7 w-24 text-xs" autoFocus />
                      <Button type="submit" size="sm" className="h-7 px-2 text-xs">Save</Button>
                    </form>
                  ) : (
                    <span className={`font-mono font-semibold text-sm ${a.balance >= 0 ? 'text-profit' : 'text-loss'}`} onClick={(e) => { e.stopPropagation(); if (!a.locked) { setEditBalanceId(a.id); setEditBalanceVal(String(a.balance)); } }}>{formatCurrency(a.balance)}</span>
                  )}
                  <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); updateAccount({ ...a, locked: !a.locked }); }}>{a.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}</Button>
                    {!a.locked && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); startAcctEdit(a); }}><Pencil className="h-3 w-3" /></Button>}
                    {!a.locked && <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); budgetDeleteConfirm.requestDelete(`acct:${a.id}`); }}><Trash2 className="h-3 w-3" /></Button>}
                    {onNavigateToAccount && (
                      <Button variant="ghost" size="icon" className="h-7 w-7" title="Full page view" onClick={(e) => { e.stopPropagation(); onNavigateToAccount(a.id); }}>
                        <Maximize2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                  {onNavigateToAccount && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-[10px] gap-1 px-2 shrink-0"
                      title="Reconcile account against bank statement"
                      onClick={(e) => { e.stopPropagation(); onNavigateToAccount(a.id); }}
                    >
                      <CheckCircle2 className="h-3 w-3" /> Reconcile
                    </Button>
                  )}
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
              </div>
            ))}
          </div>
          {accounts.length > 0 && (
            <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/50">
              <span className="text-sm text-muted-foreground font-medium">Total Balance</span>
              <span className={`font-mono font-bold ${totalAccountBalance >= 0 ? 'text-profit' : 'text-loss'}`}>{formatCurrency(totalAccountBalance)}</span>
            </div>
          )}
          {accounts.length === 0 && <p className="text-muted-foreground text-center py-6 text-sm">No accounts added yet</p>}
        </CardContent>
      </Card>

      {/* Income Sources */}
      {recurringIncomes.length > 0 && (
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
          <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><DollarSign className="h-4 w-4 text-emerald-500" /> Income Sources</CardTitle></CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-3">
              {recurringIncomes.map(inc => {
                const acct = accounts.find(a => a.id === inc.accountId);
                const daysUntil = differenceInDays(new Date(inc.nextPayDate), new Date());
                const isOverdue = daysUntil < 0;
                const isUpcoming = daysUntil >= 0 && daysUntil <= 3;
                return (
                  <div key={inc.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 group">
                    <div className="flex items-center gap-3">
                      <span className="text-xl">{inc.icon}</span>
                      <div>
                        <p className="text-sm font-medium flex items-center gap-1.5">{inc.name}{inc.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                        <p className="text-xs text-muted-foreground capitalize">{inc.frequency} → {acct?.name || 'Unknown'}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {inc.recurring && <Badge variant="outline" className="text-[10px] h-4 px-1">Recurring</Badge>}
                          {isOverdue && <Badge variant="destructive" className="text-[10px] h-4 px-1 animate-pulse">⚠ Overdue {Math.abs(daysUntil)}d</Badge>}
                          {isUpcoming && <Badge variant="destructive" className="text-[10px] h-4 px-1">{daysUntil === 0 ? 'Today' : daysUntil === 1 ? 'Tomorrow' : `${daysUntil}d`}</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono font-semibold text-sm ${CURRENCY_COLORS[inc.currency || 'USD'] || 'text-emerald-500'}`}>{CURRENCIES.find(c => c.value === (inc.currency || 'USD'))?.symbol}{inc.amount.toFixed(2)}</span>
                      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        {inc.locked && inc.recurring && <Button variant="ghost" size="icon" className="h-7 w-7 text-emerald-500 hover:text-emerald-600" onClick={() => { setIncomeConfirmId(inc.id); setIncomeConfirmDate(new Date().toISOString().slice(0, 10)); }} title="Confirm received"><CheckCircle2 className="h-3.5 w-3.5" /></Button>}
                        {inc.locked && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setIncomeHistoryId(inc.id)} title="Payment history"><History className="h-3.5 w-3.5" /></Button>}
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateRecurringIncome({ ...inc, locked: !inc.locked })}>{inc.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}</Button>
                        {!inc.locked && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startIncomeEdit(inc)}><Pencil className="h-3 w-3" /></Button>}
                        {!inc.locked && <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => budgetDeleteConfirm.requestDelete(`income:${inc.id}`)}><Trash2 className="h-3 w-3" /></Button>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Income Confirm Received Dialog */}
      <Dialog open={!!incomeConfirmId} onOpenChange={(v) => { if (!v) setIncomeConfirmId(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Confirm Payment Received</DialogTitle></DialogHeader>
          {(() => {
            const inc = recurringIncomes.find(r => r.id === incomeConfirmId);
            if (!inc) return null;
            const symbol = CURRENCIES.find(c => c.value === (inc.currency || 'USD'))?.symbol || '$';
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Confirm that <strong>{inc.name}</strong> payment of <strong>{symbol}{inc.amount.toFixed(2)}</strong> has been received.</p>
                <div className="space-y-2">
                  <Label>Date Received</Label>
                  <Input type="date" value={incomeConfirmDate} onChange={e => setIncomeConfirmDate(e.target.value)} />
                </div>
                <p className="text-xs text-muted-foreground">Timestamp will be recorded as: {format(new Date(), 'dd MMM yyyy, HH:mm')}</p>
                <Button className="w-full gap-2" onClick={() => handleConfirmIncomeReceived(inc.id)}><CheckCircle2 className="h-4 w-4" /> Confirm Received</Button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Income Payment History Dialog */}
      <Dialog open={!!incomeHistoryId} onOpenChange={(v) => { if (!v) setIncomeHistoryId(null); }}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><History className="h-4 w-4" /> Payment History</DialogTitle></DialogHeader>
          {(() => {
            const inc = recurringIncomes.find(r => r.id === incomeHistoryId);
            if (!inc) return null;
            const symbol = CURRENCIES.find(c => c.value === (inc.currency || 'USD'))?.symbol || '$';
            const history = transactions
              .filter(t => t.type === 'income' && t.description?.includes(inc.name) && t.description?.includes('received'))
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-border/50">
                  <span className="text-xl">{inc.icon}</span>
                  <div>
                    <p className="text-sm font-semibold">{inc.name}</p>
                    <p className="text-xs text-muted-foreground capitalize">{inc.frequency} · {symbol}{inc.amount.toFixed(2)}</p>
                  </div>
                </div>
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No confirmed payments yet</p>
                ) : (
                  <div className="space-y-2">
                    {history.map(t => {
                      const tsMatch = t.description?.match(/received (\d{4}-\d{2}-\d{2} \d{2}:\d{2})/);
                      const timestamp = tsMatch ? tsMatch[1] : null;
                      return (
                        <div key={t.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                          <div>
                            <p className="text-sm font-medium">{format(new Date(t.date), 'dd MMM yyyy')}</p>
                            {timestamp && <p className="text-[10px] text-muted-foreground">Confirmed at {timestamp}</p>}
                          </div>
                          <span className="font-mono text-sm text-profit font-semibold">+{symbol}{t.amount.toFixed(2)}</span>
                        </div>
                      );
                    })}
                    <div className="flex justify-between items-center pt-2 border-t border-border/50">
                      <span className="text-xs text-muted-foreground font-medium">{history.length} payment{history.length !== 1 ? 's' : ''}</span>
                      <span className="font-mono text-sm font-bold text-profit">Total: {symbol}{history.reduce((s, t) => s + t.amount, 0).toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>




      {/* All Transactions - Collapsible */}
      <div>
        <button onClick={() => setShowTransactions(!showTransactions)} className="flex items-center gap-2 mb-4 group">
          {showTransactions ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
          <h2 className="text-xl font-bold">Transactions</h2>
          <Badge variant="secondary" className="text-xs">{transactions.length}</Badge>
        </button>
        {showTransactions && <TransactionList />}
      </div>


      {/* One-Off Payment Dialog for Budget Categories */}
      <Dialog open={!!oneOffCatId} onOpenChange={(v) => { if (!v) { setOneOffCatId(null); setOneOffAmount(''); setOneOffAccountId(''); setOneOffDesc(''); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>One-Off Payment</DialogTitle></DialogHeader>
          {(() => {
            const cat = budgetCategories.find(c => c.id === oneOffCatId);
            if (!cat) return null;
            const sym = CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol || '$';
            const spent = spendingMap[cat.name] || 0;
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Make a one-off lump sum payment for <strong>{cat.icon} {cat.name}</strong></p>
                <p className="text-xs text-muted-foreground">Budget: {sym}{cat.budgeted.toFixed(2)} · Spent: {sym}{spent.toFixed(2)} · Remaining: {sym}{Math.max(cat.budgeted - spent, 0).toFixed(2)}</p>
                <div className="space-y-2"><Label>Payment Amount</Label><Input type="number" step="0.01" min="0.01" value={oneOffAmount} onChange={e => setOneOffAmount(e.target.value)} placeholder="0.00" /></div>
                <div className="space-y-2"><Label>Description (optional)</Label><Input value={oneOffDesc} onChange={e => setOneOffDesc(e.target.value)} placeholder={`One-off payment - ${cat.name}`} /></div>
                <div className="space-y-2"><Label>Payment Date</Label><Input type="date" value={oneOffDate} onChange={e => setOneOffDate(e.target.value)} /></div>
                {accounts.length > 0 && (
                  <div className="space-y-2">
                    <Label>Pay From Account</Label>
                    <Select value={oneOffAccountId} onValueChange={setOneOffAccountId}>
                      <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No account</SelectItem>
                        {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name} ({sym}{a.balance.toFixed(2)})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <Button className="w-full gap-2" onClick={() => {
                  const amount = parseFloat(oneOffAmount);
                  if (!cat || isNaN(amount) || amount <= 0) return;
                  const payAccountId = oneOffAccountId && oneOffAccountId !== 'none' ? oneOffAccountId : cat.accountId;
                  addTransaction({
                    type: 'expense', amount, category: cat.name,
                    description: oneOffDesc || `One-off payment - ${cat.name}`, date: oneOffDate,
                    accountId: payAccountId && payAccountId !== 'none' ? payAccountId : undefined, currency: cat.currency,
                  });
                  if (payAccountId && payAccountId !== 'none') {
                    const acct = accounts.find(a => a.id === payAccountId);
                    if (acct) updateAccount({ ...acct, balance: acct.balance - amount });
                  }
                  toast({ title: '✅ One-off payment recorded', description: `${sym}${amount.toFixed(2)} paid for ${cat.name}` });
                  setOneOffCatId(null); setOneOffAmount(''); setOneOffAccountId(''); setOneOffDesc('');
                }} disabled={!oneOffAmount || parseFloat(oneOffAmount) <= 0}>
                  <DollarSign className="h-4 w-4" /> Record Payment
                </Button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* One-Off Payment History Dialog */}
      <Dialog open={!!oneOffHistoryCatId} onOpenChange={(v) => { if (!v) setOneOffHistoryCatId(null); }}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><History className="h-4 w-4" /> Payment History</DialogTitle></DialogHeader>
          {(() => {
            const cat = budgetCategories.find(c => c.id === oneOffHistoryCatId);
            if (!cat) return null;
            const sym = CURRENCIES.find(c => c.value === (cat.currency || 'USD'))?.symbol || '$';
            const history = transactions
              .filter(t => t.type === 'expense' && t.category === cat.name && t.description?.includes('One-off payment'))
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            return (
              <div className="space-y-3">
                <div className="flex items-center gap-2 pb-2 border-b border-border/50">
                  <span className="text-xl">{cat.icon}</span>
                  <div>
                    <p className="text-sm font-semibold">{cat.name}</p>
                    <p className="text-xs text-muted-foreground">Budget: {sym}{cat.budgeted.toFixed(2)}</p>
                  </div>
                </div>
                {history.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No one-off payments recorded yet</p>
                ) : (
                  <div className="space-y-2">
                    {history.map(t => (
                      <div key={t.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/50">
                        <div>
                          <p className="text-sm font-medium">{new Date(t.date).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                          <p className="text-[10px] text-muted-foreground">{t.description}</p>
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

      {/* Account Transactions Sheet */}
      <Sheet open={!!selectedAccount} onOpenChange={(v) => { if (!v) setSelectedAccount(null); }}>
        <SheetContent className="sm:max-w-xl w-full overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <span className="text-xl">{selectedAccount?.icon}</span>
              {selectedAccount?.name}
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4 min-w-0">{selectedAccount && <TransactionList preselectedAccountId={selectedAccount.id} />}</div>
        </SheetContent>
      </Sheet>
      <DeleteConfirmDialog
        open={budgetDeleteConfirm.isOpen}
        onOpenChange={() => budgetDeleteConfirm.cancelDelete()}
        onConfirm={() => budgetDeleteConfirm.confirmDelete((id) => {
          if (id.startsWith('acctType:')) deleteAccountType(id.replace('acctType:', ''));
          else if (id.startsWith('acct:')) deleteAccount(id.replace('acct:', ''));
          else if (id.startsWith('income:')) deleteRecurringIncome(id.replace('income:', ''));
        })}
        title="Delete Item"
        description="Are you sure you want to delete this? This action cannot be undone."
      />
    </div>
  );
}
