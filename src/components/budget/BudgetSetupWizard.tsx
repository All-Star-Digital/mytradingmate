import { useState, useEffect, useRef, useCallback } from 'react';
import { Check, ChevronDown, Lock, Unlock, Plus, Trash2, Users, UserPlus, DollarSign, CalendarIcon, ArrowRight, Pencil, Eye, EyeOff, AlertTriangle, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useBudget } from '@/context/BudgetContext';
import { Currency, CURRENCIES, CURRENCY_COLORS, INCOME_FREQUENCIES, IncomeFrequency } from '@/types/budget';
import { format } from 'date-fns';
import BudgetEmojiPicker from '@/components/budget/BudgetEmojiPicker';

interface Person {
  id: string;
  name: string;
  relationship: string;
}

interface CreatedAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  icon: string;
  personName?: string;
  incomes: { name: string; amount: number; currency: string; category: string; frequency: string; personName?: string }[];
}

interface StepSectionProps {
  stepNumber: number;
  title: string;
  emoji: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  completed?: boolean;
  children: React.ReactNode;
}

const StepSection = ({ stepNumber, title, emoji, open, onOpenChange, completed, children }: StepSectionProps) => (
  <Collapsible open={open} onOpenChange={onOpenChange}>
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <CollapsibleTrigger className="w-full flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all",
            completed
              ? "bg-profit/20 text-profit border border-profit/30"
              : "bg-primary text-primary-foreground"
          )}>
            {completed ? <Check className="w-3.5 h-3.5" /> : stepNumber}
          </div>
          <h3 className="font-semibold text-foreground text-sm">{emoji} {title}</h3>
        </div>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-4 pb-4 space-y-3">
          {children}
        </div>
      </CollapsibleContent>
    </div>
  </Collapsible>
);

const SETUP_ACCOUNT_ORDER_KEY = 'budget-setup-accounts-order';

interface ExistingAccountsSectionProps {
  accounts: { id: string; name: string; type: string; balance: number; icon: string; locked?: boolean; currency?: string }[];
  updateAccount: (a: any) => void;
  deleteAccount: (id: string) => void;
  accountTypes: { value: string; label: string; icon: string }[];
}

