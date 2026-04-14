import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Pencil, Calendar } from 'lucide-react';
import { BillingCycle, BILLING_CYCLES, DebtPriority, DEBT_PRIORITIES, DebtStatus, DEBT_STATUSES, CURRENCY_COLORS } from '@/types/budget';
import { useToast } from '@/hooks/use-toast';

const formatCurrencyAmount = (n: number, cur: string = 'USD') => {
  const symbols: Record<string, string> = { USD: '$', EUR: '€', GBP: '£', AUD: 'A$', NZD: 'NZ$', ZAR: 'R', CAD: 'C$', JPY: '¥', CHF: 'CHF', SGD: 'S$' };
  const sym = symbols[cur] || '$';
  return `${sym}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const freqSuffix = (f: BillingCycle) => ({ weekly: '/wk', biweekly: '/2wk', monthly: '/mo', quarterly: '/qtr', yearly: '/yr' }[f] || '/mo');

interface DebtInlineEditProps {
  debt: {
    id: string;
    name: string;
    balance: number;
    minimumPayment: number;
    interestRate: number;
    currency?: string;
    paymentFrequency?: string;
    nextPaymentDate?: string;
    priority?: string;
    accountId?: string;
    locked?: boolean;
    status?: string;
  };
  startingBalance: number;
  accounts: { id: string; name: string; icon: string }[];
  onSave: (data: {
    balance: number;
    interestRate: number;
    minimumPayment: number;
    paymentFrequency: BillingCycle;
    nextPaymentDate?: string;
    priority: DebtPriority;
    accountId?: string;
    status: DebtStatus;
  }) => void;
}

export default function DebtInlineEdit({ debt, startingBalance, accounts, onSave }: DebtInlineEditProps) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [balance, setBalance] = useState('');
  const [rate, setRate] = useState('');
  const [minPayment, setMinPayment] = useState('');
  const [frequency, setFrequency] = useState<BillingCycle>('monthly');
  const [nextDate, setNextDate] = useState('');
  const [priority, setPriority] = useState<DebtPriority>('medium');
  const [accountId, setAccountId] = useState('');
  const [status, setStatus] = useState<DebtStatus>('active');

  const startEdit = () => {
    setBalance(String(debt.balance));
    setRate(String(debt.interestRate));
    setMinPayment(String(debt.minimumPayment));
    setFrequency((debt.paymentFrequency || 'monthly') as BillingCycle);
    setNextDate(debt.nextPaymentDate || '');
    setPriority((debt.priority || 'medium') as DebtPriority);
    setAccountId(debt.accountId || '');
    setStatus((debt.status || 'active') as DebtStatus);
    setIsEditing(true);
  };

  const save = () => {
    const newBalance = parseFloat(balance);
    const newRate = parseFloat(rate);
    const newMin = parseFloat(minPayment);
    if (isNaN(newBalance) || isNaN(newRate) || isNaN(newMin)) return;
    onSave({
      balance: newBalance,
      interestRate: newRate,
      minimumPayment: newMin,
      paymentFrequency: frequency,
      nextPaymentDate: nextDate || undefined,
      priority,
      accountId: accountId && accountId !== 'none' ? accountId : undefined,
      status,
    });
    setIsEditing(false);
    toast({ title: '✅ Debt updated', description: `${debt.name} details have been updated.` });
  };

  const cancel = () => setIsEditing(false);

  const freqLabel = BILLING_CYCLES.find(b => b.value === (debt.paymentFrequency || 'monthly'))?.label || 'Monthly';
  const linkedAccount = debt.accountId ? accounts.find(a => a.id === debt.accountId) : null;
  const cur = debt.currency || 'USD';

  return (
    <div onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      {!debt.locked && (
        <div className="flex justify-end mb-2">
          {isEditing ? (
            <div className="flex gap-2">
              <Button size="sm" variant="default" className="h-7 text-xs gap-1" onClick={save}><CheckCircle2 className="h-3 w-3" /> Save</Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={cancel}>Cancel</Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" className="h-7 text-xs gap-1" onClick={startEdit}><Pencil className="h-3 w-3" /> Edit Details</Button>
          )}
        </div>
      )}

      {isEditing ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Starting Balance</p>
              <p className="text-sm font-bold font-mono text-foreground">{formatCurrencyAmount(startingBalance, cur)}</p>
              <p className="text-[9px] text-muted-foreground mt-0.5">Auto-calculated</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Current Balance</p>
              <input
                type="text"
                inputMode="decimal"
                className="flex h-7 w-full rounded-md border border-input bg-background px-2 py-1 text-sm font-mono ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={balance}
                onChange={e => setBalance(e.target.value)}
              />
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Min Payment</p>
              <input
                type="text"
                inputMode="decimal"
                className="flex h-7 w-full rounded-md border border-input bg-background px-2 py-1 text-sm font-mono ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={minPayment}
                onChange={e => setMinPayment(e.target.value)}
              />
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Interest Rate (%)</p>
              <input
                type="text"
                inputMode="decimal"
                className="flex h-7 w-full rounded-md border border-input bg-background px-2 py-1 text-sm font-mono ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={rate}
                onChange={e => setRate(e.target.value)}
              />
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Priority</p>
              <Select value={priority} onValueChange={(v) => setPriority(v as DebtPriority)}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{DEBT_PRIORITIES.map(p => <SelectItem key={p.value} value={p.value}><span className={p.color}>{p.label}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Frequency</p>
              <Select value={frequency} onValueChange={(v) => setFrequency(v as BillingCycle)}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Next Payment Date</p>
              <input
                type="date"
                className="flex h-7 w-full rounded-md border border-input bg-background px-2 py-1 text-xs ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                value={nextDate}
                onChange={e => setNextDate(e.target.value)}
              />
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Linked Account</p>
              <Select value={accountId || 'none'} onValueChange={setAccountId}>
                <SelectTrigger className="h-7 text-xs"><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No account</SelectItem>
                  {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="bg-muted/50 rounded-lg p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Status</p>
              <Select value={status} onValueChange={(v) => setStatus(v as DebtStatus)}>
                <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>{DEBT_STATUSES.map(s => <SelectItem key={s.value} value={s.value}><span className={s.color}>{s.icon} {s.label}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Starting Balance</p>
              <p className="text-sm font-bold font-mono text-foreground">{formatCurrencyAmount(startingBalance, cur)}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Current Balance</p>
              <p className="text-sm font-bold font-mono text-loss">{formatCurrencyAmount(debt.balance, cur)}</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Next Payment</p>
              <p className="text-sm font-bold font-mono">{formatCurrencyAmount(Math.min(debt.minimumPayment, debt.balance), cur)}{freqSuffix((debt.paymentFrequency || 'monthly') as BillingCycle)}</p>
              {debt.balance < debt.minimumPayment && <p className="text-[9px] text-profit mt-0.5">Capped at remaining balance</p>}
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Interest Rate</p>
              <p className="text-sm font-bold font-mono">{debt.interestRate}%</p>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Priority</p>
              <p className={`text-sm font-bold ${DEBT_PRIORITIES.find(p => p.value === (debt.priority || 'medium'))?.color}`}>{DEBT_PRIORITIES.find(p => p.value === (debt.priority || 'medium'))?.label}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Frequency</p>
              <p className="text-sm font-medium">{freqLabel}</p>
            </div>
            {debt.nextPaymentDate && (
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Next Payment</p>
                <p className="text-sm font-medium flex items-center gap-1"><Calendar className="h-3 w-3" />{debt.nextPaymentDate}</p>
              </div>
            )}
            {linkedAccount && (
              <div className="bg-muted/50 rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Linked Account</p>
                <p className="text-sm font-medium">{linkedAccount.icon} {linkedAccount.name}</p>
              </div>
            )}
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Status</p>
              <p className={`text-sm font-bold ${DEBT_STATUSES.find(s => s.value === (debt.status || 'active'))?.color}`}>{DEBT_STATUSES.find(s => s.value === (debt.status || 'active'))?.icon} {DEBT_STATUSES.find(s => s.value === (debt.status || 'active'))?.label}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
