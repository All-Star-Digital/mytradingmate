import { useState } from 'react';
import { useBudget } from '@/context/BudgetContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Pencil, Lock, Unlock, Trash2, Save, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { CURRENCIES, CURRENCY_COLORS, Currency } from '@/types/budget';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useToast } from '@/hooks/use-toast';
import { DeleteConfirmDialog, useDeleteConfirm } from '@/components/ui/delete-confirm-dialog';
import TransactionList from '@/components/budget/TransactionList';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';

interface AccountFullViewProps {
  accountId: string;
  onBack: () => void;
}

const formatCurrency = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

export default function AccountFullView({ accountId, onBack }: AccountFullViewProps) {
  const { accounts, updateAccount, deleteAccount, accountTypes, transactions } = useBudget();
  const displayName = useDisplayName();
  const { toast } = useToast();
  const deleteConfirm = useDeleteConfirm();

  const account = accounts.find(a => a.id === accountId);

  // Edit state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('');
  const [editType, setEditType] = useState('');
  const [editCurrency, setEditCurrency] = useState<Currency>('USD');
  const [editBalance, setEditBalance] = useState('');

  if (!account) {
    return (
      <div className="space-y-4 animate-fade-in">
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" /> Back to Budget
        </Button>
        <p className="text-muted-foreground text-center py-16">Account not found</p>
      </div>
    );
  }

  const sym = CURRENCIES.find(c => c.value === (account.currency || 'USD'))?.symbol || '$';

  const accountTx = transactions.filter(t => t.accountId === accountId);

  // Group stats by currency
  const txCurrencies = [...new Set(accountTx.map(t => t.currency || 'USD'))];
  const statsByCurrency = txCurrencies.map(cur => {
    const txs = accountTx.filter(t => (t.currency || 'USD') === cur);
    const income = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenses = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const curSym = CURRENCIES.find(c => c.value === cur)?.symbol || '$';
    return { currency: cur, symbol: curSym, income, expenses, count: txs.length };
  });

  const unconfirmedCount = accountTx.filter(t => !t.confirmed).length;
  const confirmedCount = accountTx.filter(t => t.confirmed).length;

  const startEdit = () => {
    setEditName(account.name);
    setEditIcon(account.icon);
    setEditType(account.type);
    setEditCurrency((account.currency || 'USD') as Currency);
    setEditBalance(String(account.balance));
    setEditing(true);
  };

  const saveEdit = () => {
    updateAccount({
      ...account,
      name: editName,
      icon: editIcon,
      type: editType,
      currency: editCurrency,
      balance: parseFloat(editBalance) || 0,
    });
    setEditing(false);
    toast({ title: 'Account updated', description: 'Your changes have been saved.' });
  };

  const handleDelete = () => {
    deleteAccount(account.id);
    toast({ title: 'Account deleted' });
    onBack();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">{account.icon}</span>
            <div>
              <h1 className="text-2xl font-bold">{account.name}</h1>
              <p className="text-sm text-muted-foreground capitalize">{account.type} · {account.currency || 'USD'}</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => updateAccount({ ...account, locked: !account.locked })}
            title={account.locked ? 'Unlock account' : 'Lock account'}
          >
            {account.locked ? <Lock className="h-4 w-4 text-muted-foreground" /> : <Unlock className="h-4 w-4 text-primary" />}
          </Button>
          {!account.locked && (
            <>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={startEdit}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => deleteConfirm.requestDelete(account.id)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Account Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Current Balance</p>
            <p className={`text-2xl font-bold font-mono ${account.balance >= 0 ? 'text-profit' : 'text-loss'}`}>
              {sym}{account.balance.toFixed(2)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Income</p>
            {statsByCurrency.map(s => (
              <p key={s.currency} className="text-lg font-bold font-mono text-profit">{s.symbol}{s.income.toFixed(2)} <span className="text-xs text-muted-foreground font-normal">{s.currency}</span></p>
            ))}
            {statsByCurrency.length === 0 && <p className="text-lg font-bold font-mono text-profit">{sym}0.00</p>}
          </CardContent>
        </Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Total Expenses</p>
            {statsByCurrency.map(s => (
              <p key={s.currency} className="text-lg font-bold font-mono text-loss">{s.symbol}{s.expenses.toFixed(2)} <span className="text-xs text-muted-foreground font-normal">{s.currency}</span></p>
            ))}
            {statsByCurrency.length === 0 && <p className="text-lg font-bold font-mono text-loss">{sym}0.00</p>}
          </CardContent>
        </Card>
        <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Transactions</p>
            <p className="text-2xl font-bold font-mono text-primary">{accountTx.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Reconciliation Banner */}
      {accountTx.length > 0 && (
        <Card className={`border shadow-sm ${unconfirmedCount > 0 ? 'border-amber-500/40 bg-amber-500/5' : 'border-emerald-500/40 bg-emerald-500/5'}`}>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {unconfirmedCount > 0 ? (
                  <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-semibold">
                    {unconfirmedCount > 0
                      ? `${unconfirmedCount} unconfirmed transaction${unconfirmedCount > 1 ? 's' : ''}`
                      : 'All transactions reconciled ✓'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {unconfirmedCount > 0
                      ? 'Tick the checkbox next to each transaction to confirm it matches your bank statement'
                      : `${confirmedCount} transaction${confirmedCount > 1 ? 's' : ''} confirmed against your statement`}
                  </p>
                </div>
              </div>
              {unconfirmedCount > 0 && (
                <span className="text-xs font-mono font-medium text-amber-600 bg-amber-500/10 px-2 py-1 rounded">
                  {confirmedCount}/{accountTx.length} done
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Edit Panel */}
      {editing && (
        <Card className="bg-card/80 backdrop-blur-sm border border-primary/30 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Edit Account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Account Name</Label>
                <Input value={editName} onChange={e => setEditName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Icon</Label>
                <BudgetEmojiPicker value={editIcon} onChange={setEditIcon} />
              </div>
              <div className="space-y-2">
                <Label>Account Type</Label>
                <Select value={editType} onValueChange={setEditType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {accountTypes.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.icon} {t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={editCurrency} onValueChange={v => setEditCurrency(v as Currency)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Balance</Label>
                <Input type="number" step="0.01" value={editBalance} onChange={e => setEditBalance(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2">
              <Button className="gap-1.5" onClick={saveEdit}><Save className="h-3.5 w-3.5" /> Save Changes</Button>
              <Button variant="outline" className="gap-1.5" onClick={() => setEditing(false)}><X className="h-3.5 w-3.5" /> Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Full Transaction List */}
      <TransactionList preselectedAccountId={accountId} />

      <DeleteConfirmDialog
        open={deleteConfirm.isOpen}
        onOpenChange={(v) => { if (!v) deleteConfirm.cancelDelete(); }}
        onConfirm={() => deleteConfirm.confirmDelete(handleDelete)}
        title="Delete Account"
        description="Are you sure you want to delete this account? All associated data will be lost."
      />
    </div>
  );
}