function ExistingAccountsSection({ accounts, updateAccount, deleteAccount, accountTypes }: ExistingAccountsSectionProps) {
  const [showAccounts, setShowAccounts] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editBalance, setEditBalance] = useState('');
  const [editType, setEditType] = useState('');
  const [editIcon, setEditIcon] = useState('');
  const [editCurrency, setEditCurrency] = useState('USD');
  const [hiddenBalances, setHiddenBalances] = useState<Set<string>>(new Set());
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [quickEditBalanceId, setQuickEditBalanceId] = useState<string | null>(null);
  const [quickBalanceValue, setQuickBalanceValue] = useState('');
  const quickBalanceRef = useRef<HTMLInputElement>(null);

  // Drag and drop state
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [accountOrder, setAccountOrder] = useState<string[]>([]);

  // Sync order with accounts
  useEffect(() => {
    if (accounts.length === 0) return;
    const saved = localStorage.getItem(SETUP_ACCOUNT_ORDER_KEY);
    let savedOrder: string[] = [];
    if (saved) {
      try { savedOrder = JSON.parse(saved); } catch { /* ignore */ }
    }
    const ids = accounts.map(a => a.id);
    const ordered = savedOrder.filter(id => ids.includes(id));
    const newIds = ids.filter(id => !ordered.includes(id));
    setAccountOrder([...ordered, ...newIds]);
  }, [accounts]);

  const sortedAccounts = [...accounts].sort((a, b) => {
    const aIdx = accountOrder.indexOf(a.id);
    const bIdx = accountOrder.indexOf(b.id);
    if (aIdx === -1 && bIdx === -1) return 0;
    if (aIdx === -1) return 1;
    if (bIdx === -1) return -1;
    return aIdx - bIdx;
  });

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedId(id);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    if (draggedId !== id) setDragOverId(id);
  };
  const handleDragEnd = () => {
    if (draggedId && dragOverId && draggedId !== dragOverId) {
      const newOrder = [...accountOrder];
      const draggedIdx = newOrder.indexOf(draggedId);
      const targetIdx = newOrder.indexOf(dragOverId);
      if (draggedIdx !== -1 && targetIdx !== -1) {
        newOrder.splice(draggedIdx, 1);
        newOrder.splice(targetIdx, 0, draggedId);
        setAccountOrder(newOrder);
        localStorage.setItem(SETUP_ACCOUNT_ORDER_KEY, JSON.stringify(newOrder));
      }
    }
    setDraggedId(null);
    setDragOverId(null);
  };
  const handleDragLeave = () => setDragOverId(null);

  const startEdit = (acc: typeof accounts[0]) => {
    setEditingId(acc.id);
    setEditName(acc.name);
    setEditBalance(String(acc.balance));
    setEditType(acc.type);
    setEditIcon(acc.icon);
    setEditCurrency(acc.currency || 'USD');
  };

  const saveEdit = (acc: typeof accounts[0]) => {
    updateAccount({ ...acc, name: editName.trim() || acc.name, balance: parseFloat(editBalance) || acc.balance, type: editType, icon: editIcon, currency: editCurrency });
    setEditingId(null);
    toast.success('Account updated');
  };

  const toggleLock = (acc: typeof accounts[0]) => {
    updateAccount({ ...acc, locked: !acc.locked });
    toast.success(acc.locked ? 'Account unlocked' : 'Account locked');
  };

  const toggleHide = (id: string) => {
    setHiddenBalances(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const startQuickBalance = (acc: typeof accounts[0]) => {
    setQuickEditBalanceId(acc.id);
    setQuickBalanceValue(String(acc.balance));
    setTimeout(() => quickBalanceRef.current?.focus(), 50);
  };

  const saveQuickBalance = (acc: typeof accounts[0]) => {
    const newBal = parseFloat(quickBalanceValue);
    if (!isNaN(newBal)) {
      updateAccount({ ...acc, balance: newBal });
      toast.success('Balance updated');
    }
    setQuickEditBalanceId(null);
  };

  const confirmDelete = (id: string) => {
    deleteAccount(id);
    setDeleteConfirmId(null);
    toast.success('Account deleted');
  };

  return (
    <div className="space-y-2 mt-8 pt-6 border-t border-border">
      <button
        onClick={() => setShowAccounts(prev => !prev)}
        className="w-full bg-card border border-primary/20 rounded-lg px-6 py-3 glow-primary flex items-center justify-between cursor-pointer hover:bg-muted/30 transition-colors"
      >
        <h4 className="font-semibold text-foreground text-sm flex items-center gap-2">🏦 My Setup Accounts <span className="text-xs text-muted-foreground font-normal">({accounts.length})</span></h4>
        <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform duration-200", showAccounts && "rotate-180")} />
      </button>

      {showAccounts && (
        <>
          {/* Delete Confirmation Dialog */}
          {deleteConfirmId && (() => {
            const accToDelete = accounts.find(a => a.id === deleteConfirmId);
            return (
              <div className="bg-card border-2 border-loss/30 rounded-lg p-4 space-y-3 animate-fade-in">
                <div className="flex items-center gap-2 text-loss">
                  <AlertTriangle className="w-5 h-5" />
                  <p className="font-semibold text-sm">Delete Account?</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  Are you sure you want to delete <span className="font-semibold text-foreground">{accToDelete?.icon} {accToDelete?.name}</span>? This action cannot be undone. All linked transactions will lose their account reference.
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="destructive" className="flex-1 h-8 text-xs" onClick={() => confirmDelete(deleteConfirmId)}>
                    Yes, Delete Account
                  </Button>
                  <Button size="sm" variant="outline" className="flex-1 h-8 text-xs" onClick={() => setDeleteConfirmId(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            );
          })()}

          {sortedAccounts.map(acc => {
            const isEditing = editingId === acc.id;
            const isLocked = acc.locked ?? false;
            const isHidden = hiddenBalances.has(acc.id);
            const isQuickEdit = quickEditBalanceId === acc.id;
            const currSymbol = CURRENCIES.find(c => c.value === (acc.currency || 'USD'))?.symbol || '$';
            const isDragging = draggedId === acc.id;
            const isDragOver = dragOverId === acc.id;

            return (
              <div
                key={acc.id}
                draggable
                onDragStart={(e) => handleDragStart(e, acc.id)}
                onDragOver={(e) => handleDragOver(e, acc.id)}
                onDragEnd={handleDragEnd}
                onDragLeave={handleDragLeave}
                className={cn(
                  "bg-card border rounded-lg p-4 space-y-2 transition-all cursor-move",
                  isLocked ? "border-border opacity-80" : "border-border",
                  isDragging && "opacity-50 scale-95",
                  isDragOver && "ring-2 ring-primary scale-[1.02]"
                )}
              >
                {isEditing && !isLocked ? (
                  <div className="space-y-2">
                    <div className="flex gap-2 items-end">
                      <div className="space-y-1">
                        <Label className="text-xs">Icon</Label>
                        <BudgetEmojiPicker value={editIcon} onChange={setEditIcon} />
                      </div>
                      <div className="space-y-1 flex-1">
                        <Label className="text-xs">Name</Label>
                        <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-9 text-sm" />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Balance</Label>
                      <Input type="number" step="0.01" value={editBalance} onChange={e => setEditBalance(e.target.value)} className="h-9 text-sm" />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Type</Label>
                      <Select value={editType} onValueChange={setEditType}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {accountTypes.map(t => (
                            <SelectItem key={t.value} value={t.value}>{t.icon} {t.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Currency</Label>
                      <Select value={editCurrency} onValueChange={setEditCurrency}>
                        <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CURRENCIES.map(c => (
                            <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button size="sm" className="flex-1 h-8 text-xs" onClick={() => saveEdit(acc)}>Save</Button>
                      <Button size="sm" variant="outline" className="flex-1 h-8 text-xs" onClick={() => setEditingId(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                        <span className="text-lg">{acc.icon}</span>
                        <div>
                          <p className="font-medium text-foreground text-sm">{acc.name}</p>
                          <p className="text-[10px] text-muted-foreground capitalize">{accountTypes.find(t => t.value === acc.type)?.label || acc.type}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => toggleHide(acc.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors" title={isHidden ? 'Show balance' : 'Hide balance'}>
                          {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button onClick={() => toggleLock(acc)} className={cn("p-1.5 rounded-md transition-colors", isLocked ? "text-muted-foreground hover:text-foreground hover:bg-muted/50" : "text-primary hover:bg-primary/10")} title={isLocked ? 'Unlock' : 'Lock'}>
                          {isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        {!isLocked && (
                          <>
                            <button onClick={() => startEdit(acc)} className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors" title="Edit">
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => setDeleteConfirmId(acc.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-loss hover:bg-loss/10 transition-colors" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {/* Balance with quick edit */}
                    <div
                      className={cn("bg-muted/50 border border-border rounded-lg px-4 py-2", !isLocked && !isHidden && "cursor-pointer hover:border-primary/30 transition-colors")}
                      onClick={() => { if (!isLocked && !isHidden && !isQuickEdit) startQuickBalance(acc); }}
                      title={!isLocked && !isHidden ? 'Click to quick edit balance' : undefined}
                    >
                      <p className="text-xs text-muted-foreground">Balance {!isLocked && !isHidden && !isQuickEdit && <span className="text-[10px] text-primary ml-1">(tap to edit)</span>}</p>
                      {isQuickEdit ? (
                        <div className="flex items-center gap-2 mt-1" onClick={e => e.stopPropagation()}>
                          <span className="text-sm font-bold text-muted-foreground">{currSymbol}</span>
                          <Input
                            ref={quickBalanceRef}
                            type="number"
                            step="0.01"
                            value={quickBalanceValue}
                            onChange={e => setQuickBalanceValue(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') saveQuickBalance(acc); if (e.key === 'Escape') setQuickEditBalanceId(null); }}
                            className="h-8 text-sm font-bold flex-1"
                          />
                          <Button size="sm" className="h-8 text-xs px-3" onClick={() => saveQuickBalance(acc)}>Save</Button>
                        </div>
                      ) : (
                        <p className={cn("text-base font-bold", CURRENCY_COLORS[acc.currency || 'USD'] || 'text-foreground')}>
                          {isHidden ? '••••••' : `${currSymbol}${acc.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

export default function BudgetSetupWizard({ onNavigate }: { onNavigate?: (tab: string) => void }) {
  const { user } = useAuth();
  const { accounts, addAccount, updateAccount, deleteAccount, accountTypes, addAccountType, incomeCategories, addIncomeCategory, addRecurringIncome, addTransaction } = useBudget();

  // People
  const [people, setPeople] = useState<Person[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(true);

  // Step states
  const [step1Open, setStep1Open] = useState(false);
  const [step2Open, setStep2Open] = useState(false);
  const [step3Open, setStep3Open] = useState(false);
  const [step4Open, setStep4Open] = useState(false);

  const [step1Locked, setStep1Locked] = useState(false);
  const [step2Locked, setStep2Locked] = useState(false);
  const [step3Locked, setStep3Locked] = useState(false);
  const [step4Locked, setStep4Locked] = useState(false);

  // Step 1: Bank Account
  const [acctName, setAcctName] = useState('');
  const [acctType, setAcctType] = useState('checking');
  const [acctBalance, setAcctBalance] = useState('');
  const [acctIcon, setAcctIcon] = useState('🏦');

  // Step 2: Add Person
  const [wantAddPerson, setWantAddPerson] = useState<boolean | null>(null);
  const [personName, setPersonName] = useState('');
  const [personRelationship, setPersonRelationship] = useState('');

  // Step 3: Account Type
  const [selectedAcctType, setSelectedAcctType] = useState('');
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeIcon, setNewTypeIcon] = useState('🏧');
  const [step3PersonId, setStep3PersonId] = useState('');

  // Step 4: Income
  const [incomes, setIncomes] = useState<{
    amount: string; category: string; description: string; frequency: IncomeFrequency;
    nextDate: Date | undefined; recurring: boolean; icon: string; currency: Currency; oneOff: boolean; personId: string;
  }[]>([]);
  const [currentIncome, setCurrentIncome] = useState({
    amount: '', category: 'Salary', description: '', frequency: 'monthly' as IncomeFrequency,
    nextDate: undefined as Date | undefined, recurring: false, icon: '💵', currency: 'USD' as Currency, oneOff: false, personId: '',
  });
  const [setupComplete, setSetupComplete] = useState(false);
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newIncomeCat, setNewIncomeCat] = useState('');

  // Created accounts tracking
  const [createdAccounts, setCreatedAccounts] = useState<CreatedAccount[]>([]);
  const [currentAccountId, setCurrentAccountId] = useState<string | null>(null);

  const completedSteps = [step1Locked, step2Locked, step3Locked, step4Locked].filter(Boolean).length;
  const progress = (completedSteps / 4) * 100;

  // Load people
  useEffect(() => {
    if (!user) return;
    loadPeople();
  }, [user]);

  const loadPeople = async () => {
    if (!user) return;
    setLoadingPeople(true);
    const { data } = await supabase.from('budget_people').select('*').eq('user_id', user.id).order('created_at');
    if (data) setPeople(data.map(p => ({ id: p.id, name: p.name, relationship: p.relationship })));
    setLoadingPeople(false);
  };

  // Step 1: Lock bank account
  const handleLockStep1 = () => {
    if (!acctName.trim() || !acctBalance) {
      toast.error('Please enter account name and balance');
      return;
    }
    addAccount({ name: acctName.trim(), type: acctType, balance: parseFloat(acctBalance), icon: acctIcon });
    setStep1Locked(true);
    setStep1Open(false);
    setStep2Open(true);
    // We'll track the created account after it's added
    setCurrentAccountId(acctName.trim());
    toast.success('Bank account added!');
  };

  // Step 2: Lock person
  const handleLockStep2 = async () => {
    if (wantAddPerson && personName.trim()) {
      if (!user) return;
      const { data } = await supabase.from('budget_people').insert({
        user_id: user.id, name: personName.trim(), relationship: personRelationship.trim()
      }).select().single();
      if (data) {
        setPeople(prev => [...prev, { id: data.id, name: data.name, relationship: data.relationship }]);
        toast.success(`${personName} added!`);
      }
    }
    setStep2Locked(true);
    setStep2Open(false);
    setStep3Open(true);
  };

  // Step 3: Lock account type
  const handleLockStep3 = () => {
    if (newTypeName.trim()) {
      addAccountType({
        value: newTypeName.trim().toLowerCase().replace(/\s+/g, '-'),
        label: newTypeName.trim(),
        icon: newTypeIcon,
      });
      toast.success('Account type added!');
    }
    setStep3Locked(true);
    setStep3Open(false);
    setStep4Open(true);
  };

  // Add income to list
  const handleAddIncome = () => {
    if (!currentIncome.amount) {
      toast.error('Please enter an amount');
      return;
    }
    setIncomes(prev => [...prev, { ...currentIncome }]);
    setCurrentIncome({
      amount: '', category: 'Salary', description: '', frequency: 'monthly',
      nextDate: undefined, recurring: false, icon: '💵', currency: 'USD', oneOff: false, personId: '',
    });
  };

  // Step 4: Lock incomes and finalize
  const handleLockStep4 = () => {
    // Add all incomes
    const latestAccount = accounts[accounts.length - 1];
    const accountId = latestAccount?.id || '';

    const incomeDetails: CreatedAccount['incomes'] = [];

    for (const inc of incomes) {
      const person = people.find(p => p.id === inc.personId);
      addTransaction({
        type: 'income', amount: parseFloat(inc.amount), category: inc.category,
        description: inc.description || inc.category,
        date: inc.nextDate ? format(inc.nextDate, 'yyyy-MM-dd') : new Date().toISOString().split('T')[0],
        accountId, currency: inc.currency,
      });
      if (!inc.oneOff) {
        addRecurringIncome({
          name: inc.description || inc.category, amount: parseFloat(inc.amount), category: inc.category,
          frequency: inc.frequency, nextPayDate: inc.nextDate ? format(inc.nextDate, 'yyyy-MM-dd') : new Date().toISOString().split('T')[0],
          recurring: inc.recurring, accountId, icon: inc.icon, locked: true, currency: inc.currency,
        });
      }
      incomeDetails.push({
        name: inc.description || inc.category, amount: parseFloat(inc.amount),
        currency: inc.currency, category: inc.category, frequency: inc.frequency,
        personName: person?.name,
      });
    }

    const step3Person = people.find(p => p.id === step3PersonId);
    setCreatedAccounts(prev => [...prev, {
      id: accountId, name: acctName, type: selectedAcctType || acctType,
      balance: parseFloat(acctBalance), icon: acctIcon,
      personName: step3Person?.name, incomes: incomeDetails,
    }]);

    setStep4Locked(true);
    setStep4Open(false);
    setIncomes([]);
    toast.success('Budget setup complete for this account!');
  };

  // Reset for another account
  const handleAnotherAccount = () => {
    setAcctName(''); setAcctType('checking'); setAcctBalance(''); setAcctIcon('🏦');
    setWantAddPerson(null); setPersonName(''); setPersonRelationship('');
    setSelectedAcctType(''); setNewTypeName(''); setNewTypeIcon('🏧'); setStep3PersonId('');
    setCurrentIncome({
      amount: '', category: 'Salary', description: '', frequency: 'monthly',
      nextDate: undefined, recurring: false, icon: '💵', currency: 'USD', oneOff: false, personId: '',
    });
    setIncomes([]);
    setStep1Locked(false); setStep2Locked(false); setStep3Locked(false); setStep4Locked(false);
    setStep1Open(false); setStep2Open(false); setStep3Open(false); setStep4Open(false);
  };

  const handleAddIncomeCategory = () => {
    if (newIncomeCat.trim()) {
      addIncomeCategory(newIncomeCat.trim());
      setCurrentIncome(prev => ({ ...prev, category: newIncomeCat.trim() }));
      setNewIncomeCat(''); setShowNewCatInput(false);
    }
  };

  const personSelectUI = (value: string, onChange: (v: string) => void, label: string) => (
    people.length > 0 && (
      <div className="space-y-2">
        <Label>{label}</Label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger><SelectValue placeholder="Select person (optional)" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None</SelectItem>
            {people.map(p => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} {p.relationship && `(${p.relationship})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    )
  );

  return (
    <div className="space-y-3 max-w-lg animate-fade-in">
      {/* Header */}
      <div className="bg-card border border-primary/20 rounded-lg px-6 py-4 glow-primary">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-foreground text-sm">🏦 My Budget Setup</h3>
          <span className="text-xs text-muted-foreground">{completedSteps} of 4 complete</span>
        </div>
        <Progress value={progress} className="h-1.5" />
      </div>

      {/* Step 1: Add Bank Account */}
      <StepSection stepNumber={1} title="Add Bank Account" emoji="🏦" open={step1Open} onOpenChange={setStep1Open} completed={step1Locked}>
        {step1Locked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground font-medium">{acctIcon} {acctName} — ${acctBalance}</span>
            </div>
            <button onClick={() => setStep1Locked(false)} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors">
              <Lock className="w-3.5 h-3.5" /> Unlock to Edit
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label>Account Name</Label>
              <Input value={acctName} onChange={e => setAcctName(e.target.value)} placeholder="e.g., Main Checking, Joint Savings..." />
            </div>
            <div className="space-y-2">
              <Label>Icon</Label>
              <BudgetEmojiPicker value={acctIcon} onChange={setAcctIcon} />
            </div>
            <div className="space-y-2">
              <Label>Account Type</Label>
              <Select value={acctType} onValueChange={setAcctType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {accountTypes.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.icon} {t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Starting Balance</Label>
              <Input type="number" step="0.01" min="0" value={acctBalance} onChange={e => setAcctBalance(e.target.value)} placeholder="0.00" />
            </div>
            <button onClick={handleLockStep1} disabled={!acctName.trim() || !acctBalance} className="w-full flex items-center justify-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed">
              <Lock className="w-3.5 h-3.5" /> Save & Lock
            </button>
          </>
        )}
      </StepSection>

      {/* Step 2: Add Person */}
      <StepSection stepNumber={2} title="Add a Person" emoji="👤" open={step2Open} onOpenChange={setStep2Open} completed={step2Locked}>
        {step2Locked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground">
                {wantAddPerson ? `${personName} (${personRelationship || 'No relationship specified'})` : 'No additional person added'}
              </span>
            </div>
            <button onClick={() => setStep2Locked(false)} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors">
              <Lock className="w-3.5 h-3.5" /> Unlock to Edit
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Would you like to add another person to your budget details?</p>
            <div className="flex gap-2">
              <button onClick={() => setWantAddPerson(true)} className={cn("flex-1 px-4 py-3 rounded-lg text-sm font-medium border transition-all", wantAddPerson === true ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20")}>
                ✅ Yes
              </button>
              <button onClick={() => setWantAddPerson(false)} className={cn("flex-1 px-4 py-3 rounded-lg text-sm font-medium border transition-all", wantAddPerson === false ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20")}>
                ❌ No
              </button>
            </div>
            {wantAddPerson && (
              <>
                <div className="space-y-2">
                  <Label>Person's Name</Label>
                  <Input value={personName} onChange={e => setPersonName(e.target.value)} placeholder="e.g., Sarah, Dad..." />
                </div>
                <div className="space-y-2">
                  <Label>Relationship</Label>
                  <Input value={personRelationship} onChange={e => setPersonRelationship(e.target.value)} placeholder="e.g., Partner, Spouse, Parent..." />
                </div>
              </>
            )}
            {people.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">People already added:</Label>
                {people.map(p => (
                  <div key={p.id} className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2 text-sm">
                    <Users className="w-3.5 h-3.5 text-primary" />
                    <span className="text-foreground">{p.name}</span>
                    {p.relationship && <span className="text-muted-foreground">({p.relationship})</span>}
                  </div>
                ))}
              </div>
            )}
            <button onClick={handleLockStep2} disabled={wantAddPerson === true && !personName.trim()} className="w-full flex items-center justify-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed">
              <Lock className="w-3.5 h-3.5" /> Save & Lock
            </button>
          </>
        )}
      </StepSection>

      {/* Step 3: Account Type */}
      <StepSection stepNumber={3} title="Add Account Type" emoji="📂" open={step3Open} onOpenChange={setStep3Open} completed={step3Locked}>
        {step3Locked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground">
                {newTypeName.trim() ? `Added: ${newTypeIcon} ${newTypeName}` : `Using: ${selectedAcctType || acctType}`}
              </span>
            </div>
            <button onClick={() => setStep3Locked(false)} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors">
              <Lock className="w-3.5 h-3.5" /> Unlock to Edit
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Select an existing type or add a new personalised one.</p>
            <div className="grid grid-cols-2 gap-2">
              {accountTypes.map(t => (
                <button key={t.value} onClick={() => { setSelectedAcctType(t.value); setNewTypeName(''); }}
                  className={cn("flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all text-left",
                    selectedAcctType === t.value ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                  )}>
                  <span className="text-lg">{t.icon}</span> {t.label}
                </button>
              ))}
            </div>
            <div className="border-t border-border pt-3 space-y-2">
              <Label>Or add a new type</Label>
              <div className="flex gap-2">
                <BudgetEmojiPicker value={newTypeIcon} onChange={setNewTypeIcon} />
                <Input value={newTypeName} onChange={e => setNewTypeName(e.target.value)} placeholder="Custom type name" className="flex-1" />
              </div>
            </div>
            {personSelectUI(step3PersonId, setStep3PersonId, 'Link to a person (optional)')}
            <button onClick={handleLockStep3} className="w-full flex items-center justify-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
              <Lock className="w-3.5 h-3.5" /> Save & Lock
            </button>
          </>
        )}
      </StepSection>

      {/* Step 4: Add Income */}
      <StepSection stepNumber={4} title="Add My Income" emoji="💵" open={step4Open} onOpenChange={setStep4Open} completed={step4Locked}>
        {step4Locked ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 bg-muted/50 border border-border rounded-lg px-4 py-3">
              <Lock className="w-4 h-4 text-muted-foreground shrink-0" />
              <span className="text-sm text-foreground">{incomes.length > 0 ? `${incomes.length} income source(s) added` : 'No income added (skipped)'}</span>
            </div>
            <button onClick={() => setStep4Locked(false)} className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border border-border text-muted-foreground hover:text-foreground hover:border-primary/20 transition-colors">
              <Lock className="w-3.5 h-3.5" /> Unlock to Edit
            </button>
          </div>
        ) : (
          <>
            {/* Already added incomes */}
            {incomes.length > 0 && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Income sources added:</Label>
                {incomes.map((inc, i) => {
                  const person = people.find(p => p.id === inc.personId);
                  return (
                    <div key={i} className="flex items-center justify-between bg-muted/50 rounded-lg px-3 py-2 text-sm">
                      <span className={cn("font-medium", CURRENCY_COLORS[inc.currency] || 'text-foreground')}>
                        {inc.icon} {inc.description || inc.category} — {CURRENCIES.find(c => c.value === inc.currency)?.symbol}{inc.amount}
                        {person && <span className="text-muted-foreground ml-1">({person.name})</span>}
                      </span>
                      <button onClick={() => setIncomes(prev => prev.filter((_, idx) => idx !== i))} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Add income form */}
            <div className="space-y-3 border border-border rounded-lg p-3">
              <div className="flex gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Icon</Label>
                  <BudgetEmojiPicker value={currentIncome.icon} onChange={v => setCurrentIncome(p => ({ ...p, icon: v }))} />
                </div>
                <div className="space-y-1 flex-1">
                  <Label className="text-xs">Amount</Label>
                  <Input type="number" step="0.01" min="0.01" value={currentIncome.amount} onChange={e => setCurrentIncome(p => ({ ...p, amount: e.target.value }))} placeholder="0.00" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Currency</Label>
                  <Select value={currentIncome.currency} onValueChange={v => setCurrentIncome(p => ({ ...p, currency: v as Currency }))}>
                    <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                    <SelectContent>{CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Category</Label>
                  <button type="button" className="text-xs text-primary hover:underline" onClick={() => setShowNewCatInput(!showNewCatInput)}>+ Add</button>
                </div>
                {showNewCatInput && (
                  <div className="flex gap-2">
                    <Input value={newIncomeCat} onChange={e => setNewIncomeCat(e.target.value)} placeholder="New category" className="flex-1 h-8 text-xs" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddIncomeCategory(); } }} />
                    <Button type="button" size="sm" className="h-8" onClick={handleAddIncomeCategory} disabled={!newIncomeCat.trim()}>Add</Button>
                  </div>
                )}
                <Select value={currentIncome.category} onValueChange={v => setCurrentIncome(p => ({ ...p, category: v }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{incomeCategories.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Frequency</Label>
                <Select value={currentIncome.frequency} onValueChange={v => setCurrentIncome(p => ({ ...p, frequency: v as IncomeFrequency }))}>
                  <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{INCOME_FREQUENCIES.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Next Payment Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-left font-normal h-9 text-xs", !currentIncome.nextDate && "text-muted-foreground")}>
                      <CalendarIcon className="mr-2 h-3.5 w-3.5" />{currentIncome.nextDate ? format(currentIncome.nextDate, 'PPP') : 'Pick a date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={currentIncome.nextDate} onSelect={d => setCurrentIncome(p => ({ ...p, nextDate: d }))} initialFocus className="p-3 pointer-events-auto" /></PopoverContent>
                </Popover>
              </div>
              <div className="flex items-center space-x-2 p-2 rounded-lg bg-muted/30">
                <Checkbox id="setup-oneoff" checked={currentIncome.oneOff} onCheckedChange={v => setCurrentIncome(p => ({ ...p, oneOff: v === true, recurring: v === true ? false : p.recurring }))} />
                <label htmlFor="setup-oneoff" className="text-xs font-medium cursor-pointer">One-off payment</label>
              </div>
              {!currentIncome.oneOff && (
                <div className="flex items-center space-x-2 p-2 rounded-lg bg-muted/30">
                  <Checkbox id="setup-recurring" checked={currentIncome.recurring} onCheckedChange={v => setCurrentIncome(p => ({ ...p, recurring: v === true }))} />
                  <label htmlFor="setup-recurring" className="text-xs font-medium cursor-pointer">Recurring — get reminders</label>
                </div>
              )}
              <div className="space-y-1">
                <Label className="text-xs">Description (optional)</Label>
                <Input value={currentIncome.description} onChange={e => setCurrentIncome(p => ({ ...p, description: e.target.value }))} placeholder="e.g., Monthly salary" className="h-9 text-xs" />
              </div>
              {personSelectUI(currentIncome.personId, v => setCurrentIncome(p => ({ ...p, personId: v })), 'Link to person (optional)')}
              <Button onClick={handleAddIncome} className="w-full gap-2 h-9 text-xs" disabled={!currentIncome.amount}>
                <Plus className="w-3.5 h-3.5" /> Add Income Source
              </Button>
            </div>

            <button onClick={handleLockStep4} className="w-full flex items-center justify-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
              <Lock className="w-3.5 h-3.5" /> Save & Lock
            </button>
          </>
        )}
      </StepSection>

      {/* Post-completion: Add another account or view summary */}
      {step1Locked && step2Locked && step3Locked && step4Locked && (
        <div className="space-y-4">
          <div className="bg-card border border-primary/20 rounded-lg p-4 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-profit/10 border border-profit/20 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6 text-profit" />
            </div>
            <p className="font-semibold text-foreground">Account Setup Complete!</p>
            <p className="text-sm text-muted-foreground">Would you like to set up another account?</p>
            <div className="flex gap-2">
              <Button onClick={handleAnotherAccount} className="flex-1 gap-2">
                <Plus className="w-4 h-4" /> Add Another Account
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => { setSetupComplete(true); toast.success('All done! Your accounts are set up.'); }}>
                No More Accounts
              </Button>
            </div>
            {setupComplete && (
              <Button onClick={() => onNavigate?.('budget-budget')} className="w-full gap-2 mt-2">
                Next <ArrowRight className="w-4 h-4" /> My Budget
              </Button>
            )}
          </div>

          {/* Display all created accounts */}
          {createdAccounts.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold text-sm text-foreground flex items-center gap-2"><Lock className="w-3.5 h-3.5" /> Created Accounts</h4>
              {createdAccounts.map((acc, i) => (
                <div key={i} className="bg-card border border-border rounded-lg p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{acc.icon}</span>
                    <span className="font-medium text-foreground">{acc.name}</span>
                    <span className="text-xs text-muted-foreground">({acc.type})</span>
                    {acc.personName && <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{acc.personName}</span>}
                    <Lock className="w-3 h-3 text-muted-foreground ml-auto" />
                  </div>
                  <p className="text-sm text-muted-foreground">Balance: ${acc.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                  {acc.incomes.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-border">
                      <p className="text-xs text-muted-foreground font-medium">Income Sources:</p>
                      {acc.incomes.map((inc, j) => (
                        <div key={j} className={cn("text-xs flex items-center gap-1", CURRENCY_COLORS[inc.currency] || 'text-foreground')}>
                          <span>{inc.name} — {CURRENCIES.find(c => c.value === inc.currency)?.symbol}{inc.amount.toLocaleString()}</span>
                          <span className="text-muted-foreground">({inc.frequency})</span>
                          {inc.personName && <span className="text-muted-foreground ml-1">• {inc.personName}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Existing Accounts Section */}
      {accounts.length > 0 && (
        <ExistingAccountsSection accounts={accounts} updateAccount={updateAccount} deleteAccount={deleteAccount} accountTypes={accountTypes} />
      )}
    </div>
  );
}
