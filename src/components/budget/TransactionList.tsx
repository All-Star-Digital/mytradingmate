import { useBudget } from '@/context/BudgetContext';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAutoLock } from '@/hooks/useAutoLock';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Plus, Trash2, CheckCircle2, Pencil, Lock, Unlock, Search, ArrowUpDown, CalendarIcon, X, Download, ArrowRightLeft, Landmark } from 'lucide-react';
import { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { TransactionType, EXPENSE_CATEGORIES, INCOME_CATEGORIES, Currency, CURRENCIES, CURRENCY_COLORS, BillingCycle, BILLING_CYCLES } from '@/types/budget';
import PersonPicker from '@/components/budget/PersonPicker';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import SpendingBreakdownChart from '@/components/budget/SpendingBreakdownChart';

type TxMode = TransactionType | 'transfer';

interface TransactionListProps {
  preselectedAccountId?: string;
  autoOpen?: boolean;
}

type SortOption = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc' | 'category';

export default function TransactionList({ preselectedAccountId, autoOpen = false }: TransactionListProps) {
  const { transactions, addTransaction, updateTransaction, deleteTransaction, accounts, budgetCategories, addBudgetCategory, incomeCategories, addIncomeCategory, transferFunds } = useBudget();
  const { toast } = useToast();
  const txAutoLock = useAutoLock((id) => {
    const tx = transactions.find(t => t.id === id);
    if (tx && !tx.locked) updateTransaction({ ...tx, locked: true });
  });
  const deleteConfirm = useDeleteConfirm();

  const [open, setOpen] = useState(autoOpen);
  const [txMode, setTxMode] = useState<TxMode>('expense');
  const type: TransactionType = txMode === 'transfer' ? 'expense' : txMode;
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`; });
  const [filter, setFilter] = useState<'all' | TransactionType>('all');
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<BillingCycle>('monthly');
  const [personId, setPersonId] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [newCat, setNewCat] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('date-desc');
  const [filterAccountId, setFilterAccountId] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);
  // Transfer-specific state
  const [transferToAccountId, setTransferToAccountId] = useState('');
  const [receivingAmount, setReceivingAmount] = useState('');

  // Edit state
  const [editId, setEditId] = useState<string | null>(null);
  const [editType, setEditType] = useState<TransactionType>('expense');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editAccountId, setEditAccountId] = useState('');
  const [editCurrency, setEditCurrency] = useState<Currency>('USD');
  const [editPersonId, setEditPersonId] = useState('');
  const [editConfirmOpen, setEditConfirmOpen] = useState(false);

  useEffect(() => {
    if (preselectedAccountId) setAccountId(preselectedAccountId);
  }, [preselectedAccountId]);

  const defaultCategories = type === 'income' ? [...INCOME_CATEGORIES, ...incomeCategories] : [...EXPENSE_CATEGORIES];
  const budgetCatNames = budgetCategories.map(c => c.name);
  const categories = type === 'expense'
    ? [...new Set([...budgetCatNames, ...defaultCategories])]
    : [...new Set([...defaultCategories])];

  const editDefaultCategories = editType === 'income' ? [...INCOME_CATEGORIES, ...incomeCategories] : [...EXPENSE_CATEGORIES];
  const editCategories = editType === 'expense'
    ? [...new Set([...budgetCatNames, ...editDefaultCategories])]
    : [...new Set([...editDefaultCategories])];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (txMode === 'transfer') {
      if (!amount || !accountId || !transferToAccountId || accountId === transferToAccountId) return;
    } else {
      if (!amount || !category) return;
    }
    setConfirmOpen(true);
  };

  const confirmTransaction = () => {
    if (txMode === 'transfer') {
      const fromAcc = accounts.find(a => a.id === accountId);
      const toAcc = accounts.find(a => a.id === transferToAccountId);
      const fromCur = fromAcc?.currency || 'USD';
      const toCur = toAcc?.currency || 'USD';
      const converted = fromCur !== toCur && receivingAmount ? parseFloat(receivingAmount) : undefined;
      transferFunds(accountId, transferToAccountId, parseFloat(amount), description || undefined, undefined, converted, date);
    } else {
      addTransaction({ type, amount: parseFloat(amount), category, description, date, accountId: accountId || undefined, currency, personId: personId && personId !== 'none' ? personId : undefined });
      if (isRecurring && type === 'expense') {
        const existingCat = budgetCategories.find(c => c.name === category);
        if (!existingCat) {
          addBudgetCategory({ name: category, budgeted: parseFloat(amount), icon: '🔄', currency, accountId: accountId || undefined, isRecurring: true, paymentFrequency: recurringFrequency, nextPaymentDate: date, personId: personId && personId !== 'none' ? personId : undefined });
        }
      }
    }
    setAmount(''); setCategory(''); setDescription('');
    const now = new Date(); setDate(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`);
    setCurrency('USD');
    setIsRecurring(false);
    setRecurringFrequency('monthly');
    setPersonId('');
    setNewCat(''); setShowNewCat(false);
    setTransferToAccountId('');
    setReceivingAmount('');
    setTxMode('expense');
    if (!preselectedAccountId) setAccountId('');
    setConfirmOpen(false);
    setOpen(false);
  };

  const openEdit = (txId: string) => {
    const tx = transactions.find(t => t.id === txId);
    if (!tx) return;
    setEditId(txId);
    setEditType(tx.type);
    setEditAmount(tx.amount.toString());
    setEditCategory(tx.category);
    setEditDescription(tx.description);
    setEditDate(tx.date);
    setEditAccountId(tx.accountId || '');
    setEditCurrency((tx.currency || 'USD') as Currency);
    setEditPersonId(tx.personId || '');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAmount || !editCategory) return;
    setEditConfirmOpen(true);
  };

  const confirmEdit = () => {
    if (!editId) return;
    updateTransaction({
      id: editId,
      type: editType,
      amount: parseFloat(editAmount),
      category: editCategory,
      description: editDescription,
      date: editDate,
      accountId: editAccountId || undefined,
      currency: editCurrency,
      personId: editPersonId && editPersonId !== 'none' ? editPersonId : undefined,
      locked: true,
    });
    toast({ title: 'Transaction updated', description: 'Your changes have been saved.' });
    setEditConfirmOpen(false);
    setEditId(null);
  };

  const toggleLock = (txId: string) => {
    const tx = transactions.find(t => t.id === txId);
    if (!tx) return;
    const newLocked = !tx.locked;
    updateTransaction({ ...tx, locked: newLocked });
    if (!newLocked) txAutoLock.trackUnlock(txId);
    else txAutoLock.trackLock(txId);
  };

  const displayTransactions = preselectedAccountId
    ? transactions.filter(t => t.accountId === preselectedAccountId)
    : transactions;

  const filtered = useMemo(() => {
    let result = filter === 'all' ? displayTransactions : displayTransactions.filter(t => t.type === filter);
    
    // Account filter
    if (filterAccountId && filterAccountId !== 'all') {
      result = result.filter(t => t.accountId === filterAccountId);
    }

    // Search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(t =>
        t.description?.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.amount.toString().includes(q)
      );
    }

    // Date range filter — use string comparison for timezone safety
    if (dateFrom) {
      const fromStr = `${dateFrom.getFullYear()}-${String(dateFrom.getMonth() + 1).padStart(2, '0')}-${String(dateFrom.getDate()).padStart(2, '0')}`;
      result = result.filter(t => t.date >= fromStr);
    }
    if (dateTo) {
      const toStr = `${dateTo.getFullYear()}-${String(dateTo.getMonth() + 1).padStart(2, '0')}-${String(dateTo.getDate()).padStart(2, '0')}`;
      result = result.filter(t => t.date <= toStr);
    }

    // Sort
    switch (sortBy) {
      case 'date-desc': result = [...result].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()); break;
      case 'date-asc': result = [...result].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()); break;
      case 'amount-desc': result = [...result].sort((a, b) => b.amount - a.amount); break;
      case 'amount-asc': result = [...result].sort((a, b) => a.amount - b.amount); break;
      case 'category': result = [...result].sort((a, b) => a.category.localeCompare(b.category)); break;
    }

    return result;
  }, [displayTransactions, filter, filterAccountId, searchQuery, sortBy, dateFrom, dateTo]);

  // Expense data for chart — filtered by date range too
  const expenseTransactions = useMemo(() => {
    let result = (preselectedAccountId ? transactions.filter(t => t.accountId === preselectedAccountId) : transactions)
      .filter(t => t.type === 'expense');
    if (dateFrom) {
      const fromStr = `${dateFrom.getFullYear()}-${String(dateFrom.getMonth() + 1).padStart(2, '0')}-${String(dateFrom.getDate()).padStart(2, '0')}`;
      result = result.filter(t => t.date >= fromStr);
    }
    if (dateTo) {
      const toStr = `${dateTo.getFullYear()}-${String(dateTo.getMonth() + 1).padStart(2, '0')}-${String(dateTo.getDate()).padStart(2, '0')}`;
      result = result.filter(t => t.date <= toStr);
    }
    return result;
  }, [transactions, preselectedAccountId, dateFrom, dateTo]);

  return (
    <div className="space-y-4">
      {/* Spending Breakdown Chart */}
      {expenseTransactions.length > 0 && (
        <SpendingBreakdownChart expenses={expenseTransactions} />
      )}

      <div className="flex items-center justify-between">
        <div className="flex gap-2 items-center">
          {(['all', 'income', 'expense'] as const).map(f => (
            <Button key={f} variant={filter === f ? 'default' : 'outline'} size="sm" onClick={() => setFilter(f)} className="capitalize">{f}</Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={filtered.length === 0}
            onClick={() => {
              const headers = ['Date', 'Type', 'Category', 'Description', 'Amount', 'Currency', 'Account'];
              const rows = filtered.map(t => {
                const acc = accounts.find(a => a.id === t.accountId);
                return [
                  t.date,
                  t.type,
                  t.category,
                  `"${(t.description || '').replace(/"/g, '""')}"`,
                  t.amount.toFixed(2),
                  t.currency || 'USD',
                  acc ? `"${acc.name}"` : '',
                ].join(',');
              });
              const csv = [headers.join(','), ...rows].join('\n');
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
              const link = document.createElement('a');
              link.href = URL.createObjectURL(blob);
              link.setAttribute('download', `transactions-${new Date().toISOString().slice(0, 10)}.csv`);
              document.body.appendChild(link);
              link.click();
              link.remove();
              toast({ title: 'Exported', description: `${filtered.length} transactions exported to CSV.` });
            }}
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </Button>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5"><Plus className="h-3.5 w-3.5" /> Transaction</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Transaction</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <Button type="button" variant={txMode === 'income' ? 'default' : 'outline'} onClick={() => { setTxMode('income'); setCategory(''); }}>Income</Button>
                <Button type="button" variant={txMode === 'expense' ? 'default' : 'outline'} onClick={() => { setTxMode('expense'); setCategory(''); }}>Expense</Button>
                <Button type="button" variant={txMode === 'transfer' ? 'default' : 'outline'} className="gap-1" onClick={() => { setTxMode('transfer'); setCategory('Transfer'); }}><ArrowRightLeft className="h-3.5 w-3.5" /> Transfer</Button>
              </div>
              <div className="space-y-2">
                <Label>Amount</Label>
                <div className="flex gap-2">
                  <Input type="number" step="0.01" min="0" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} required className="flex-1" />
                  {txMode !== 'transfer' && (
                    <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                      <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                </div>
              </div>

              {txMode === 'transfer' ? (
                <>
                  <div className="space-y-2">
                    <Label>From Account</Label>
                    <Select value={accountId} onValueChange={setAccountId}>
                      <SelectTrigger><SelectValue placeholder="Select source account" /></SelectTrigger>
                      <SelectContent>
                        {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name} ({CURRENCIES.find(c => c.value === (a.currency || 'USD'))?.symbol}{a.balance.toFixed(2)})</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>To Account</Label>
                    <Select value={transferToAccountId} onValueChange={setTransferToAccountId}>
                      <SelectTrigger><SelectValue placeholder="Select destination account" /></SelectTrigger>
                      <SelectContent>
                        {accounts.filter(a => a.id !== accountId).map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {(() => {
                    const fromAcc = accounts.find(a => a.id === accountId);
                    const toAcc = accounts.find(a => a.id === transferToAccountId);
                    const fromCur = fromAcc?.currency || 'USD';
                    const toCur = toAcc?.currency || 'USD';
                    if (fromCur !== toCur && accountId && transferToAccountId) {
                      const toCurSym = CURRENCIES.find(c => c.value === toCur)?.symbol || toCur;
                      return (
                        <div className="space-y-2">
                          <Label>Receiving Amount ({toCurSym} {toCur})</Label>
                          <Input type="number" step="0.01" min="0" placeholder={`Amount in ${toCur}`} value={receivingAmount} onChange={e => setReceivingAmount(e.target.value)} required />
                          <p className="text-xs text-muted-foreground">Enter the exact amount the destination account will receive</p>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  <div className="space-y-2">
                    <Label>Description (optional)</Label>
                    <Input placeholder="e.g. Savings top-up" value={description} onChange={e => setDescription(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
                  </div>
                  {(() => {
                    const fromAcc = accounts.find(a => a.id === accountId);
                    const toAcc = accounts.find(a => a.id === transferToAccountId);
                    const fromCur = fromAcc?.currency || 'USD';
                    const toCur = toAcc?.currency || 'USD';
                    const needsReceiving = fromCur !== toCur && accountId && transferToAccountId;
                    return (
                      <Button type="submit" className="w-full gap-2" disabled={!amount || !accountId || !transferToAccountId || accountId === transferToAccountId || (needsReceiving && !receivingAmount)}>
                        <ArrowRightLeft className="h-4 w-4" /> Review Transfer
                      </Button>
                    );
                  })()}
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Category</Label>
                      <Button type="button" variant="ghost" size="sm" className="h-6 text-xs gap-1" onClick={() => setShowNewCat(!showNewCat)}><Plus className="h-3 w-3" /> Add</Button>
                    </div>
                    {showNewCat && (
                      <div className="flex gap-2">
                        <Input value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="New category name" className="flex-1" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (newCat.trim()) { if (type === 'income') addIncomeCategory(newCat.trim()); else addBudgetCategory({ name: newCat.trim(), budgeted: 0, icon: '📁' }); setCategory(newCat.trim()); setNewCat(''); setShowNewCat(false); } } }} />
                        <Button type="button" size="sm" disabled={!newCat.trim()} onClick={() => { if (newCat.trim()) { if (type === 'income') addIncomeCategory(newCat.trim()); else addBudgetCategory({ name: newCat.trim(), budgeted: 0, icon: '📁' }); setCategory(newCat.trim()); setNewCat(''); setShowNewCat(false); } }}>Add</Button>
                      </div>
                    )}
                    <Select value={category} onValueChange={setCategory}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {categories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Input placeholder="What was this for?" value={description} onChange={e => setDescription(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Date</Label>
                    <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
                  </div>
                  <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
                    <Checkbox id="tx-recurring" checked={isRecurring} onCheckedChange={(v) => setIsRecurring(v === true)} />
                    <label htmlFor="tx-recurring" className="text-sm font-medium leading-none cursor-pointer">Recurring payment</label>
                  </div>
                  {isRecurring && (
                    <div className="space-y-2">
                      <Label>Frequency</Label>
                      <Select value={recurringFrequency} onValueChange={(v) => setRecurringFrequency(v as BillingCycle)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  )}
                  <PersonPicker value={personId} onChange={setPersonId} />
                  {!preselectedAccountId && (
                    <div className="space-y-2">
                      <Label>Account (optional)</Label>
                      <Select value={accountId} onValueChange={setAccountId}>
                        <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                        <SelectContent>
                          {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <Button type="submit" className="w-full">Review Transaction</Button>
                </>
              )}
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search & Sort Bar */}
      <div className="space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search transactions..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-8 h-9 text-sm"
            />
          </div>
          <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
            <SelectTrigger className="w-[140px] h-9">
              <ArrowUpDown className="h-3.5 w-3.5 mr-1.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date-desc">Newest First</SelectItem>
              <SelectItem value="date-asc">Oldest First</SelectItem>
              <SelectItem value="amount-desc">Highest Amount</SelectItem>
              <SelectItem value="amount-asc">Lowest Amount</SelectItem>
              <SelectItem value="category">Category A-Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Date Range Filter */}
        <div className="flex items-center gap-2 flex-wrap">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 gap-1.5 text-xs", !dateFrom && "text-muted-foreground")}>
                <CalendarIcon className="h-3 w-3" />
                {dateFrom ? format(dateFrom, 'dd MMM yyyy') : 'From date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-[60]" align="start">
              <Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} initialFocus captionLayout="dropdown-buttons" fromYear={2020} toYear={2030} className={cn("p-3 pointer-events-auto")} />
            </PopoverContent>
          </Popover>
          <span className="text-xs text-muted-foreground">→</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-8 gap-1.5 text-xs", !dateTo && "text-muted-foreground")}>
                <CalendarIcon className="h-3 w-3" />
                {dateTo ? format(dateTo, 'dd MMM yyyy') : 'To date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-[60]" align="start">
              <Calendar mode="single" selected={dateTo} onSelect={setDateTo} initialFocus captionLayout="dropdown-buttons" fromYear={2020} toYear={2030} className={cn("p-3 pointer-events-auto")} />
            </PopoverContent>
          </Popover>
          {(dateFrom || dateTo) && (
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs gap-1 text-muted-foreground" onClick={() => { setDateFrom(undefined); setDateTo(undefined); }}>
              <X className="h-3 w-3" /> Clear
            </Button>
          )}

          {/* Bank Account Filter */}
          {!preselectedAccountId && accounts.length > 0 && (
            <Select value={filterAccountId} onValueChange={setFilterAccountId}>
              <SelectTrigger className="h-8 w-[160px] text-xs">
                <Landmark className="h-3 w-3 mr-1.5 shrink-0" />
                <SelectValue placeholder="All accounts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Accounts</SelectItem>
                {accounts.map(a => (
                  <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {filterAccountId !== 'all' && (
            <Button variant="ghost" size="sm" className="h-8 px-2 text-xs gap-1 text-muted-foreground" onClick={() => setFilterAccountId('all')}>
              <X className="h-3 w-3" /> Clear
            </Button>
          )}

          {/* Quick month presets */}
          <div className="flex gap-1 ml-auto">
            {(() => {
              const now = new Date();
              const presets = [
                { label: 'This Month', from: new Date(now.getFullYear(), now.getMonth(), 1), to: new Date(now.getFullYear(), now.getMonth() + 1, 0) },
                { label: 'Last Month', from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 0) },
                { label: 'Last 3 Months', from: new Date(now.getFullYear(), now.getMonth() - 2, 1), to: now },
              ];
              return presets.map(p => (
                <Button
                  key={p.label}
                  variant="outline"
                  size="sm"
                  className="h-7 text-[10px] px-2"
                  onClick={() => { setDateFrom(p.from); setDateTo(p.to); }}
                >
                  {p.label}
                </Button>
              ));
            })()}
          </div>
        </div>
      </div>

      {/* New Transaction Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{txMode === 'transfer' ? 'Confirm Transfer' : 'Confirm Transaction'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-muted/50 space-y-2">
              {txMode === 'transfer' ? (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Type</span>
                    <span className="font-medium text-[hsl(270,60%,65%)]">Account Transfer</span>
                  </div>
                  {(() => {
                    const fromAcc = accounts.find(a => a.id === accountId);
                    const toAcc = accounts.find(a => a.id === transferToAccountId);
                    const fromCur = fromAcc?.currency || 'USD';
                    const toCur = toAcc?.currency || 'USD';
                    const fromSym = CURRENCIES.find(c => c.value === fromCur)?.symbol || '$';
                    const toSym = CURRENCIES.find(c => c.value === toCur)?.symbol || '$';
                    const isCrossCurrency = fromCur !== toCur;
                    return (
                      <>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Sending</span>
                          <span className="font-mono font-semibold">{fromSym}{amount} {fromCur}</span>
                        </div>
                        {isCrossCurrency && receivingAmount && (
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">Receiving</span>
                            <span className="font-mono font-semibold">{toSym}{receivingAmount} {toCur}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">From</span>
                          <span>{fromAcc ? `${fromAcc.icon} ${fromAcc.name}` : ''}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">To</span>
                          <span>{toAcc ? `${toAcc.icon} ${toAcc.name}` : ''}</span>
                        </div>
                      </>
                    );
                  })()}
                  {description && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Description</span>
                      <span>{description}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Date</span>
                    <span>{date}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Type</span>
                    <span className={`font-medium capitalize ${type === 'income' ? 'text-profit' : 'text-loss'}`}>{type}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-mono font-semibold">{CURRENCIES.find(c => c.value === currency)?.symbol}{amount}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Category</span>
                    <span>{category}</span>
                  </div>
                  {description && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Description</span>
                      <span>{description}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Date</span>
                    <span>{date}</span>
                  </div>
                  {isRecurring && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Recurring</span>
                      <span>{BILLING_CYCLES.find(b => b.value === recurringFrequency)?.label}</span>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 gap-2" onClick={confirmTransaction}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
              <Button variant="outline" className="flex-1 gap-2" onClick={() => setConfirmOpen(false)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Transaction Dialog */}
      <Dialog open={!!editId} onOpenChange={(v) => { if (!v) setEditId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Transaction</DialogTitle></DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={editType === 'income' ? 'default' : 'outline'} onClick={() => { setEditType('income'); setEditCategory(''); }}>Income</Button>
              <Button type="button" variant={editType === 'expense' ? 'default' : 'outline'} onClick={() => { setEditType('expense'); setEditCategory(''); }}>Expense</Button>
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <div className="flex gap-2">
                <Input type="number" step="0.01" min="0" placeholder="0.00" value={editAmount} onChange={e => setEditAmount(e.target.value)} required className="flex-1" />
                <Select value={editCurrency} onValueChange={(v) => setEditCurrency(v as Currency)}>
                  <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                  <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={editCategory} onValueChange={setEditCategory}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {editCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="What was this for?" value={editDescription} onChange={e => setEditDescription(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} />
            </div>
            <PersonPicker value={editPersonId} onChange={setEditPersonId} />
            {!preselectedAccountId && (
              <div className="space-y-2">
                <Label>Account (optional)</Label>
                <Select value={editAccountId} onValueChange={setEditAccountId}>
                  <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                  <SelectContent>
                    {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <Button type="submit" className="w-full">Review Changes</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Confirmation Dialog */}
      <Dialog open={editConfirmOpen} onOpenChange={setEditConfirmOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm Changes</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-muted/50 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Type</span>
                <span className={`font-medium capitalize ${editType === 'income' ? 'text-profit' : 'text-loss'}`}>{editType}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-mono font-semibold">{CURRENCIES.find(c => c.value === editCurrency)?.symbol}{editAmount}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Category</span>
                <span>{editCategory}</span>
              </div>
              {editDescription && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Description</span>
                  <span>{editDescription}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Date</span>
                <span>{editDate}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1 gap-2" onClick={confirmEdit}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
              <Button variant="outline" className="flex-1 gap-2" onClick={() => setEditConfirmOpen(false)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <DeleteConfirmDialog
        open={deleteConfirm.isOpen}
        onOpenChange={(v) => { if (!v) deleteConfirm.cancelDelete(); }}
        onConfirm={() => deleteConfirm.confirmDelete(deleteTransaction)}
        title="Delete Transaction"
        description="Are you sure you want to delete this transaction? This cannot be undone."
      />

      <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm overflow-hidden">
        <CardContent className="pt-4 px-2 sm:px-6">
          <ScrollArea className="h-[500px]">
            <div className="space-y-1 pr-4">
              {filtered.map(t => {
                const isLocked = t.locked !== false;
                const txIsTransfer = t.category.toLowerCase() === 'transfer' || t.description?.toLowerCase().startsWith('transfer from') || t.description?.toLowerCase().startsWith('transfer to');
                const symbol = CURRENCIES.find(c => c.value === (t.currency || 'USD'))?.symbol || '$';
                return (
                  <div key={t.id} className={`flex items-center gap-3 py-3 px-2 rounded-lg hover:bg-muted/50 transition-colors group ${txIsTransfer ? 'border-l-2 border-l-[hsl(270,60%,55%)]' : ''} ${t.confirmed ? 'opacity-70' : ''}`}>
                    <Checkbox
                      checked={t.confirmed ?? false}
                      onCheckedChange={(checked) => {
                        updateTransaction({ ...t, confirmed: checked === true });
                      }}
                      className="shrink-0"
                      title="Confirm transaction"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className={`text-sm font-medium truncate ${t.confirmed ? 'line-through text-muted-foreground' : ''} ${txIsTransfer ? 'text-[hsl(270,60%,65%)]' : ''}`}>{t.description || t.category}</p>
                        {t.confirmed && <span title="Reconciled"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" /></span>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{t.category} · {t.date}</p>
                    </div>
                    <span className={`font-mono text-sm font-semibold whitespace-nowrap shrink-0 ${txIsTransfer ? 'text-[hsl(270,60%,65%)]' : t.type === 'income' ? 'text-profit' : 'text-loss'} ${!txIsTransfer ? (CURRENCY_COLORS[t.currency || 'USD'] || '') : ''}`}>
                      {t.type === 'income' ? '+' : '-'}{symbol}{t.amount.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        onClick={() => toggleLock(t.id)}
                        title={isLocked ? 'Unlock to edit' : 'Lock'}
                      >
                        {isLocked ? <Lock className="h-3.5 w-3.5 text-muted-foreground" /> : <Unlock className="h-3.5 w-3.5 text-primary" />}
                      </Button>
                      {!isLocked && (
                        <>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-primary shrink-0" onClick={() => openEdit(t.id)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0" onClick={() => deleteConfirm.requestDelete(t.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {filtered.length === 0 && <p className="text-muted-foreground text-center py-12">{searchQuery ? 'No matching transactions' : 'No transactions found'}</p>}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
