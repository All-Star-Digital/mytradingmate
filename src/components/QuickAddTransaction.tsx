import { useState } from 'react';
import { Plus, X, ArrowUpCircle, ArrowDownCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { BudgetProvider, useBudget } from '@/context/BudgetContext';
import { useToast } from '@/hooks/use-toast';
import { CURRENCIES, EXPENSE_CATEGORIES, INCOME_CATEGORIES, Currency } from '@/types/budget';
import { convertCurrency } from '@/lib/currencyConversion';
import { cn } from '@/lib/utils';

function QuickAddForm({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { accounts, addTransaction, updateAccount, budgetCategories } = useBudget();
  const { toast } = useToast();

  const [txType, setTxType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [accountId, setAccountId] = useState('');
  const [currency, setCurrency] = useState<Currency>('USD');

  const categories = txType === 'income'
    ? [...INCOME_CATEGORIES]
    : [...new Set([...budgetCategories.map(c => c.name), ...EXPENSE_CATEGORIES])];

  const reset = () => {
    setTxType('expense');
    setAmount('');
    setCategory('');
    setDescription('');
    setDate(new Date().toISOString().slice(0, 10));
    setAccountId('');
    setCurrency('USD');
  };

  const handleSubmit = async () => {
    if (!amount || !category) return;
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) return;

    addTransaction({ type: txType, amount: amt, category, description, date, accountId: accountId || undefined, currency });

    if (accountId) {
      const acct = accounts.find(a => a.id === accountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const deductAmount = acctCur !== currency ? await convertCurrency(amt, currency, acctCur) : amt;
        updateAccount({ ...acct, balance: txType === 'income' ? acct.balance + deductAmount : acct.balance - deductAmount });
      }
    }

    const sym = CURRENCIES.find(c => c.value === currency)?.symbol || '$';
    toast({
      title: txType === 'income' ? '💰 Income recorded' : '💸 Expense recorded',
      description: `${sym}${amt.toFixed(2)} ${category}`,
    });

    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-[95vw] sm:max-w-md mx-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">⚡ Quick Transaction</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Type toggle */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={txType === 'expense' ? 'default' : 'outline'}
              className={cn("h-12 text-base gap-2", txType === 'expense' && "bg-destructive text-destructive-foreground hover:bg-destructive/90")}
              onClick={() => setTxType('expense')}
            >
              <ArrowDownCircle className="h-5 w-5" /> Expense
            </Button>
            <Button
              type="button"
              variant={txType === 'income' ? 'default' : 'outline'}
              className={cn("h-12 text-base gap-2", txType === 'income' && "bg-profit text-white hover:bg-profit/90")}
              onClick={() => setTxType('income')}
            >
              <ArrowUpCircle className="h-5 w-5" /> Income
            </Button>
          </div>

          {/* Amount - big input */}
          <div>
            <Label className="text-sm text-muted-foreground">Amount</Label>
            <div className="flex gap-2 mt-1">
              <Select value={currency} onValueChange={(v) => setCurrency(v as Currency)}>
                <SelectTrigger className="w-24 h-12">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.symbol} {c.value}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                className="h-12 text-2xl font-mono flex-1"
                autoFocus
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <Label className="text-sm text-muted-foreground">Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-11 mt-1">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map(c => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Account */}
          {accounts.length > 0 && (
            <div>
              <Label className="text-sm text-muted-foreground">Bank Account</Label>
              <Select value={accountId} onValueChange={setAccountId}>
                <SelectTrigger className="h-11 mt-1">
                  <SelectValue placeholder="No account (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No account</SelectItem>
                  {accounts.map(a => (
                    <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Description */}
          <div>
            <Label className="text-sm text-muted-foreground">Description (optional)</Label>
            <Input
              placeholder="What was it for?"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="h-11 mt-1"
            />
          </div>

          {/* Date */}
          <div>
            <Label className="text-sm text-muted-foreground">Date</Label>
            <Input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="h-11 mt-1"
            />
          </div>

          {/* Submit */}
          <Button
            onClick={handleSubmit}
            disabled={!amount || !category}
            className={cn(
              "w-full h-14 text-lg font-semibold",
              txType === 'expense' ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground" : "bg-profit hover:bg-profit/90 text-white"
            )}
          >
            {txType === 'income' ? '💰 Record Income' : '💸 Record Expense'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function QuickAddTransaction() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Floating Action Button */}
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-50 h-16 w-16 rounded-full bg-primary text-primary-foreground shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all duration-200 flex items-center justify-center lg:bottom-8 lg:right-8 animate-pulse-glow ring-4 ring-primary/20"
        aria-label="Quick add transaction"
      >
        <Plus className="h-8 w-8" strokeWidth={2.5} />
      </button>

      {/* Dialog wrapped in BudgetProvider */}
      {open && (
        <BudgetProvider>
          <QuickAddForm open={open} onOpenChange={setOpen} />
        </BudgetProvider>
      )}
    </>
  );
}
