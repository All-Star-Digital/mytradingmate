import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Transaction, BudgetCategory, Debt, FinancialGoal, BankAccount, Subscription, RecurringIncome } from '@/types/budget';

interface BudgetContextType {
  transactions: Transaction[];
  budgetCategories: BudgetCategory[];
  debts: Debt[];
  extraPayment: number;
  goals: FinancialGoal[];
  accounts: BankAccount[];
  subscriptions: Subscription[];
  subscriptionCategories: string[];
  incomeCategories: string[];
  recurringIncomes: RecurringIncome[];
  accountTypes: { value: string; label: string; icon: string }[];
  addTransaction: (t: Omit<Transaction, 'id'>) => void;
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
  transferFunds: (fromId: string, toId: string, amount: number, description?: string, category?: string) => void;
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
}

const BudgetContext = createContext<BudgetContextType | null>(null);

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
}

const uid = () => Math.random().toString(36).slice(2, 10);

const defaultCategories: BudgetCategory[] = [
  { id: uid(), name: 'Housing', budgeted: 1500, icon: '🏠' },
  { id: uid(), name: 'Food', budgeted: 600, icon: '🍔' },
  { id: uid(), name: 'Transportation', budgeted: 400, icon: '🚗' },
  { id: uid(), name: 'Utilities', budgeted: 200, icon: '⚡' },
  { id: uid(), name: 'Entertainment', budgeted: 150, icon: '🎬' },
  { id: uid(), name: 'Shopping', budgeted: 200, icon: '🛍️' },
  { id: uid(), name: 'Healthcare', budgeted: 100, icon: '🏥' },
  { id: uid(), name: 'Personal', budgeted: 100, icon: '💅' },
];

const sampleTransactions: Omit<Transaction, 'id'>[] = [
  { type: 'income', amount: 4200, category: 'Salary', description: 'Monthly salary', date: '2026-02-01' },
  { type: 'expense', amount: 1400, category: 'Housing', description: 'Rent payment', date: '2026-02-01' },
  { type: 'expense', amount: 85, category: 'Utilities', description: 'Electric bill', date: '2026-02-03' },
  { type: 'expense', amount: 120, category: 'Food', description: 'Grocery run', date: '2026-02-04' },
  { type: 'expense', amount: 45, category: 'Transportation', description: 'Gas', date: '2026-02-05' },
  { type: 'expense', amount: 65, category: 'Entertainment', description: 'Concert tickets', date: '2026-02-06' },
  { type: 'income', amount: 350, category: 'Freelance', description: 'Side project', date: '2026-02-07' },
  { type: 'expense', amount: 95, category: 'Food', description: 'Dinner out', date: '2026-02-08' },
  { type: 'expense', amount: 200, category: 'Shopping', description: 'New shoes', date: '2026-02-09' },
];

const defaultDebts: Debt[] = [
  { id: uid(), name: 'Credit Card', balance: 3200, minimumPayment: 80, interestRate: 19.99 },
  { id: uid(), name: 'Car Loan', balance: 12000, minimumPayment: 350, interestRate: 5.5 },
  { id: uid(), name: 'Student Loan', balance: 25000, minimumPayment: 280, interestRate: 4.5 },
];

const defaultGoals: FinancialGoal[] = [
  { id: uid(), name: '6-Month Emergency Fund', icon: '🛡️', targetAmount: 15000, savedAmount: 3200, color: 'hsl(160, 60%, 36%)' },
  { id: uid(), name: 'Dream Vacation', icon: '✈️', targetAmount: 5000, savedAmount: 1800, color: 'hsl(200, 70%, 50%)' },
];

const defaultAccounts: BankAccount[] = [
  { id: uid(), name: 'Main Checking', type: 'checking', balance: 2850, icon: '🏦' },
  { id: uid(), name: 'Bills Account', type: 'bills', balance: 1400, icon: '📄' },
  { id: uid(), name: 'Savings', type: 'savings', balance: 5200, icon: '💰' },
];

