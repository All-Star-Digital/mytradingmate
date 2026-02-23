export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  date: string;
  accountId?: string;
  currency?: Currency;
}

export interface BudgetCategory {
  id: string;
  name: string;
  budgeted: number;
  icon: string;
}

export interface Debt {
  id: string;
  name: string;
  balance: number;
  minimumPayment: number;
  interestRate: number;
  currency?: Currency;
}

export interface FinancialGoal {
  id: string;
  name: string;
  icon: string;
  targetAmount: number;
  savedAmount: number;
  deadline?: string;
  color: string;
  currency?: Currency;
}

export interface BankAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  icon: string;
}

export type BillingCycle = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
export type Currency = 'USD' | 'AUD';

export const CURRENCIES: { value: Currency; label: string; symbol: string }[] = [
  { value: 'USD', label: 'USD', symbol: '$' },
  { value: 'AUD', label: 'AUD', symbol: 'A$' },
];

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  category: string;
  icon: string;
  nextBillingDate: string;
  accountId?: string;
  active: boolean;
  currency: Currency;
}

export const BILLING_CYCLES: { value: BillingCycle; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

export const SUBSCRIPTION_CATEGORIES = [
  'Streaming', 'Music', 'Software', 'Cloud Storage', 'News',
  'Fitness', 'Insurance', 'Utilities', 'Membership', 'Other',
] as const;

export const ACCOUNT_TYPES = [
  { value: 'checking', label: 'Checking', icon: '🏦' },
  { value: 'savings', label: 'Savings', icon: '💰' },
  { value: 'bills', label: 'Bills', icon: '📄' },
  { value: 'credit', label: 'Credit Card', icon: '💳' },
  { value: 'other', label: 'Other', icon: '🏧' },
] as const;

export const GOAL_SUGGESTIONS: Omit<FinancialGoal, 'id' | 'savedAmount'>[] = [
  { name: '6-Month Emergency Fund', icon: '🛡️', targetAmount: 15000, color: 'hsl(160, 60%, 36%)' },
  { name: 'Dream Vacation', icon: '✈️', targetAmount: 5000, color: 'hsl(200, 70%, 50%)' },
  { name: 'New Car Down Payment', icon: '🚗', targetAmount: 8000, color: 'hsl(36, 90%, 55%)' },
  { name: 'Home Down Payment', icon: '🏡', targetAmount: 50000, color: 'hsl(280, 60%, 55%)' },
  { name: 'Wedding Fund', icon: '💍', targetAmount: 20000, color: 'hsl(340, 65%, 55%)' },
  { name: 'Education / Course', icon: '🎓', targetAmount: 3000, color: 'hsl(200, 70%, 50%)' },
  { name: 'Retirement Boost', icon: '🏖️', targetAmount: 10000, color: 'hsl(142, 60%, 40%)' },
  { name: 'Tech Upgrade', icon: '💻', targetAmount: 2500, color: 'hsl(220, 60%, 50%)' },
  { name: 'Side Business', icon: '🚀', targetAmount: 5000, color: 'hsl(15, 80%, 55%)' },
  { name: 'Holiday Gift Fund', icon: '🎁', targetAmount: 1500, color: 'hsl(0, 72%, 51%)' },
];

export const EXPENSE_CATEGORIES = [
  'Housing', 'Transportation', 'Food', 'Utilities', 'Insurance',
  'Healthcare', 'Entertainment', 'Shopping', 'Education', 'Personal',
  'Savings', 'Debt Payment', 'Other'
] as const;

export const INCOME_CATEGORIES = [
  'Salary', 'Freelance', 'Investments', 'Rental', 'Business', 'Other'
] as const;

export type IncomeFrequency = 'weekly' | 'biweekly' | 'monthly';

export const INCOME_FREQUENCIES: { value: IncomeFrequency; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Bi-weekly' },
  { value: 'monthly', label: 'Monthly' },
];

export interface RecurringIncome {
  id: string;
  name: string;
  amount: number;
  category: string;
  frequency: IncomeFrequency;
  nextPayDate: string;
  recurring: boolean;
  accountId: string;
  icon: string;
  locked: boolean;
  currency?: Currency;
}

export const CURRENCY_COLORS: Record<string, string> = {
  AUD: 'text-green-400',
  USD: 'text-blue-400',
};
