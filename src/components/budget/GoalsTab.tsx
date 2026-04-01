import { useBudget } from '@/context/BudgetContext';
import { useAutoLock } from '@/hooks/useAutoLock';
import { convertCurrency } from '@/lib/currencyConversion';
import { GOAL_SUGGESTIONS, FinancialGoal, Currency, CURRENCIES, CURRENCY_COLORS, BillingCycle, BILLING_CYCLES } from '@/types/budget';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Plus, Trash2, Pencil, Target, DollarSign, Lightbulb, Lock, Unlock, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';

const formatCurrencyAmount = (n: number, cur: Currency = 'USD') => {
  const sym = CURRENCIES.find(c => c.value === cur)?.symbol || '$';
  return `${sym}${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const COLORS = [
  'hsl(160, 60%, 36%)', 'hsl(200, 70%, 50%)', 'hsl(36, 90%, 55%)',
  'hsl(280, 60%, 55%)', 'hsl(340, 65%, 55%)', 'hsl(15, 80%, 55%)',
  'hsl(220, 60%, 50%)', 'hsl(142, 60%, 40%)',
];

export default function GoalsTab() {
  const { goals, addGoal, updateGoal, deleteGoal, addTransaction, addBudgetCategory, budgetCategories, accounts, updateAccount } = useBudget();
  const goalAutoLock = useAutoLock((id) => { const goal = goals.find(g => g.id === id); if (goal && !goal.locked) updateGoal({ ...goal, locked: true }); });
  const goalDeleteConfirm = useDeleteConfirm();
  const displayName = useDisplayName();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🎯');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [goalCurrency, setGoalCurrency] = useState<Currency>('USD');
  const [addFundsGoalId, setAddFundsGoalId] = useState<string | null>(null);
  const [fundsAmount, setFundsAmount] = useState('');
  const [fundsAccountId, setFundsAccountId] = useState('');
  const [fundsIsRecurring, setFundsIsRecurring] = useState(false);
  const [fundsFrequency, setFundsFrequency] = useState<BillingCycle>('monthly');
  const [fundsNextDate, setFundsNextDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirmFundsGoalId, setConfirmFundsGoalId] = useState<string | null>(null);
  const [pendingFundsAmount, setPendingFundsAmount] = useState(0);
  const [pendingFundsAccountId, setPendingFundsAccountId] = useState('');
  const [pendingFundsRecurring, setPendingFundsRecurring] = useState(false);
  const [pendingFundsFrequency, setPendingFundsFrequency] = useState<BillingCycle>('monthly');
  const [pendingFundsNextDate, setPendingFundsNextDate] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !targetAmount) return;
    const data = { name, icon, targetAmount: parseFloat(targetAmount), savedAmount: parseFloat(savedAmount || '0'), deadline: deadline || undefined, color, currency: goalCurrency };
    if (editId) updateGoal({ id: editId, ...data });
    else addGoal(data);
    resetForm();
  };
  const resetForm = () => { setName(''); setIcon('🎯'); setTargetAmount(''); setSavedAmount(''); setDeadline(''); setColor(COLORS[0]); setEditId(null); setOpen(false); setGoalCurrency('USD'); };
  const startEdit = (g: FinancialGoal) => { setEditId(g.id); setName(g.name); setIcon(g.icon); setTargetAmount(String(g.targetAmount)); setSavedAmount(String(g.savedAmount)); setDeadline(g.deadline || ''); setColor(g.color); setGoalCurrency(g.currency || 'USD'); setOpen(true); };
  const useSuggestion = (s: typeof GOAL_SUGGESTIONS[0]) => { setName(s.name); setIcon(s.icon); setTargetAmount(String(s.targetAmount)); setColor(s.color); setSavedAmount('0'); setDeadline(''); setShowSuggestions(false); setGoalCurrency('USD'); setOpen(true); };

  const handleAddFunds = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFundsGoalId || !fundsAmount) return;
    // Stage for confirmation
    setPendingFundsAmount(parseFloat(fundsAmount));
    setPendingFundsAccountId(fundsAccountId && fundsAccountId !== 'none' ? fundsAccountId : '');
    setPendingFundsRecurring(fundsIsRecurring);
    setPendingFundsFrequency(fundsFrequency);
    setPendingFundsNextDate(fundsNextDate);
    setConfirmFundsGoalId(addFundsGoalId);
  };

  const confirmAddFunds = async () => {
    if (!confirmFundsGoalId) return;
    const goal = goals.find(g => g.id === confirmFundsGoalId);
    if (!goal) return;

    // Update goal saved amount
    updateGoal({ ...goal, savedAmount: goal.savedAmount + pendingFundsAmount });

    // Log as expense transaction
    addTransaction({
      type: 'expense',
      amount: pendingFundsAmount,
      category: 'Savings',
      description: `${goal.name} - goal contribution`,
      date: new Date().toISOString().split('T')[0],
      currency: goal.currency,
      accountId: pendingFundsAccountId || undefined,
    });

    // Deduct from linked bank account
    if (pendingFundsAccountId) {
      const acct = accounts.find(a => a.id === pendingFundsAccountId);
      if (acct) {
        const acctCur = acct.currency || 'USD';
        const goalCur = goal.currency || 'USD';
        const deductAmount = acctCur !== goalCur ? await convertCurrency(pendingFundsAmount, goalCur, acctCur) : pendingFundsAmount;
        updateAccount({ ...acct, balance: acct.balance - deductAmount });
      }
    }

    // If recurring, create a budget category for tracking
    if (pendingFundsRecurring) {
      const existingCat = budgetCategories.find(c => c.name === `Goal: ${goal.name}`);
      if (!existingCat) {
        addBudgetCategory({
          name: `Goal: ${goal.name}`,
          budgeted: pendingFundsAmount,
          icon: goal.icon,
          currency: goal.currency,
          isRecurring: true,
          paymentFrequency: pendingFundsFrequency,
          nextPaymentDate: pendingFundsNextDate,
        });
      }
      toast({ title: '✅ Funds added & recurring set', description: `${formatCurrencyAmount(pendingFundsAmount, goal.currency)} added to ${goal.name}. Recurring ${BILLING_CYCLES.find(b => b.value === pendingFundsFrequency)?.label} payment created.` });
    } else {
      toast({ title: '✅ Funds added', description: `${formatCurrencyAmount(pendingFundsAmount, goal.currency)} added to ${goal.name}` });
    }

    setConfirmFundsGoalId(null);
    setAddFundsGoalId(null);
    setFundsAmount('');
    setFundsAccountId('');
    setFundsIsRecurring(false);
    setFundsFrequency('monthly');
    setFundsNextDate(new Date().toISOString().slice(0, 10));
  };

  const totalTarget = goals.reduce((s, g) => s + g.targetAmount, 0);
  const totalSaved = goals.reduce((s, g) => s + g.savedAmount, 0);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2"><Target className="h-8 w-8 text-primary" /> {displayName ? `${displayName}'s Goals` : "My Goals"}</h1>
          <p className="text-muted-foreground">Set targets and track your progress</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => setShowSuggestions(true)}><Lightbulb className="h-4 w-4" /> Ideas</Button>
          <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); setOpen(v); }}>
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> New Goal</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Edit' : 'Create'} Goal</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex gap-3">
                  <div className="space-y-2"><Label>Icon</Label><Input value={icon} onChange={e => setIcon(e.target.value)} maxLength={2} className="w-16 text-center text-xl" /></div>
                  <div className="space-y-2 flex-1"><Label>Goal Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Emergency Fund" required /></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2"><Label>Target Amount</Label><Input type="number" step="0.01" min="1" value={targetAmount} onChange={e => setTargetAmount(e.target.value)} placeholder="10,000" required /></div>
                  <div className="space-y-2"><Label>Already Saved</Label><Input type="number" step="0.01" min="0" value={savedAmount} onChange={e => setSavedAmount(e.target.value)} placeholder="0" /></div>
                </div>
                <div className="space-y-2"><Label>Target Date (optional)</Label><Input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></div>
                <div className="space-y-2">
                  <Label>Currency</Label>
                  <Select value={goalCurrency} onValueChange={(v) => setGoalCurrency(v as Currency)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="space-y-2">
                  <Label>Color</Label>
                  <div className="flex gap-2 flex-wrap">
                    {COLORS.map(c => <button key={c} type="button" onClick={() => setColor(c)} className={`h-8 w-8 rounded-full border-2 transition-transform ${color === c ? 'border-foreground scale-110' : 'border-transparent'}`} style={{ backgroundColor: c }} />)}
                  </div>
                </div>
                <Button type="submit" className="w-full">{editId ? 'Update' : 'Create'} Goal</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-5 pb-4"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Total Goals</p><p className="text-2xl font-bold tracking-tight font-mono text-primary">{goals.length}</p></CardContent></Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm"><CardContent className="pt-5 pb-4"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Total Saved</p><p className="text-2xl font-bold tracking-tight font-mono text-profit">{formatCurrencyAmount(totalSaved)}</p></CardContent></Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm col-span-2 lg:col-span-1"><CardContent className="pt-5 pb-4"><p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Overall Progress</p><p className="text-2xl font-bold tracking-tight font-mono">{totalTarget > 0 ? ((totalSaved / totalTarget) * 100).toFixed(1) : 0}%</p></CardContent></Card>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {goals.map(goal => {
          const pct = goal.targetAmount > 0 ? (goal.savedAmount / goal.targetAmount) * 100 : 0;
          const remaining = Math.max(goal.targetAmount - goal.savedAmount, 0);
          const isComplete = pct >= 100;
          return (
            <Card key={goal.id} className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm group overflow-hidden">
              <div className="h-1.5" style={{ backgroundColor: goal.color }} />
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{goal.icon}</span>
                    <div>
                      <p className="font-semibold flex items-center gap-1.5">{goal.name}{goal.locked && <Lock className="h-3 w-3 text-muted-foreground" />}</p>
                      {goal.deadline && <p className="text-xs text-muted-foreground">Target: {new Date(goal.deadline).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</p>}
                    </div>
                  </div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { const newLocked = !goal.locked; updateGoal({ ...goal, locked: newLocked }); if (!newLocked) goalAutoLock.trackUnlock(goal.id); else goalAutoLock.trackLock(goal.id); }}>{goal.locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}</Button>
                    {!goal.locked && <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEdit(goal)}><Pencil className="h-3.5 w-3.5" /></Button>}
                    {!goal.locked && <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => goalDeleteConfirm.requestDelete(goal.id)}><Trash2 className="h-3.5 w-3.5" /></Button>}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className={`font-mono font-semibold ${CURRENCY_COLORS[goal.currency || 'USD'] || ''}`} style={{ color: !CURRENCY_COLORS[goal.currency || 'USD'] ? goal.color : undefined }}>{formatCurrencyAmount(goal.savedAmount, goal.currency || 'USD')}</span>
                    <span className="text-muted-foreground">{formatCurrencyAmount(goal.targetAmount, goal.currency || 'USD')}</span>
                  </div>
                  <div className="relative h-3 rounded-full bg-muted overflow-hidden">
                    <div className="absolute inset-y-0 left-0 rounded-full transition-all duration-500" style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: goal.color }} />
                  </div>
                  <div className="flex justify-between items-center">
                    <span className={`text-xs font-medium ${isComplete ? 'text-profit' : 'text-muted-foreground'}`}>{isComplete ? '🎉 Goal reached!' : `${formatCurrencyAmount(remaining, goal.currency || 'USD')} to go`}</span>
                    <span className="text-xs font-mono text-muted-foreground">{pct.toFixed(0)}%</span>
                  </div>
                </div>
                {!isComplete && (
                  <div className="mt-3">
                    {addFundsGoalId === goal.id ? (
                      <form onSubmit={handleAddFunds} className="space-y-2">
                        <Input type="number" step="0.01" min="0.01" placeholder="Amount" value={fundsAmount} onChange={e => setFundsAmount(e.target.value)} className="h-8 text-sm" autoFocus />
                        {accounts.length > 0 && (
                          <Select value={fundsAccountId} onValueChange={setFundsAccountId}>
                            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Deduct from account (optional)" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No account</SelectItem>
                              {accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        <div className="flex items-center space-x-2 p-2 rounded-lg bg-muted/50">
                          <Checkbox id={`funds-recurring-${goal.id}`} checked={fundsIsRecurring} onCheckedChange={(v) => setFundsIsRecurring(v === true)} />
                          <label htmlFor={`funds-recurring-${goal.id}`} className="text-xs font-medium leading-none cursor-pointer">Set as recurring contribution</label>
                        </div>
                        {fundsIsRecurring && (
                          <div className="grid grid-cols-2 gap-2">
                            <Select value={fundsFrequency} onValueChange={(v) => setFundsFrequency(v as BillingCycle)}>
                              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>{BILLING_CYCLES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                            </Select>
                            <Input type="date" value={fundsNextDate} onChange={e => setFundsNextDate(e.target.value)} className="h-8 text-xs" />
                          </div>
                        )}
                        <div className="flex gap-2">
                          <Button type="submit" size="sm" className="h-8 px-3 flex-1">{fundsIsRecurring ? 'Set Recurring' : 'Add One-Off'}</Button>
                          <Button type="button" variant="ghost" size="sm" className="h-8 px-2" onClick={() => { setAddFundsGoalId(null); setFundsIsRecurring(false); }}>✕</Button>
                        </div>
                      </form>
                    ) : (
                      <Button variant="outline" size="sm" className="w-full gap-2 h-8 text-xs" onClick={() => { setAddFundsGoalId(goal.id); setFundsAmount(''); setFundsAccountId(''); setFundsIsRecurring(false); setFundsNextDate(new Date().toISOString().slice(0, 10)); }}><DollarSign className="h-3 w-3" /> Add Funds</Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {goals.length === 0 && (
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
          <CardContent className="py-16 text-center">
            <Target className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">No goals yet</p>
            <p className="text-muted-foreground mb-4">Start by creating a goal or browse our suggestions</p>
            <Button variant="outline" onClick={() => setShowSuggestions(true)} className="gap-2"><Lightbulb className="h-4 w-4" /> Browse Goal Ideas</Button>
          </CardContent>
        </Card>
      )}

      {/* Confirmation Dialog for Adding Funds */}
      <Dialog open={!!confirmFundsGoalId} onOpenChange={(v) => { if (!v) setConfirmFundsGoalId(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm Contribution</DialogTitle></DialogHeader>
          {(() => {
            const goal = goals.find(g => g.id === confirmFundsGoalId);
            if (!goal) return null;
            return (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Add <strong>{formatCurrencyAmount(pendingFundsAmount, goal.currency)}</strong> to <strong>{goal.icon} {goal.name}</strong>?
                </p>
                {(() => { const acct = pendingFundsAccountId ? accounts.find(a => a.id === pendingFundsAccountId) : null; return acct ? <p className="text-xs text-muted-foreground">💳 {acct.icon} {acct.name} balance will be updated ({formatCurrencyAmount(acct.balance, goal.currency)} → {formatCurrencyAmount(acct.balance - pendingFundsAmount, goal.currency)})</p> : null; })()}
                {pendingFundsRecurring && (
                  <div className="p-3 rounded-lg bg-muted/50">
                    <p className="text-xs text-muted-foreground">
                      This will also create a <strong>{BILLING_CYCLES.find(b => b.value === pendingFundsFrequency)?.label}</strong> recurring payment starting <strong>{pendingFundsNextDate}</strong>.
                    </p>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button className="flex-1 gap-2" onClick={confirmAddFunds}><CheckCircle2 className="h-4 w-4" /> Confirm</Button>
                  <Button variant="outline" className="flex-1" onClick={() => setConfirmFundsGoalId(null)}>Cancel</Button>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={showSuggestions} onOpenChange={setShowSuggestions}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Lightbulb className="h-5 w-5 text-warning" /> Goal Ideas</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Pick a suggestion to get started — you can customize it after.</p>
          <div className="grid gap-2 max-h-[400px] overflow-y-auto pr-1">
            {GOAL_SUGGESTIONS.map((s, i) => (
              <button key={i} onClick={() => useSuggestion(s)} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 transition-colors text-left">
                <span className="text-2xl">{s.icon}</span>
                <div className="flex-1 min-w-0"><p className="font-medium text-sm">{s.name}</p><p className="text-xs text-muted-foreground">Suggested: {formatCurrencyAmount(s.targetAmount)}</p></div>
                <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <DeleteConfirmDialog open={goalDeleteConfirm.isOpen} onOpenChange={() => goalDeleteConfirm.cancelDelete()} onConfirm={() => goalDeleteConfirm.confirmDelete(deleteGoal)} title="Delete Goal" description="Are you sure you want to delete this goal? This action cannot be undone." />
    </div>
  );
}