export function BudgetProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadFromStorage('budget_transactions', sampleTransactions.map(t => ({ ...t, id: uid() })))
  );
  const [budgetCategories, setBudgetCategories] = useState<BudgetCategory[]>(() =>
    loadFromStorage('budget_categories', defaultCategories)
  );
  const [debts, setDebts] = useState<Debt[]>(() =>
    loadFromStorage('budget_debts', defaultDebts)
  );
  const [extraPayment, setExtraPayment] = useState<number>(() =>
    loadFromStorage('budget_extra_payment', 200)
  );
  const [goals, setGoals] = useState<FinancialGoal[]>(() =>
    loadFromStorage('budget_goals', defaultGoals)
  );
  const [accounts, setAccounts] = useState<BankAccount[]>(() =>
    loadFromStorage('budget_accounts', defaultAccounts)
  );
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(() =>
    loadFromStorage('budget_subscriptions', [])
  );
  const [subscriptionCategories, setSubscriptionCategories] = useState<string[]>(() =>
    loadFromStorage('budget_sub_categories', ['Streaming', 'Music', 'Software', 'Cloud Storage', 'News', 'Fitness', 'Insurance', 'Utilities', 'Membership', 'Other'])
  );
  const [incomeCategories, setIncomeCategories] = useState<string[]>(() =>
    loadFromStorage('budget_income_categories', ['Salary', 'Freelance', 'Investments', 'Rental', 'Business', 'Other'])
  );
  const [recurringIncomes, setRecurringIncomes] = useState<RecurringIncome[]>(() =>
    loadFromStorage('budget_recurring_incomes', [])
  );
  const [accountTypes, setAccountTypes] = useState<{ value: string; label: string; icon: string }[]>(() =>
    loadFromStorage('budget_account_types', [
      { value: 'checking', label: 'Checking', icon: '🏦' },
      { value: 'savings', label: 'Savings', icon: '💰' },
      { value: 'bills', label: 'Bills', icon: '📄' },
      { value: 'credit', label: 'Credit Card', icon: '💳' },
      { value: 'other', label: 'Other', icon: '🏧' },
    ])
  );

  useEffect(() => { localStorage.setItem('budget_transactions', JSON.stringify(transactions)); }, [transactions]);
  useEffect(() => { localStorage.setItem('budget_categories', JSON.stringify(budgetCategories)); }, [budgetCategories]);
  useEffect(() => { localStorage.setItem('budget_debts', JSON.stringify(debts)); }, [debts]);
  useEffect(() => { localStorage.setItem('budget_extra_payment', JSON.stringify(extraPayment)); }, [extraPayment]);
  useEffect(() => { localStorage.setItem('budget_goals', JSON.stringify(goals)); }, [goals]);
  useEffect(() => { localStorage.setItem('budget_accounts', JSON.stringify(accounts)); }, [accounts]);
  useEffect(() => { localStorage.setItem('budget_subscriptions', JSON.stringify(subscriptions)); }, [subscriptions]);
  useEffect(() => { localStorage.setItem('budget_sub_categories', JSON.stringify(subscriptionCategories)); }, [subscriptionCategories]);
  useEffect(() => { localStorage.setItem('budget_income_categories', JSON.stringify(incomeCategories)); }, [incomeCategories]);
  useEffect(() => { localStorage.setItem('budget_recurring_incomes', JSON.stringify(recurringIncomes)); }, [recurringIncomes]);
  useEffect(() => { localStorage.setItem('budget_account_types', JSON.stringify(accountTypes)); }, [accountTypes]);

  const addTransaction = (t: Omit<Transaction, 'id'>) => setTransactions(prev => [{ ...t, id: uid() }, ...prev]);
  const deleteTransaction = (id: string) => setTransactions(prev => prev.filter(t => t.id !== id));
  const addBudgetCategory = (c: Omit<BudgetCategory, 'id'>) => setBudgetCategories(prev => [...prev, { ...c, id: uid() }]);
  const updateBudgetCategory = (c: BudgetCategory) => setBudgetCategories(prev => prev.map(x => x.id === c.id ? c : x));
  const deleteBudgetCategory = (id: string) => setBudgetCategories(prev => prev.filter(c => c.id !== id));
  const addDebt = (d: Omit<Debt, 'id'>) => setDebts(prev => [...prev, { ...d, id: uid() }]);
  const updateDebt = (d: Debt) => setDebts(prev => prev.map(x => x.id === d.id ? d : x));
  const deleteDebt = (id: string) => setDebts(prev => prev.filter(d => d.id !== id));
  const addGoal = (g: Omit<FinancialGoal, 'id'>) => setGoals(prev => [...prev, { ...g, id: uid() }]);
  const updateGoal = (g: FinancialGoal) => setGoals(prev => prev.map(x => x.id === g.id ? g : x));
  const deleteGoal = (id: string) => setGoals(prev => prev.filter(g => g.id !== id));
  const addAccount = (a: Omit<BankAccount, 'id'>) => setAccounts(prev => [...prev, { ...a, id: uid() }]);
  const updateAccount = (a: BankAccount) => setAccounts(prev => prev.map(x => x.id === a.id ? a : x));
  const deleteAccount = (id: string) => setAccounts(prev => prev.filter(a => a.id !== id));
  const transferFunds = (fromId: string, toId: string, amount: number, description?: string, category?: string) => {
    setAccounts(prev => prev.map(a => {
      if (a.id === fromId) return { ...a, balance: a.balance - amount };
      if (a.id === toId) return { ...a, balance: a.balance + amount };
      return a;
    }));
    const d = new Date().toISOString().slice(0, 10);
    const fromName = accounts.find(a => a.id === fromId)?.name || 'Account';
    const toName = accounts.find(a => a.id === toId)?.name || 'Account';
    const desc = description || `Transfer to ${toName}`;
    const cat = category || 'Transfer';
    setTransactions(prev => [
      { id: uid(), type: 'expense' as const, amount, category: cat, description: desc, date: d, accountId: fromId },
      { id: uid(), type: 'income' as const, amount, category: cat, description: `Transfer from ${fromName}`, date: d, accountId: toId },
      ...prev,
    ]);
  };
  const addSubscription = (s: Omit<Subscription, 'id'>) => setSubscriptions(prev => [...prev, { ...s, id: uid() }]);
  const updateSubscription = (s: Subscription) => setSubscriptions(prev => prev.map(x => x.id === s.id ? s : x));
  const deleteSubscription = (id: string) => setSubscriptions(prev => prev.filter(s => s.id !== id));
  const addSubscriptionCategory = (name: string) => setSubscriptionCategories(prev => prev.includes(name) ? prev : [...prev, name]);
  const updateSubscriptionCategory = (oldName: string, newName: string) => {
    setSubscriptionCategories(prev => prev.map(c => c === oldName ? newName : c));
    setSubscriptions(prev => prev.map(s => s.category === oldName ? { ...s, category: newName } : s));
  };
  const deleteSubscriptionCategory = (name: string) => setSubscriptionCategories(prev => prev.filter(c => c !== name));
  const addIncomeCategory = (name: string) => setIncomeCategories(prev => prev.includes(name) ? prev : [...prev, name]);
  const deleteIncomeCategory = (name: string) => setIncomeCategories(prev => prev.filter(c => c !== name));
  const addRecurringIncome = (r: Omit<RecurringIncome, 'id'>) => setRecurringIncomes(prev => [...prev, { ...r, id: uid() }]);
  const updateRecurringIncome = (r: RecurringIncome) => setRecurringIncomes(prev => prev.map(x => x.id === r.id ? r : x));
  const deleteRecurringIncome = (id: string) => setRecurringIncomes(prev => prev.filter(r => r.id !== id));
  const addAccountType = (t: { value: string; label: string; icon: string }) => setAccountTypes(prev => prev.some(x => x.value === t.value) ? prev : [...prev, t]);
  const updateAccountType = (oldValue: string, t: { value: string; label: string; icon: string }) => {
    setAccountTypes(prev => prev.map(x => x.value === oldValue ? t : x));
    setAccounts(prev => prev.map(a => a.type === oldValue ? { ...a, type: t.value } : a));
  };
  const deleteAccountType = (value: string) => setAccountTypes(prev => prev.filter(t => t.value !== value));

  return (
    <BudgetContext.Provider value={{
      transactions, budgetCategories, debts, extraPayment, goals, accounts, subscriptions, subscriptionCategories, incomeCategories, recurringIncomes, accountTypes,
      addTransaction, deleteTransaction,
      addBudgetCategory, updateBudgetCategory, deleteBudgetCategory,
      addDebt, updateDebt, deleteDebt, setExtraPayment,
      addGoal, updateGoal, deleteGoal,
      addAccount, updateAccount, deleteAccount, transferFunds,
      addSubscription, updateSubscription, deleteSubscription,
      addSubscriptionCategory, updateSubscriptionCategory, deleteSubscriptionCategory,
      addIncomeCategory, deleteIncomeCategory,
      addRecurringIncome, updateRecurringIncome, deleteRecurringIncome,
      addAccountType, updateAccountType, deleteAccountType,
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
