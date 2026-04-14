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
  personId?: string;
  locked?: boolean;
  confirmed?: boolean;
}

export interface BudgetCategory {
  id: string;
  name: string;
  budgeted: number;
  icon: string;
  currency?: Currency;
  accountId?: string;
  dueDate?: number | null;
  isRecurring?: boolean;
  locked?: boolean;
  paymentFrequency?: BillingCycle;
  nextPaymentDate?: string;
  personId?: string;
  paused?: boolean;
  category?: string;
}

export type DebtStatus = 'active' | 'not_started' | 'paused';

export const DEBT_STATUSES: { value: DebtStatus; label: string; color: string; icon: string }[] = [
  { value: 'active', label: 'Active', color: 'text-profit', icon: '🟢' },
  { value: 'not_started', label: 'Not Started', color: 'text-muted-foreground', icon: '⚪' },
  { value: 'paused', label: 'Paused', color: 'text-warning', icon: '🟡' },
];

export interface Debt {
  id: string;
  name: string;
  icon?: string;
  balance: number;
  minimumPayment: number;
  interestRate: number;
  currency?: Currency;
  locked?: boolean;
  paused?: boolean;
  personId?: string;
  paymentFrequency?: BillingCycle;
  nextPaymentDate?: string;
  accountId?: string;
  priority?: DebtPriority;
  status?: DebtStatus;
}

export type DebtPriority = 'high' | 'medium' | 'low';

export const DEBT_PRIORITIES: { value: DebtPriority; label: string; color: string }[] = [
  { value: 'high', label: 'High', color: 'text-loss' },
  { value: 'medium', label: 'Medium', color: 'text-warning' },
  { value: 'low', label: 'Low', color: 'text-muted-foreground' },
];

export interface FinancialGoal {
  id: string;
  name: string;
  icon: string;
  targetAmount: number;
  savedAmount: number;
  deadline?: string;
  color: string;
  currency?: Currency;
  locked?: boolean;
}

export interface BankAccount {
  id: string;
  name: string;
  type: string;
  balance: number;
  icon: string;
  locked?: boolean;
  currency?: Currency;
}

export type BillingCycle = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
export type Currency = 'USD' | 'AUD' | 'EUR' | 'GBP' | 'CAD' | 'JPY' | 'CHF' | 'NZD' | 'SGD' | 'HKD' | 'INR' | 'BRL' | 'ZAR' | 'KRW' | 'MXN' | 'SEK' | 'NOK' | 'CNY' | 'THB' | 'PHP';

export const CURRENCIES: { value: Currency; label: string; symbol: string }[] = [
  { value: 'USD', label: 'USD', symbol: '$' },
  { value: 'AUD', label: 'AUD', symbol: 'A$' },
  { value: 'EUR', label: 'EUR', symbol: '€' },
  { value: 'GBP', label: 'GBP', symbol: '£' },
  { value: 'CAD', label: 'CAD', symbol: 'C$' },
  { value: 'JPY', label: 'JPY', symbol: '¥' },
  { value: 'CHF', label: 'CHF', symbol: 'Fr' },
  { value: 'NZD', label: 'NZD', symbol: 'NZ$' },
  { value: 'SGD', label: 'SGD', symbol: 'S$' },
  { value: 'HKD', label: 'HKD', symbol: 'HK$' },
  { value: 'INR', label: 'INR', symbol: '₹' },
  { value: 'BRL', label: 'BRL', symbol: 'R$' },
  { value: 'ZAR', label: 'ZAR', symbol: 'R' },
  { value: 'KRW', label: 'KRW', symbol: '₩' },
  { value: 'MXN', label: 'MXN', symbol: 'Mex$' },
  { value: 'SEK', label: 'SEK', symbol: 'kr' },
  { value: 'NOK', label: 'NOK', symbol: 'kr' },
  { value: 'CNY', label: 'CNY', symbol: '¥' },
  { value: 'THB', label: 'THB', symbol: '฿' },
  { value: 'PHP', label: 'PHP', symbol: '₱' },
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
  locked?: boolean;
  personId?: string;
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
  EUR: 'text-yellow-400',
  GBP: 'text-purple-400',
  CAD: 'text-red-400',
  JPY: 'text-orange-400',
  CHF: 'text-teal-400',
  NZD: 'text-lime-400',
  SGD: 'text-cyan-400',
  HKD: 'text-pink-400',
  INR: 'text-amber-400',
  BRL: 'text-emerald-400',
  ZAR: 'text-rose-400',
  KRW: 'text-violet-400',
  MXN: 'text-fuchsia-400',
  SEK: 'text-sky-400',
  NOK: 'text-indigo-400',
  CNY: 'text-orange-300',
  THB: 'text-teal-300',
  PHP: 'text-cyan-300',
};
