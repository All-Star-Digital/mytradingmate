import React, { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { Transaction, BudgetCategory, Debt, FinancialGoal, BankAccount, Subscription, RecurringIncome, BillingCycle, Currency } from '@/types/budget';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { addMonths, addWeeks } from 'date-fns';
import { convertCurrency } from '@/lib/currencyConversion';

interface BudgetContextType {
  transactions: Transaction[];
  budgetCategories: BudgetCategory[];
  debts: Debt[];
  extraPayment: number;
  goals: FinancialGoal[];
  accounts: BankAccount[];
  subscriptions: Subscription[];
  people: { id: string; name: string; relationship: string }[];
  subscriptionCategories: string[];
  incomeCategories: string[];
  recurringIncomes: RecurringIncome[];
  accountTypes: { value: string; label: string; icon: string }[];
  loading: boolean;
  addTransaction: (t: Omit<Transaction, 'id'>) => void;
  updateTransaction: (t: Transaction) => void;
  deleteTransaction: (id: string) => void;
  addBudgetCategory: (c: Omit<BudgetCategory, 'id'>) => void;
  updateBudgetCategory: (c: BudgetCategory) => void;
  deleteBudgetCategory: (id: string) => void;
  addDebt: (d: Omit<Debt, 'id'>) => void;
  updateDebt: (d: Debt) => void;
  deleteDebt: (id: string) => void;
  setExtraPayment: (amount: number) => void;
  addGoal: (g: Omit<FinancialGoal, 'id'>) => void;
  updateGoal: (g: FinancialGoal) => void;
  deleteGoal: (id: string) => void;
  addAccount: (a: Omit<BankAccount, 'id'>) => void;
  updateAccount: (a: BankAccount) => void;
  deleteAccount: (id: string) => void;
  transferFunds: (fromId: string, toId: string, amount: number, description?: string, category?: string, convertedAmount?: number, date?: string) => void;
  addSubscription: (s: Omit<Subscription, 'id'>) => void;
  updateSubscription: (s: Subscription) => void;
  deleteSubscription: (id: string) => void;
  addSubscriptionCategory: (name: string) => void;
  updateSubscriptionCategory: (oldName: string, newName: string) => void;
  deleteSubscriptionCategory: (name: string) => void;
  addIncomeCategory: (name: string) => void;
  deleteIncomeCategory: (name: string) => void;
  addRecurringIncome: (r: Omit<RecurringIncome, 'id'>) => void;
  updateRecurringIncome: (r: RecurringIncome) => void;
  deleteRecurringIncome: (id: string) => void;
  addAccountType: (t: { value: string; label: string; icon: string }) => void;
  updateAccountType: (oldValue: string, t: { value: string; label: string; icon: string }) => void;
  deleteAccountType: (value: string) => void;
  addPerson: (p: { name: string; relationship: string }) => void;
}

const BudgetContext = createContext<BudgetContextType | null>(null);

const defaultSubCategories = ['Streaming', 'Music', 'Software', 'Cloud Storage', 'News', 'Fitness', 'Insurance', 'Utilities', 'Membership', 'Other'];
const defaultIncomeCategories = ['Salary', 'Freelance', 'Investments', 'Rental', 'Business', 'Other'];
const defaultAccountTypes = [
  { value: 'checking', label: 'Checking', icon: '🏦' },
  { value: 'savings', label: 'Savings', icon: '💰' },
  { value: 'cash', label: 'Cash', icon: '💵' },
  { value: 'bills', label: 'Bills', icon: '📄' },
  { value: 'credit', label: 'Credit Card', icon: '💳' },
  { value: 'other', label: 'Other', icon: '🏧' },
];

export function BudgetProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategory[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [extraPayment, setExtraPaymentState] = useState(200);
  const [goals, setGoals] = useState<FinancialGoal[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [subscriptionCategories, setSubscriptionCategories] = useState<string[]>(defaultSubCategories);
  const [incomeCategories, setIncomeCategories] = useState<string[]>(defaultIncomeCategories);
  const [recurringIncomes, setRecurringIncomes] = useState<RecurringIncome[]>([]);
  const [accountTypes, setAccountTypes] = useState<{ value: string; label: string; icon: string }[]>(defaultAccountTypes);
  const [people, setPeople] = useState<{ id: string; name: string; relationship: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [settingsId, setSettingsId] = useState<string | null>(null);

  // Fetch all data when user is available
  const fetchAll = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    try {
      const [txRes, catRes, debtRes, goalRes, accRes, subRes, riRes, settRes, peopleRes] = await Promise.all([
        supabase.from('budget_transactions').select('*').eq('user_id', userId).order('date', { ascending: false }),
        supabase.from('budget_categories').select('*').eq('user_id', userId),
        supabase.from('budget_debts').select('*').eq('user_id', userId),
        supabase.from('budget_goals').select('*').eq('user_id', userId),
        supabase.from('budget_bank_accounts').select('*').eq('user_id', userId),
        supabase.from('budget_subscriptions').select('*').eq('user_id', userId),
        supabase.from('budget_recurring_incomes').select('*').eq('user_id', userId),
        supabase.from('budget_user_settings').select('*').eq('user_id', userId).maybeSingle(),
        supabase.from('budget_people').select('*').eq('user_id', userId),
      ]);

      if (txRes.data) setTransactions(txRes.data.map(r => ({
        id: r.id, type: r.type as 'income' | 'expense', amount: Number(r.amount),
        category: r.category, description: r.description, date: r.date, accountId: r.budget_account_id || undefined,
        currency: (r as any).currency || 'USD', personId: (r as any).person_id || undefined, locked: (r as any).locked ?? true,
        confirmed: (r as any).confirmed ?? false,
      })));
      if (catRes.data) setBudgetCategories(catRes.data.map(r => ({ id: r.id, name: r.name, budgeted: Number(r.budgeted), icon: r.icon, currency: (r as any).currency || 'USD', accountId: (r as any).account_id || undefined, dueDate: (r as any).due_date ?? null, isRecurring: (r as any).is_recurring ?? false, locked: (r as any).locked ?? true, paymentFrequency: (r as any).payment_frequency || 'monthly', nextPaymentDate: (r as any).next_payment_date || undefined, personId: (r as any).person_id || undefined, paused: (r as any).paused ?? false, category: (r as any).category || '' })));
      if (debtRes.data) setDebts(debtRes.data.map(r => ({ id: r.id, name: r.name, icon: (r as any).icon || '💳', balance: Number(r.balance), minimumPayment: Number(r.minimum_payment), interestRate: Number(r.interest_rate), currency: (r as any).currency || 'USD', locked: (r as any).locked ?? true, personId: (r as any).person_id || undefined, paymentFrequency: (r as any).payment_frequency || 'monthly', nextPaymentDate: (r as any).next_payment_date || undefined, accountId: (r as any).account_id || undefined, paused: (r as any).paused ?? false, priority: (r as any).priority || 'medium' })));
      if (goalRes.data) setGoals(goalRes.data.map(r => ({ id: r.id, name: r.name, icon: r.icon, targetAmount: Number(r.target_amount), savedAmount: Number(r.saved_amount), deadline: r.deadline || undefined, color: r.color, currency: (r as any).currency || 'USD', locked: (r as any).locked ?? true })));
      if (accRes.data) setAccounts(accRes.data.map(r => ({ id: r.id, name: r.name, type: r.type, balance: Number(r.balance), icon: r.icon, locked: (r as any).locked ?? false, currency: ((r as any).currency || 'USD') as Currency })));
      if (peopleRes.data) setPeople(peopleRes.data.map(r => ({ id: r.id, name: r.name, relationship: r.relationship })));
      if (subRes.data) setSubscriptions(subRes.data.map(r => ({
        id: r.id, name: r.name, amount: Number(r.amount), billingCycle: r.billing_cycle as any,
        category: r.category, icon: r.icon, nextBillingDate: r.next_billing_date,
        accountId: r.budget_account_id || undefined, active: r.active, currency: r.currency as any,
        locked: (r as any).locked ?? true,
      })));
      if (riRes.data) setRecurringIncomes(riRes.data.map(r => ({
        id: r.id, name: r.name, amount: Number(r.amount), category: r.category,
        frequency: r.frequency as any, nextPayDate: r.next_pay_date, recurring: r.recurring,
        accountId: r.budget_account_id, icon: r.icon, locked: r.locked, currency: (r as any).currency || 'USD',
      })));
      if (settRes.data) {
        setSettingsId(settRes.data.id);
        setExtraPaymentState(Number(settRes.data.extra_payment));
        setSubscriptionCategories(settRes.data.subscription_categories as string[]);
        setIncomeCategories(settRes.data.income_categories as string[]);
        setAccountTypes(settRes.data.account_types as any[]);
      } else {
        // Create default settings
        const { data } = await supabase.from('budget_user_settings').insert({ user_id: userId }).select().single();
        if (data) setSettingsId(data.id);
      }
    } catch (err) {
      console.error('Budget fetch error:', err);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Auto-advance stale next payment dates to the next future occurrence
  const hasAutoAdvanced = useRef(false);
  useEffect(() => {
    if (loading || hasAutoAdvanced.current || !userId) return;
    hasAutoAdvanced.current = true;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const advanceDate = (dateStr: string, freq: string): string | null => {
      let d = new Date(dateStr + 'T00:00:00');
      if (d >= today) return null;
      let safety = 0;
      while (d < today && safety < 200) {
        switch (freq) {
          case 'weekly': d = addWeeks(d, 1); break;
          case 'biweekly': d = addWeeks(d, 2); break;
          case 'quarterly': d = addMonths(d, 3); break;
          case 'yearly': d = addMonths(d, 12); break;
          default: d = addMonths(d, 1); break;
        }
        safety++;
      }
      return d.toISOString().split('T')[0];
    };

    const dbUpdates: PromiseLike<any>[] = [];
    let subChanged = false, catChanged = false, debtChanged = false, incChanged = false;

    subscriptions.forEach(s => {
      if (!s.active || !s.nextBillingDate) return;
      const newDate = advanceDate(s.nextBillingDate, s.billingCycle);
      if (newDate) { s.nextBillingDate = newDate; subChanged = true; dbUpdates.push(supabase.from('budget_subscriptions').update({ next_billing_date: newDate } as any).eq('id', s.id).then()); }
    });

    budgetCategories.forEach(c => {
      if (!c.isRecurring || c.paused || !c.nextPaymentDate) return;
      const newDate = advanceDate(c.nextPaymentDate, c.paymentFrequency || 'monthly');
      if (newDate) { c.nextPaymentDate = newDate; catChanged = true; dbUpdates.push(supabase.from('budget_categories').update({ next_payment_date: newDate } as any).eq('id', c.id).then()); }
    });

    debts.forEach(d => {
      if (d.paused || !d.nextPaymentDate) return;
      const newDate = advanceDate(d.nextPaymentDate, d.paymentFrequency || 'monthly');
      if (newDate) { d.nextPaymentDate = newDate; debtChanged = true; dbUpdates.push(supabase.from('budget_debts').update({ next_payment_date: newDate } as any).eq('id', d.id).then()); }
    });

    recurringIncomes.forEach(r => {
      if (!r.recurring || !r.nextPayDate) return;
      const newDate = advanceDate(r.nextPayDate, r.frequency);
      if (newDate) { r.nextPayDate = newDate; incChanged = true; dbUpdates.push(supabase.from('budget_recurring_incomes').update({ next_pay_date: newDate } as any).eq('id', r.id).then()); }
    });

    if (dbUpdates.length > 0) {
      Promise.all(dbUpdates).then(() => {
        if (subChanged) setSubscriptions(prev => [...prev]);
        if (catChanged) setBudgetCategories(prev => [...prev]);
        if (debtChanged) setDebts(prev => [...prev]);
        if (incChanged) setRecurringIncomes(prev => [...prev]);
        console.log(`Auto-advanced ${dbUpdates.length} stale payment date(s)`);
      });
    }
  }, [loading, userId, subscriptions, budgetCategories, debts, recurringIncomes]);

  // Helper to update settings
  const updateSettings = useCallback(async (updates: Record<string, any>) => {
    if (!userId) return;
    if (settingsId) {
      await supabase.from('budget_user_settings').update(updates).eq('id', settingsId);
    }
  }, [userId, settingsId]);

  // --- Transactions ---
  const addTransaction = async (t: Omit<Transaction, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_transactions').insert({
      user_id: userId, type: t.type, amount: t.amount, category: t.category,
      description: t.description, date: t.date, budget_account_id: t.accountId || null,
      currency: t.currency || 'USD', person_id: t.personId || null, locked: true,
    } as any).select().single();
    if (data) {
      setTransactions(prev => [{ id: data.id, type: data.type as any, amount: Number(data.amount), category: data.category, description: data.description, date: data.date, accountId: data.budget_account_id || undefined, currency: (data as any).currency || 'USD', personId: (data as any).person_id || undefined, locked: true, confirmed: false }, ...prev]);
      // Auto-update linked bank account balance
      if (t.accountId) {
        const acct = accounts.find(a => a.id === t.accountId);
        if (acct) {
          const txCurrency = t.currency || 'USD';
          const acctCurrency = acct.currency || 'USD';
          const convertedAmount = await convertCurrency(t.amount, txCurrency, acctCurrency);
          const adjustment = t.type === 'income' ? convertedAmount : -convertedAmount;
          const newBalance = acct.balance + adjustment;
          await supabase.from('budget_bank_accounts').update({ balance: newBalance } as any).eq('id', acct.id);
          setAccounts(prev => prev.map(a => a.id === acct.id ? { ...a, balance: newBalance } : a));
        }
      }
    }
  };
  const updateTransaction = async (t: Transaction) => {
    await supabase.from('budget_transactions').update({
      type: t.type, amount: t.amount, category: t.category,
      description: t.description, date: t.date, budget_account_id: t.accountId || null,
      currency: t.currency || 'USD', person_id: t.personId || null, locked: t.locked ?? true,
      confirmed: t.confirmed ?? false,
    } as any).eq('id', t.id);
    setTransactions(prev => prev.map(x => x.id === t.id ? t : x));
  };
  const deleteTransaction = async (id: string) => {
    // Reverse the balance adjustment on the linked account
    const tx = transactions.find(t => t.id === id);
    if (tx?.accountId) {
      const acct = accounts.find(a => a.id === tx.accountId);
      if (acct) {
        const txCurrency = tx.currency || 'USD';
        const acctCurrency = acct.currency || 'USD';
        const convertedAmount = await convertCurrency(tx.amount, txCurrency, acctCurrency);
        const reversal = tx.type === 'income' ? -convertedAmount : convertedAmount;
        const newBalance = acct.balance + reversal;
        await supabase.from('budget_bank_accounts').update({ balance: newBalance } as any).eq('id', acct.id);
        setAccounts(prev => prev.map(a => a.id === acct.id ? { ...a, balance: newBalance } : a));
      }
    }
    await supabase.from('budget_transactions').delete().eq('id', id);
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  // --- Budget Categories ---
  const addBudgetCategory = async (c: Omit<BudgetCategory, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_categories').insert({ user_id: userId, name: c.name, budgeted: c.budgeted, icon: c.icon, currency: c.currency || 'USD', account_id: c.accountId || null, due_date: c.dueDate ?? null, is_recurring: c.isRecurring ?? false, locked: true, payment_frequency: c.paymentFrequency || 'monthly', next_payment_date: c.nextPaymentDate || null, person_id: c.personId || null, category: c.category || '' } as any).select().single();
    if (data) setBudgetCategories(prev => [...prev, { id: data.id, name: data.name, budgeted: Number(data.budgeted), icon: data.icon, currency: (data as any).currency || 'USD', accountId: (data as any).account_id || undefined, dueDate: (data as any).due_date ?? null, isRecurring: (data as any).is_recurring ?? false, locked: true, paymentFrequency: (data as any).payment_frequency || 'monthly', nextPaymentDate: (data as any).next_payment_date || undefined, personId: (data as any).person_id || undefined, paused: false, category: (data as any).category || '' }]);
  };
  const updateBudgetCategory = async (c: BudgetCategory) => {
    await supabase.from('budget_categories').update({ name: c.name, budgeted: c.budgeted, icon: c.icon, currency: c.currency || 'USD', account_id: c.accountId || null, due_date: c.dueDate ?? null, is_recurring: c.isRecurring ?? false, locked: c.locked ?? true, payment_frequency: c.paymentFrequency || 'monthly', next_payment_date: c.nextPaymentDate || null, person_id: c.personId || null, paused: c.paused ?? false, category: c.category || '' } as any).eq('id', c.id);
    setBudgetCategories(prev => prev.map(x => x.id === c.id ? c : x));
  };
  const deleteBudgetCategory = async (id: string) => {
    await supabase.from('budget_categories').delete().eq('id', id);
    setBudgetCategories(prev => prev.filter(c => c.id !== id));
  };

  // --- Debts ---
  const addDebt = async (d: Omit<Debt, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_debts').insert({ user_id: userId, name: d.name, icon: d.icon || '💳', balance: d.balance, minimum_payment: d.minimumPayment, interest_rate: d.interestRate, currency: d.currency || 'USD', locked: true, person_id: d.personId || null, payment_frequency: d.paymentFrequency || 'monthly', next_payment_date: d.nextPaymentDate || null, account_id: d.accountId || null, paused: d.paused ?? false, priority: d.priority || 'medium' } as any).select().single();
    if (data) setDebts(prev => [...prev, { id: data.id, name: data.name, icon: (data as any).icon || '💳', balance: Number(data.balance), minimumPayment: Number(data.minimum_payment), interestRate: Number(data.interest_rate), currency: (data as any).currency || 'USD', locked: true, personId: (data as any).person_id || undefined, paymentFrequency: (data as any).payment_frequency || 'monthly', nextPaymentDate: (data as any).next_payment_date || undefined, accountId: (data as any).account_id || undefined, paused: (data as any).paused ?? false, priority: (data as any).priority || 'medium' }]);
  };
  const updateDebt = async (d: Debt) => {
    await supabase.from('budget_debts').update({ name: d.name, icon: d.icon || '💳', balance: d.balance, minimum_payment: d.minimumPayment, interest_rate: d.interestRate, currency: d.currency || 'USD', locked: d.locked ?? true, person_id: d.personId || null, payment_frequency: d.paymentFrequency || 'monthly', next_payment_date: d.nextPaymentDate || null, account_id: d.accountId || null, paused: d.paused ?? false, priority: d.priority || 'medium' } as any).eq('id', d.id);
    setDebts(prev => prev.map(x => x.id === d.id ? d : x));
  };
  const deleteDebt = async (id: string) => {
    await supabase.from('budget_debts').delete().eq('id', id);
    setDebts(prev => prev.filter(d => d.id !== id));
  };
  const setExtraPayment = async (amount: number) => {
    setExtraPaymentState(amount);
    await updateSettings({ extra_payment: amount });
  };

  // --- Goals ---
  const addGoal = async (g: Omit<FinancialGoal, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_goals').insert({ user_id: userId, name: g.name, icon: g.icon, target_amount: g.targetAmount, saved_amount: g.savedAmount, deadline: g.deadline || null, color: g.color, currency: g.currency || 'USD', locked: true } as any).select().single();
    if (data) setGoals(prev => [...prev, { id: data.id, name: data.name, icon: data.icon, targetAmount: Number(data.target_amount), savedAmount: Number(data.saved_amount), deadline: data.deadline || undefined, color: data.color, currency: (data as any).currency || 'USD', locked: true }]);
  };
  const updateGoal = async (g: FinancialGoal) => {
    await supabase.from('budget_goals').update({ name: g.name, icon: g.icon, target_amount: g.targetAmount, saved_amount: g.savedAmount, deadline: g.deadline || null, color: g.color, currency: g.currency || 'USD', locked: g.locked ?? true } as any).eq('id', g.id);
    setGoals(prev => prev.map(x => x.id === g.id ? g : x));
  };
  const deleteGoal = async (id: string) => {
    await supabase.from('budget_goals').delete().eq('id', id);
    setGoals(prev => prev.filter(g => g.id !== id));
  };

  // --- Accounts ---
  const addAccount = async (a: Omit<BankAccount, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_bank_accounts').insert({ user_id: userId, name: a.name, type: a.type, balance: a.balance, icon: a.icon, locked: false, currency: a.currency || 'USD' } as any).select().single();
    if (data) setAccounts(prev => [...prev, { id: data.id, name: data.name, type: data.type, balance: Number(data.balance), icon: data.icon, locked: false, currency: ((data as any).currency || 'USD') as Currency }]);
  };
  const updateAccount = async (a: BankAccount) => {
    await supabase.from('budget_bank_accounts').update({ name: a.name, type: a.type, balance: a.balance, icon: a.icon, locked: a.locked ?? false, currency: a.currency || 'USD' } as any).eq('id', a.id);
    setAccounts(prev => prev.map(x => x.id === a.id ? a : x));
  };
  const deleteAccount = async (id: string) => {
    await supabase.from('budget_bank_accounts').delete().eq('id', id);
    setAccounts(prev => prev.filter(a => a.id !== id));
  };
  const transferFunds = async (fromId: string, toId: string, amount: number, description?: string, category?: string, convertedAmount?: number, date?: string) => {
    if (!userId) return;
    const fromAcc = accounts.find(a => a.id === fromId);
    const toAcc = accounts.find(a => a.id === toId);
    if (!fromAcc || !toAcc) return;

    // Use converted amount if provided (cross-currency), otherwise same amount
    const receiveAmount = convertedAmount ?? amount;

    await Promise.all([
      supabase.from('budget_bank_accounts').update({ balance: fromAcc.balance - amount }).eq('id', fromId),
      supabase.from('budget_bank_accounts').update({ balance: toAcc.balance + receiveAmount }).eq('id', toId),
    ]);
    setAccounts(prev => prev.map(a => {
      if (a.id === fromId) return { ...a, balance: a.balance - amount };
      if (a.id === toId) return { ...a, balance: a.balance + receiveAmount };
      return a;
    }));

    const now = new Date();
    const d = date || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const fromCur = fromAcc.currency || 'USD';
    const toCur = toAcc.currency || 'USD';
    const crossCurrencyNote = fromCur !== toCur ? ` (${fromCur} → ${toCur})` : '';
    const desc = description || `Transfer to ${toAcc.name}${crossCurrencyNote}`;
    const cat = category || 'Transfer';
    const { data: txData } = await supabase.from('budget_transactions').insert([
      { user_id: userId, type: 'expense', amount, category: cat, description: desc, date: d, budget_account_id: fromId, currency: fromCur },
      { user_id: userId, type: 'income', amount: receiveAmount, category: cat, description: `Transfer from ${fromAcc.name}${crossCurrencyNote}`, date: d, budget_account_id: toId, currency: toCur },
    ]).select();
    if (txData) {
      const mapped = txData.map(r => ({ id: r.id, type: r.type as any, amount: Number(r.amount), category: r.category, description: r.description, date: r.date, accountId: r.budget_account_id || undefined, currency: (r as any).currency || 'USD' }));
      setTransactions(prev => [...mapped, ...prev]);
    }
  };

  // --- Subscriptions ---
  const addSubscription = async (s: Omit<Subscription, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_subscriptions').insert({
      user_id: userId, name: s.name, amount: s.amount, billing_cycle: s.billingCycle,
      category: s.category, icon: s.icon, next_billing_date: s.nextBillingDate,
      budget_account_id: s.accountId || null, active: s.active, currency: s.currency,
      locked: true, person_id: s.personId || null,
    } as any).select().single();
    if (data) setSubscriptions(prev => [...prev, {
      id: data.id, name: data.name, amount: Number(data.amount), billingCycle: data.billing_cycle as any,
      category: data.category, icon: data.icon, nextBillingDate: data.next_billing_date,
      accountId: data.budget_account_id || undefined, active: data.active, currency: data.currency as any,
      locked: true, personId: (data as any).person_id || undefined,
    }]);
  };
  const updateSubscription = async (s: Subscription) => {
    await supabase.from('budget_subscriptions').update({
      name: s.name, amount: s.amount, billing_cycle: s.billingCycle, category: s.category,
      icon: s.icon, next_billing_date: s.nextBillingDate, budget_account_id: s.accountId || null,
      active: s.active, currency: s.currency, locked: s.locked ?? true, person_id: s.personId || null,
    } as any).eq('id', s.id);
    setSubscriptions(prev => prev.map(x => x.id === s.id ? s : x));
  };
  const deleteSubscription = async (id: string) => {
    await supabase.from('budget_subscriptions').delete().eq('id', id);
    setSubscriptions(prev => prev.filter(s => s.id !== id));
  };

  // --- Settings-based lists ---
  const addSubscriptionCategory = async (name: string) => {
    const updated = subscriptionCategories.includes(name) ? subscriptionCategories : [...subscriptionCategories, name];
    setSubscriptionCategories(updated);
    await updateSettings({ subscription_categories: updated });
  };
  const updateSubscriptionCategory = async (oldName: string, newName: string) => {
    const updated = subscriptionCategories.map(c => c === oldName ? newName : c);
    setSubscriptionCategories(updated);
    await updateSettings({ subscription_categories: updated });
    // Also update subscriptions with old category
    const toUpdate = subscriptions.filter(s => s.category === oldName);
    for (const s of toUpdate) {
      await supabase.from('budget_subscriptions').update({ category: newName }).eq('id', s.id);
    }
    setSubscriptions(prev => prev.map(s => s.category === oldName ? { ...s, category: newName } : s));
  };
  const deleteSubscriptionCategory = async (name: string) => {
    const updated = subscriptionCategories.filter(c => c !== name);
    setSubscriptionCategories(updated);
    await updateSettings({ subscription_categories: updated });
  };
  const addIncomeCategory = async (name: string) => {
    const updated = incomeCategories.includes(name) ? incomeCategories : [...incomeCategories, name];
    setIncomeCategories(updated);
    await updateSettings({ income_categories: updated });
  };
  const deleteIncomeCategory = async (name: string) => {
    const updated = incomeCategories.filter(c => c !== name);
    setIncomeCategories(updated);
    await updateSettings({ income_categories: updated });
  };

  // --- Recurring Incomes ---
  const addRecurringIncome = async (r: Omit<RecurringIncome, 'id'>) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_recurring_incomes').insert({
      user_id: userId, name: r.name, amount: r.amount, category: r.category,
      frequency: r.frequency, next_pay_date: r.nextPayDate, recurring: r.recurring,
      budget_account_id: r.accountId, icon: r.icon, locked: r.locked, currency: r.currency || 'USD',
    } as any).select().single();
    if (data) setRecurringIncomes(prev => [...prev, {
      id: data.id, name: data.name, amount: Number(data.amount), category: data.category,
      frequency: data.frequency as any, nextPayDate: data.next_pay_date, recurring: data.recurring,
      accountId: data.budget_account_id, icon: data.icon, locked: data.locked, currency: (data as any).currency || 'USD',
    }]);
  };
  const updateRecurringIncome = async (r: RecurringIncome) => {
    await supabase.from('budget_recurring_incomes').update({
      name: r.name, amount: r.amount, category: r.category, frequency: r.frequency,
      next_pay_date: r.nextPayDate, recurring: r.recurring, budget_account_id: r.accountId,
      icon: r.icon, locked: r.locked, currency: r.currency || 'USD',
    } as any).eq('id', r.id);
    setRecurringIncomes(prev => prev.map(x => x.id === r.id ? r : x));
  };
  const deleteRecurringIncome = async (id: string) => {
    await supabase.from('budget_recurring_incomes').delete().eq('id', id);
    setRecurringIncomes(prev => prev.filter(r => r.id !== id));
  };

  // --- Account Types ---
  const addAccountType = async (t: { value: string; label: string; icon: string }) => {
    const updated = accountTypes.some(x => x.value === t.value) ? accountTypes : [...accountTypes, t];
    setAccountTypes(updated);
    await updateSettings({ account_types: updated });
  };
  const updateAccountType = async (oldValue: string, t: { value: string; label: string; icon: string }) => {
    const updated = accountTypes.map(x => x.value === oldValue ? t : x);
    setAccountTypes(updated);
    await updateSettings({ account_types: updated });
    // Update accounts with old type
    const toUpdate = accounts.filter(a => a.type === oldValue);
    for (const a of toUpdate) {
      await supabase.from('budget_bank_accounts').update({ type: t.value }).eq('id', a.id);
    }
    setAccounts(prev => prev.map(a => a.type === oldValue ? { ...a, type: t.value } : a));
  };
  const deleteAccountType = async (value: string) => {
    const updated = accountTypes.filter(t => t.value !== value);
    setAccountTypes(updated);
    await updateSettings({ account_types: updated });
  };

  // --- People ---
  const addPerson = async (p: { name: string; relationship: string }) => {
    if (!userId) return;
    const { data } = await supabase.from('budget_people').insert({ user_id: userId, name: p.name, relationship: p.relationship }).select().single();
    if (data) setPeople(prev => [...prev, { id: data.id, name: data.name, relationship: data.relationship }]);
  };

  return (
    <BudgetContext.Provider value={{
      transactions, budgetCategories, debts, extraPayment, goals, accounts, subscriptions,
      people, subscriptionCategories, incomeCategories, recurringIncomes, accountTypes, loading,
      addTransaction, updateTransaction, deleteTransaction,
      addBudgetCategory, updateBudgetCategory, deleteBudgetCategory,
      addDebt, updateDebt, deleteDebt, setExtraPayment,
      addGoal, updateGoal, deleteGoal,
      addAccount, updateAccount, deleteAccount, transferFunds,
      addSubscription, updateSubscription, deleteSubscription,
      addSubscriptionCategory, updateSubscriptionCategory, deleteSubscriptionCategory,
      addIncomeCategory, deleteIncomeCategory,
      addRecurringIncome, updateRecurringIncome, deleteRecurringIncome,
      addAccountType, updateAccountType, deleteAccountType,
      addPerson,
    }}>
      {children}
    </BudgetContext.Provider>
  );
}

export function useBudget() {
  const ctx = useContext(BudgetContext);
  if (!ctx) throw new Error('useBudget must be used within BudgetProvider');
  return ctx;
}
