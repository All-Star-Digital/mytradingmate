import { useBudget } from '@/context/BudgetContext';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, CalendarClock, Pause, Play, Settings2, Lock, Unlock, CheckCircle2, Search } from 'lucide-react';
import { useState, useMemo, useEffect, useCallback } from 'react';
import { Subscription, BillingCycle, Currency, BILLING_CYCLES, CURRENCIES } from '@/types/budget';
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
  const { subscriptions, addSubscription, updateSubscription, deleteSubscription, accounts, subscriptionCategories, addSubscriptionCategory, updateSubscriptionCategory, deleteSubscriptionCategory, people, addTransaction, updateAccount } = useBudget();
  const displayName = useDisplayName();
  const { toast } = useToast();
  const [confirmSubId, setConfirmSubId] = useState<string | null>(null);
  const [confirmSubDate, setConfirmSubDate] = useState(new Date().toISOString().slice(0, 10));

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
    localStorage.setItem(notifiedKey, JSON.stringify({ [today]: notified[today] }));
  }, [subscriptions, toast]);

  useEffect(() => { checkNotifications(); }, [checkNotifications]);

  const CURRENCY_COLORS: Record<string, string> = {
    AUD: 'text-green-400',
    USD: 'text-blue-400',
  };

  const totalsByCurrency = useMemo(() => {
    const map: Record<string, number> = {};
    subscriptions.filter(s => s.active).forEach(s => { const cur = s.currency || 'USD'; map[cur] = (map[cur] || 0) + getMonthlyEquivalent(s.amount, s.billingCycle); });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [subscriptions]);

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
    // Deduct from linked bank account (with currency conversion if needed)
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
  const handleAddCategory = () => { if (!newCatName.trim()) return; addSubscriptionCategory(newCatName.trim()); setNewCatName(''); };
  const handleUpdateCategory = (oldName: string) => { if (!editCatName.trim()) return; updateSubscriptionCategory(oldName, editCatName.trim()); setEditingCat(null); setEditCatName(''); };

  const activeCount = subscriptions.filter(s => s.active).length;
  const pausedCount = subscriptions.filter(s => !s.active).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-3xl font-bold">{displayName ? `${displayName}'s Subscriptions` : "My Subscriptions"}</h1>
          <p className="text-muted-foreground">Track your recurring payments</p>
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
            <DialogTrigger asChild><Button className="gap-2"><Plus className="h-4 w-4" /> Subscription</Button></DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>{editId ? 'Edit' : 'New'} Subscription</DialogTitle></DialogHeader>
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
                <div className="space-y-2"><Label>Category</Label><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger><SelectContent>{subscriptionCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>Next Billing Date</Label><Input type="date" value={nextBillingDate} onChange={e => setNextBillingDate(e.target.value)} /></div>
                {accounts.length > 0 && (
                  <div className="space-y-2"><Label>Linked Account (optional)</Label><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger><SelectContent>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.icon} {a.name}</SelectItem>)}</SelectContent></Select></div>
                )}
                <PersonPicker value={personId} onChange={setPersonId} />
                <Button type="submit" className="w-full">{editId ? 'Update' : 'Add'} Subscription</Button>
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
          placeholder="Search subscriptions..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="space-y-3">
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
            <CardContent className="py-12 text-center">
              <CalendarClock className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No subscriptions yet</p>
              <p className="text-xs text-muted-foreground mt-1">Add your recurring payments to track them</p>
            </CardContent>
          </Card>
        )}
      </div>
      {/* Confirm Payment Dialog */}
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
    </div>
  );
}
