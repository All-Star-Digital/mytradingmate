import { useState, useRef, useCallback } from 'react';
import { Plus, CheckCircle2, Pencil, ArrowRightLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { BudgetProvider, useBudget } from '@/context/BudgetContext';
import { useToast } from '@/hooks/use-toast';
import { CURRENCIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, Currency, CURRENCY_COLORS, BillingCycle, BILLING_CYCLES, TransactionType } from '@/types/budget';
import PersonPicker from '@/components/budget/PersonPicker';
import { cn } from '@/lib/utils';

type TxMode = TransactionType | 'transfer';

function QuickAddForm({ open, onOpenChange, initialType = 'expense' }: { open: boolean; onOpenChange: (v: boolean) => void; initialType?: TransactionType }) {
  const { accounts, addTransaction, budgetCategories, addBudgetCategory, incomeCategories, addIncomeCategory, transferFunds } = useBudget();
  const { toast } = useToast();

  const [txMode, setTxMode] = useState<TxMode>(initialType);
  const type: TransactionType = txMode === 'transfer' ? 'expense' : txMode;
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<BillingCycle>('monthly');
  const [personId, setPersonId] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [newCat, setNewCat] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [transferToAccountId, setTransferToAccountId] = useState('');
  const [receivingAmount, setReceivingAmount] = useState('');

  const defaultCategories = type === 'income' ? [...INCOME_CATEGORIES, ...incomeCategories] : [...EXPENSE_CATEGORIES];
  const budgetCatNames = budgetCategories.map(c => c.name);
  const categories = type === 'expense'
    ? [...new Set([...budgetCatNames, ...defaultCategories])]
    : [...new Set([...defaultCategories])];

  const reset = () => {
    setTxMode('expense');
    setAmount('');
    setCategory('');
    setDescription('');
    setDate(new Date().toISOString().slice(0, 10));
    setAccountId('');
    setCurrency('USD');
    setIsRecurring(false);
    setRecurringFrequency('monthly');
    setPersonId('');
    setNewCat('');
    setShowNewCat(false);
    setTransferToAccountId('');
    setReceivingAmount('');
  };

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
      const sym = CURRENCIES.find(c => c.value === fromCur)?.symbol || '$';
      toast({
        title: '🔄 Transfer completed',
        description: `${sym}${parseFloat(amount).toFixed(2)} → ${toAcc?.name || 'account'}`,
      });
    } else {
      addTransaction({
        type,
        amount: parseFloat(amount),
        category,
        description,
        date,
        accountId: accountId || undefined,
        currency,
        personId: personId && personId !== 'none' ? personId : undefined,
      });

      if (isRecurring && type === 'expense') {
        const existingCat = budgetCategories.find(c => c.name === category);
        if (!existingCat) {
          addBudgetCategory({
            name: category,
            budgeted: parseFloat(amount),
            icon: '🔄',
            currency,
            accountId: accountId || undefined,
            isRecurring: true,
            paymentFrequency: recurringFrequency,
            nextPaymentDate: date,
            personId: personId && personId !== 'none' ? personId : undefined,
          });
        }
      }

      const sym = CURRENCIES.find(c => c.value === currency)?.symbol || '$';
      toast({
        title: type === 'income' ? '💰 Income recorded' : '💸 Expense recorded',
        description: `${sym}${parseFloat(amount).toFixed(2)} ${category}`,
      });
    }

    reset();
    setConfirmOpen(false);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
        <DialogContent className="max-w-[95vw] sm:max-w-md mx-auto max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl">⚡ Quick Transaction</DialogTitle>
          </DialogHeader>
           <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <Button type="button" variant={txMode === 'income' ? 'default' : 'outline'} onClick={() => { setTxMode('income'); setCategory(''); }}>Income</Button>
              <Button type="button" variant={txMode === 'expense' ? 'default' : 'outline'} onClick={() => { setTxMode('expense'); setCategory(''); }}>Expense</Button>
              <Button type="button" variant={txMode === 'transfer' ? 'default' : 'outline'} className="gap-1" onClick={() => { setTxMode('transfer'); setCategory('Transfer'); }}><ArrowRightLeft className="h-3.5 w-3.5" /> Transfer</Button>
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <div className="flex gap-2">
                <Input type="number" step="0.01" min="0" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} required className="flex-1" autoFocus />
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
                  <Checkbox id="fab-recurring" checked={isRecurring} onCheckedChange={(v) => setIsRecurring(v === true)} />
                  <label htmlFor="fab-recurring" className="text-sm font-medium leading-none cursor-pointer">Recurring payment</label>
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
                <div className="space-y-2">
                  <Label>Account (optional)</Label>
                  <Select value={accountId} onValueChange={setAccountId}>
                    <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                    <SelectContent>
                      {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" className="w-full">Review Transaction</Button>
              </>
            )}
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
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
    </>
  );
}

export default function QuickAddTransaction({ hidden = false, onNavigateToTradeLog }: { hidden?: boolean; onNavigateToTradeLog?: () => void }) {
  const [open, setOpen] = useState(false);
  const [initialType, setInitialType] = useState<TransactionType>('expense');
  const [tapped, setTapped] = useState(() => localStorage.getItem('fab-tapped') === '1');
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didLongPress = useRef(false);

  // Read FAB action preference
  const getFabAction = useCallback(() => {
    try {
      const keys = Object.keys(localStorage);
      const fabKey = keys.find(k => k.startsWith('fab-action-'));
      if (fabKey) return localStorage.getItem(fabKey) as 'budget' | 'trade-log' | null;
    } catch {}
    return null;
  }, []);

  const markTapped = useCallback(() => {
    if (!tapped) {
      setTapped(true);
      localStorage.setItem('fab-tapped', '1');
    }
  }, [tapped]);

  const handlePointerDown = () => {
    didLongPress.current = false;
    longPressTimer.current = setTimeout(() => {
      didLongPress.current = true;
      markTapped();
      const action = getFabAction();
      if (action === 'trade-log' && onNavigateToTradeLog) {
        onNavigateToTradeLog();
      } else {
        setInitialType('income');
        setOpen(true);
      }
    }, 500);
  };

  const handlePointerUp = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleClick = () => {
    if (didLongPress.current) return;
    markTapped();
    const action = getFabAction();
    if (action === 'trade-log' && onNavigateToTradeLog) {
      onNavigateToTradeLog();
    } else {
      setInitialType('expense');
      setOpen(true);
    }
  };

  if (hidden) return null;

  return (
    <>
      <button
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`fixed bottom-6 right-6 z-50 h-16 w-16 rounded-full bg-primary text-primary-foreground shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center lg:bottom-8 lg:right-8 select-none ${tapped ? '' : 'animate-pulse-glow ring-4 ring-primary/20'}`}
        aria-label="Quick add — long press for alternative action"
      >
        <Plus className="h-8 w-8" strokeWidth={2.5} />
      </button>

      {open && (
        <BudgetProvider>
          <QuickAddForm open={open} onOpenChange={setOpen} initialType={initialType} />
        </BudgetProvider>
      )}
    </>
  );
}
