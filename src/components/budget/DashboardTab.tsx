import { useBudget } from '@/context/BudgetContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown, Wallet, PiggyBank, Target, CreditCard, CalendarClock, Snowflake, ArrowRight, BarChart3, ArrowLeftRight, ChevronDown, Clock } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import AffirmationCard from '@/components/budget/AffirmationCard';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend,
  RadialBarChart, RadialBar,
} from 'recharts';
import { useMemo, useState, useCallback, useEffect } from 'react';
import { useUserRole } from '@/hooks/useUserRole';
import { Badge } from '@/components/ui/badge';
import { CURRENCIES, BILLING_CYCLES } from '@/types/budget';
import { useDisplayName } from '@/hooks/useDisplayName';
import { useWidgetOrder } from '@/hooks/useWidgetOrder';
import { WidgetReorderControls, ReorderToggle } from '@/components/WidgetReorderControls';
import { BUDGET_CHART_COLORS, getCategoryColor, buildColorMap } from '@/lib/chartColors';
import CategoryColorPicker from '@/components/budget/CategoryColorPicker';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { differenceInDays } from 'date-fns';
import type { FutureExpense } from '@/components/budget/FutureExpensesTab';

const formatCurrency = (n: number, cur: string = 'USD') => {
  const sym = CURRENCIES.find(c => c.value === cur)?.symbol || '$';
  return `${sym}${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const getMonthlyAmount = (amount: number, cycle: string) => {
  switch (cycle) {
    case 'weekly': return amount * 4.33;
    case 'biweekly': return amount * 2.17;
    case 'monthly': return amount;
    case 'quarterly': return amount / 3;
    case 'yearly': return amount / 12;
    default: return amount;
  }
};

interface DashboardTabProps {
  onNavigate?: (tab: string) => void;
}

const BUDGET_DASH_SECTIONS = ['my-quote', 'stat-cards', 'all-time-summary', 'transfer-history', 'budget-vs-actual', 'monthly-trend', 'recurring-payments', 'upcoming-payments', 'future-expenses', 'debt-overview', 'goals', 'account-balances'];

const SECTION_LABELS: Record<string, string> = {
  'my-quote': 'My Quote',
  'stat-cards': 'Summary Stats',
  'all-time-summary': 'All-Time Summary',
  'transfer-history': 'Transfer History',
  'budget-vs-actual': 'Budget vs Actual & Spending',
  'monthly-trend': 'Monthly Trend',
  'recurring-payments': 'Recurring Payments',
  'upcoming-payments': 'Upcoming Payments',
  'future-expenses': 'Future Expenses',
  'debt-overview': 'Debt Snowball',
  'goals': 'Savings Goals',
  'account-balances': 'Account Balances',
};

const COLLAPSE_STORAGE_KEY = 'budget-dashboard-collapsed';

function loadCollapsed(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(COLLAPSE_STORAGE_KEY) || '{}'); } catch { return {}; }
}

export default function DashboardTab({ onNavigate = () => {} }: DashboardTabProps) {
  const { transactions, budgetCategories, goals, debts, extraPayment, subscriptions, accounts } = useBudget();
  const { user } = useAuth();
  const displayName = useDisplayName();
  const { isAdmin } = useUserRole();
  const { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder } = useWidgetOrder('budget-dashboard-widget-order', BUDGET_DASH_SECTIONS);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(loadCollapsed);
  const [futureExpenses, setFutureExpenses] = useState<FutureExpense[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    supabase.from('budget_future_expenses').select('*').eq('user_id', user.id).order('expense_date', { ascending: true })
      .then(({ data }) => {
        if (data) setFutureExpenses(data.map(d => ({ ...d, amount: Number(d.amount), reminder_days: Array.isArray(d.reminder_days) ? (d.reminder_days as number[]) : [] })));
      });
  }, [user?.id]);

  const toggleCollapse = useCallback((id: string) => {
    setCollapsed(prev => {
      const next = { ...prev, [id]: !prev[id] };
      localStorage.setItem(COLLAPSE_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const [colorKey, setColorKey] = useState(0);

  const isTransfer = (t: { category: string; description: string }) =>
    t.category.toLowerCase() === 'transfer' || t.description.toLowerCase().startsWith('transfer from') || t.description.toLowerCase().startsWith('transfer to');

  const summaryCurrencies = useMemo(() => {
    const preferred = ['AUD', 'USD'];
    const codes = new Set<string>(preferred);
    transactions.forEach(t => codes.add(t.currency || 'USD'));
    return Array.from(codes).sort((a, b) => {
      const aIndex = preferred.indexOf(a);
      const bIndex = preferred.indexOf(b);
      if (aIndex !== -1 || bIndex !== -1) {
        if (aIndex === -1) return 1;
        if (bIndex === -1) return -1;
        return aIndex - bIndex;
      }
      return a.localeCompare(b);
    });
  }, [transactions]);

  const statsByCurrency = useMemo(() => {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthlyTx = transactions.filter(t => t.date.startsWith(currentMonth));
    const byCur: Record<string, { income: number; expenses: number; transfers: number; net: number; savingsRate: number }> = {};
    summaryCurrencies.forEach(cur => {
      const txs = monthlyTx.filter(t => (t.currency || 'USD') === cur);
      const income = txs.filter(t => t.type === 'income' && !isTransfer(t)).reduce((s, t) => s + t.amount, 0);
      const expenses = txs.filter(t => t.type === 'expense' && !isTransfer(t)).reduce((s, t) => s + t.amount, 0);
      const transfers = txs.filter(t => isTransfer(t) && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      byCur[cur] = { income, expenses, transfers, net: income - expenses, savingsRate: income > 0 ? ((income - expenses) / income) * 100 : 0 };
    });
    return byCur;
  }, [transactions, summaryCurrencies]);

  const allTimeStatsByCurrency = useMemo(() => {
    const byCur: Record<string, { income: number; expenses: number; transfers: number; net: number; txCount: number }> = {};
    summaryCurrencies.forEach(cur => {
      const txs = transactions.filter(t => (t.currency || 'USD') === cur);
      const income = txs.filter(t => t.type === 'income' && !isTransfer(t)).reduce((s, t) => s + t.amount, 0);
      const expenses = txs.filter(t => t.type === 'expense' && !isTransfer(t)).reduce((s, t) => s + t.amount, 0);
      const transfers = txs.filter(t => isTransfer(t) && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      byCur[cur] = { income, expenses, transfers, net: income - expenses, txCount: txs.length };
    });
    return byCur;
  }, [transactions, summaryCurrencies]);

  const transferHistory = useMemo(() => {
    return transactions
      .filter(t => isTransfer(t) && t.type === 'expense')
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(t => {
        const fromAcc = accounts.find(a => a.id === t.accountId);
        // Find matching income transfer on same date
        const matchingIncome = transactions.find(
          m => isTransfer(m) && m.type === 'income' && m.date === t.date && m.id !== t.id &&
          (m.description?.includes(fromAcc?.name || '___') || t.description?.includes(accounts.find(a => a.id === m.accountId)?.name || '___'))
        );
        const toAcc = matchingIncome ? accounts.find(a => a.id === matchingIncome.accountId) : null;
        return {
          id: t.id,
          date: t.date,
          amount: t.amount,
          currency: t.currency || 'USD',
          fromName: fromAcc?.name || 'Unknown',
          fromIcon: fromAcc?.icon || '🏦',
          toName: toAcc?.name || 'Unknown',
          toIcon: toAcc?.icon || '🏦',
          receivedAmount: matchingIncome?.amount,
          receivedCurrency: matchingIncome?.currency || 'USD',
          description: t.description || '',
        };
      });
  }, [transactions, accounts]);

  const categorySpending = useMemo(() => {
    const map: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(t => { map[t.category] = (map[t.category] || 0) + t.amount; });
    return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [transactions]);

  const budgetVsActual = useMemo(() => {
    const spendingMap: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(t => { spendingMap[t.category] = (spendingMap[t.category] || 0) + t.amount; });
    return budgetCategories.map(c => ({ name: c.name, budgeted: c.budgeted, spent: spendingMap[c.name] || 0 }));
  }, [transactions, budgetCategories]);

  const monthlyTrend = useMemo(() => {
    const map: Record<string, { income: number; expense: number }> = {};
    transactions.forEach(t => {
      const month = t.date.slice(0, 7);
      if (!map[month]) map[month] = { income: 0, expense: 0 };
      map[month][t.type] += t.amount;
    });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([month, data]) => ({
      month: new Date(month + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      Income: data.income, Expenses: data.expense,
    }));
  }, [transactions]);

  // Combined recurring payments: subscriptions + recurring budget categories
  const allRecurringData = useMemo(() => {
    const map: Record<string, number> = {};
    // Subscriptions — group by category
    subscriptions.filter(s => s.active).forEach(s => {
      const monthly = getMonthlyAmount(s.amount, s.billingCycle);
      const cat = s.category || 'Other';
      map[cat] = (map[cat] || 0) + monthly;
    });
    // Recurring budget categories — group by category if set, else "Recurring Bills"
    budgetCategories.filter(c => c.isRecurring && !c.paused).forEach(c => {
      const monthly = getMonthlyAmount(c.budgeted, c.paymentFrequency || 'monthly');
      const cat = c.category || 'Recurring Bills';
      map[cat] = (map[cat] || 0) + monthly;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 })).sort((a, b) => b.value - a.value);
  }, [subscriptions, budgetCategories]);

  const totalMonthlyRecurring = allRecurringData.reduce((s, c) => s + c.value, 0);

  // Upcoming payments: combine subscriptions + recurring categories + goal recurring payments
  const upcomingPayments = useMemo(() => {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const items: { id: string; name: string; icon: string; category: string; billingCycle: string; amount: number; currency: string; diffDays: number; source: string }[] = [];

    // Subscriptions
    subscriptions.filter(s => s.active).forEach(s => {
      const next = new Date(s.nextBillingDate);
      const diffDays = Math.ceil((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 14) {
        items.push({ id: s.id, name: s.name, icon: s.icon, category: s.category, billingCycle: s.billingCycle, amount: s.amount, currency: s.currency || 'USD', diffDays, source: 'subscription' });
      }
    });

    // Recurring budget categories
    budgetCategories.filter(c => c.isRecurring && !c.paused && c.nextPaymentDate).forEach(c => {
      const next = new Date(c.nextPaymentDate!);
      const diffDays = Math.ceil((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays <= 14) {
        items.push({ id: c.id, name: c.name, icon: c.icon, category: 'Budget', billingCycle: c.paymentFrequency || 'monthly', amount: c.budgeted, currency: c.currency || 'USD', diffDays, source: 'category' });
      }
    });

    return items.sort((a, b) => a.diffDays - b.diffDays);
  }, [subscriptions, budgetCategories]);

  const debtData = useMemo(() => debts.map(d => ({ name: d.name, balance: d.balance, rate: d.interestRate, minPayment: d.minimumPayment })).sort((a, b) => a.balance - b.balance), [debts]);
  const totalDebt = debts.reduce((s, d) => s + d.balance, 0);
  const totalMinPayments = debts.reduce((s, d) => s + d.minimumPayment, 0);

  const goalsRadialData = useMemo(() => goals.map((g, i) => ({
    name: g.name, icon: g.icon, value: g.targetAmount > 0 ? Math.round((g.savedAmount / g.targetAmount) * 100) : 0,
    saved: g.savedAmount, target: g.targetAmount, fill: g.color || BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length],
  })), [goals]);

  const totalAccountBalance = accounts.reduce((s, a) => s + a.balance, 0);

  const currencyKeys = Object.keys(statsByCurrency).sort();
  const statCardDefs = [
    { label: 'Monthly Income', key: 'income' as const, icon: TrendingUp, className: 'text-profit' },
    { label: 'Monthly Expenses', key: 'expenses' as const, icon: TrendingDown, className: 'text-loss' },
    { label: 'Transfers', key: 'transfers' as const, icon: ArrowLeftRight, className: 'text-[hsl(270,60%,65%)]' },
    { label: 'Net Balance', key: 'net' as const, icon: Wallet, className: 'text-primary' },
    { label: 'Savings Rate', key: 'savingsRate' as const, icon: PiggyBank, className: 'text-primary', isSuffix: '%' },
  ];

  const wrapCollapsible = (sectionId: string, idx: number, label: string, content: React.ReactNode) => {
    const isOpen = !collapsed[sectionId];
    const reorderHandle = isReordering ? (
      <WidgetReorderControls id={sectionId} isFirst={idx === 0} isLast={idx === order.length - 1} onMoveUp={moveUp} onMoveDown={moveDown} />
    ) : null;

    return (
      <Collapsible key={sectionId} open={isOpen} onOpenChange={() => toggleCollapse(sectionId)}>
        <div className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
          {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">{label}</span></div>}
          <CollapsibleTrigger asChild>
            <button className="w-full flex items-center justify-between py-1.5 px-1 rounded-md hover:bg-muted/30 transition-colors group mb-1">
              <span className="text-sm font-semibold text-muted-foreground">{label}</span>
              <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`} />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>{content}</CollapsibleContent>
        </div>
      </Collapsible>
    );
  };

  const renderSection = (sectionId: string, idx: number) => {
    const label = SECTION_LABELS[sectionId] || sectionId;

    switch (sectionId) {
      case 'my-quote':
        return wrapCollapsible(sectionId, idx, label, <AffirmationCard page="budget-dashboard" />);

      case 'stat-cards':
        return wrapCollapsible(sectionId, idx, label, (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {statCardDefs.map(s => (
              <Card key={s.label} className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
                <CardContent className="pt-5 pb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{s.label}</span>
                    <s.icon className={`h-4 w-4 ${s.className}`} />
                  </div>
                  <div className="space-y-0.5">
                    {currencyKeys.map(cur => {
                      const val = statsByCurrency[cur]?.[s.key] || 0;
                      return (
                        <p key={cur} className={`text-xl font-bold tracking-tight font-mono ${s.className}`}>
                          {s.isSuffix ? `${val.toFixed(1)}${s.isSuffix}` : `${val < 0 ? '-' : ''}${formatCurrency(val, cur)}`}
                          {currencyKeys.length > 1 && <span className="text-xs font-normal text-muted-foreground ml-1">{cur}</span>}
                        </p>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ));

      case 'all-time-summary': {
        const allTimeCurKeys = Object.keys(allTimeStatsByCurrency).sort();
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardContent className="pt-4">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Income', key: 'income' as const, cls: 'text-profit' },
                  { label: 'Total Expenses', key: 'expenses' as const, cls: 'text-loss' },
                  { label: 'Total Transfers', key: 'transfers' as const, cls: 'text-[hsl(270,60%,65%)]' },
                  { label: 'Net Balance', key: 'net' as const, cls: '' },
                  { label: 'Transactions', key: 'txCount' as const, cls: 'text-primary' },
                ].map(item => (
                  <div key={item.label} className="p-3 rounded-lg bg-muted/30">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{item.label}</p>
                    {item.key === 'txCount' ? (
                      <p className="text-lg font-bold font-mono text-primary">{transactions.length}</p>
                    ) : (
                      <div className="space-y-0.5">
                        {allTimeCurKeys.map(cur => {
                          const val = allTimeStatsByCurrency[cur]?.[item.key] || 0;
                          const colorCls = item.key === 'net' ? (val >= 0 ? 'text-profit' : 'text-loss') : item.cls;
                          return (
                            <p key={cur} className={`text-lg font-bold font-mono ${colorCls}`}>
                              {`${val < 0 ? '-' : ''}${formatCurrency(val, cur)}`}
                              {allTimeCurKeys.length > 1 && <span className="text-xs font-normal text-muted-foreground ml-1">{cur}</span>}
                            </p>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ));
      }

      case 'transfer-history':
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardContent className="pt-4">
              {transferHistory.length > 0 ? (
                <div className="space-y-1">
                  {transferHistory.slice(0, 10).map(t => {
                    const sym = CURRENCIES.find(c => c.value === t.currency)?.symbol || '$';
                    const isCrossCurrency = t.receivedCurrency && t.receivedCurrency !== t.currency;
                    const recSym = isCrossCurrency ? (CURRENCIES.find(c => c.value === t.receivedCurrency)?.symbol || '$') : sym;
                    return (
                      <div key={t.id} className="flex items-center justify-between py-2.5 px-2 rounded-lg hover:bg-muted/30 transition-colors border-l-2 border-l-[hsl(270,60%,55%)]">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 text-sm">
                            <span>{t.fromIcon}</span>
                            <span className="font-medium truncate max-w-[80px]">{t.fromName}</span>
                            <ArrowRight className="h-3.5 w-3.5 text-[hsl(270,60%,65%)] shrink-0" />
                            <span>{t.toIcon}</span>
                            <span className="font-medium truncate max-w-[80px]">{t.toName}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono font-semibold text-[hsl(270,60%,65%)]">
                            {sym}{t.amount.toFixed(2)}
                            {isCrossCurrency && t.receivedAmount && (
                              <span className="text-xs text-muted-foreground ml-1">→ {recSym}{t.receivedAmount.toFixed(2)}</span>
                            )}
                          </span>
                          <span className="text-xs text-muted-foreground">{t.date}</span>
                        </div>
                      </div>
                    );
                  })}
                  {transferHistory.length > 10 && (
                    <p className="text-xs text-muted-foreground text-center pt-2">+{transferHistory.length - 10} more transfers</p>
                  )}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">No transfers yet</p>
              )}
            </CardContent>
          </Card>
        ));

      case 'budget-vs-actual':
        return wrapCollapsible(sectionId, idx, label, (
          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
              <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('budget')}>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Budget vs Actual</CardTitle>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
                </div>
              </CardHeader>
              <CardContent>
                {budgetVsActual.length > 0 ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={budgetVsActual} barGap={2}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip formatter={(value: number) => formatCurrency(value)} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                      <Bar dataKey="budgeted" fill="hsl(210, 100%, 50%)" radius={[4, 4, 0, 0]} opacity={0.3} />
                      <Bar dataKey="spent" fill="hsl(210, 100%, 50%)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <p className="text-muted-foreground text-center py-20">No budget categories yet</p>}
              </CardContent>
            </Card>
            <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
              <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('budget')}>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Spending by Category</CardTitle>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
                </div>
              </CardHeader>
              <CardContent>
                {categorySpending.length > 0 ? (
                  <div className="w-full">
                    <div className="flex items-center justify-center">
                      <ResponsiveContainer width="100%" height={220}>
                        <PieChart>
                          <Pie data={categorySpending} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={3} dataKey="value">
                            {categorySpending.map((d) => <Cell key={d.name} fill={getCategoryColor(d.name)} />)}
                          </Pie>
                          <Tooltip formatter={(value: number) => formatCurrency(value)} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-1.5 mt-2">
                      {categorySpending.map((item) => {
                        const total = categorySpending.reduce((s, d) => s + d.value, 0);
                        const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0';
                        return (
                          <div key={item.name} className="flex items-center gap-2 text-sm">
                            <CategoryColorPicker
                              categoryName={item.name}
                              currentColor={getCategoryColor(item.name)}
                              onColorChange={() => setColorKey(k => k + 1)}
                            />
                            <span className="flex-1 truncate text-muted-foreground text-xs">{item.name}</span>
                            <span className="text-[10px] text-muted-foreground tabular-nums">{pct}%</span>
                            <span className="font-mono text-xs font-semibold tabular-nums w-20 text-right">{formatCurrency(item.value)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : <p className="text-muted-foreground py-20">No expenses yet</p>}
              </CardContent>
            </Card>
          </div>
        ));

      case 'monthly-trend':
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardContent className="pt-4">
              {monthlyTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={monthlyTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                    <Legend />
                    <Line type="monotone" dataKey="Income" stroke="hsl(145, 80%, 42%)" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="Expenses" stroke="hsl(0, 85%, 55%)" strokeWidth={2.5} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <p className="text-muted-foreground text-center py-16">Add transactions to see trends</p>}
            </CardContent>
          </Card>
        ));

      case 'recurring-payments':
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('subscriptions')}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><CalendarClock className="h-4 w-4 text-primary" /> Recurring Payments</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted-foreground">{formatCurrency(totalMonthlyRecurring)}/mo</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex items-center justify-center">
              {allRecurringData.length > 0 ? (
                <div className="w-full flex items-center gap-4">
                  <ResponsiveContainer width="50%" height={220}>
                    <PieChart>
                      <Pie data={allRecurringData} cx="50%" cy="50%" innerRadius={45} outerRadius={80} paddingAngle={3} dataKey="value">
                        {allRecurringData.map((d) => <Cell key={d.name} fill={getCategoryColor(d.name)} />)}
                      </Pie>
                      <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-1.5">
                    {allRecurringData.map((cat) => (
                      <div key={cat.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <CategoryColorPicker categoryName={cat.name} currentColor={getCategoryColor(cat.name)} />
                          <span className="text-xs">{cat.name}</span>
                        </div>
                        <span className="text-xs font-mono text-muted-foreground">{formatCurrency(cat.value)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : <p className="text-muted-foreground py-16 text-sm">No recurring payments</p>}
            </CardContent>
          </Card>
        ));

      case 'upcoming-payments':
        if (upcomingPayments.length === 0) return null;
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardContent className="pt-4">
              <div className="space-y-2">
                {upcomingPayments.map(s => {
                  const currencyInfo = CURRENCIES.find(c => c.value === s.currency) || CURRENCIES[0];
                  const isUrgent = s.diffDays <= 3;
                  return (
                    <div key={`${s.source}-${s.id}`} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{s.icon}</span>
                        <div>
                          <p className="text-sm font-medium">{s.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {s.category} · {s.billingCycle}
                            {s.source === 'category' && <Badge variant="outline" className="ml-1.5 text-[8px] h-3.5 px-1">Budget</Badge>}
                            {s.source === 'subscription' && <Badge variant="outline" className="ml-1.5 text-[8px] h-3.5 px-1">Sub</Badge>}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono font-semibold">{currencyInfo.symbol}{s.amount.toFixed(2)}</span>
                        <Badge variant={isUrgent ? 'destructive' : 'secondary'} className="text-[10px] px-1.5">
                          {s.diffDays === 0 ? 'Today' : s.diffDays === 1 ? 'Tomorrow' : `${s.diffDays}d`}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ));

      case 'future-expenses': {
        if (!isAdmin) return null;
        const upcoming = futureExpenses.filter(e => {
          const d = differenceInDays(new Date(e.expense_date + 'T00:00:00'), new Date());
          return d >= 0;
        }).slice(0, 5);
        if (upcoming.length === 0) return null;
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('future-expenses')}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /> Future Expenses</CardTitle>
                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {upcoming.map(exp => {
                  const daysUntil = differenceInDays(new Date(exp.expense_date + 'T00:00:00'), new Date());
                  const currencyInfo = CURRENCIES.find(c => c.value === exp.currency) || CURRENCIES[0];
                  return (
                    <div key={exp.id} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-lg">{exp.icon}</span>
                        <div>
                          <p className="text-sm font-medium">{exp.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {exp.category} · {new Date(exp.expense_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono font-semibold">{currencyInfo.symbol}{exp.amount.toFixed(2)}</span>
                        <Badge variant={daysUntil <= 7 ? 'destructive' : 'secondary'} className="text-[10px] px-1.5">
                          {daysUntil === 0 ? 'Today' : `${daysUntil}d`}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        ));
      }

      case 'debt-overview':
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('debt')}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Snowflake className="h-4 w-4 text-primary" /> Debt Snowball</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted-foreground">{formatCurrency(totalDebt)} total</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {debtData.length > 0 ? (
                <div className="space-y-4">
                  <ResponsiveContainer width="100%" height={Math.max(160, debtData.length * 40)}>
                    <BarChart data={debtData} layout="vertical" barSize={18} margin={{ left: 10 }}>
                      <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 10, width: 100 }} axisLine={false} tickLine={false} width={110} interval={0} />
                      <Tooltip formatter={(value: number, name: string) => [formatCurrency(value), name === 'balance' ? 'Balance' : 'Min Payment']} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                      <Bar dataKey="balance" fill="hsl(0, 85%, 55%)" radius={[0, 4, 4, 0]} opacity={0.8} />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-1 border-t border-border/50">
                    <span>Min payments: {formatCurrency(totalMinPayments)}/mo</span>
                    <span>Extra: {formatCurrency(extraPayment)}/mo</span>
                  </div>
                  {(() => {
                    const recentDebtPayments = transactions
                      .filter(t => t.type === 'expense' && t.category === 'Debt Payment')
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .slice(0, 5);
                    if (recentDebtPayments.length === 0) return null;
                    return (
                      <div className="pt-2 border-t border-border/50">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">Recent Payments</p>
                        <div className="space-y-1">
                          {recentDebtPayments.map(t => (
                            <div key={t.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-muted/30">
                              <span className="text-muted-foreground">{t.date} · {t.description}</span>
                              <span className="font-mono font-semibold text-loss">-{formatCurrency(t.amount)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : <p className="text-muted-foreground text-center py-16 text-sm">No debts tracked</p>}
            </CardContent>
          </Card>
        ));

      case 'goals':
        if (goals.length === 0) return null;
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('goals')}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><Target className="h-4 w-4 text-profit" /> Savings Goals</CardTitle>
                <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-4">
                {goalsRadialData.map(g => (
                  <div key={g.name} className="flex items-center gap-4 p-3 rounded-lg bg-muted/30">
                    <div className="relative h-16 w-16 flex-shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadialBarChart innerRadius="70%" outerRadius="100%" data={[{ value: g.value, fill: g.fill }]} startAngle={90} endAngle={-270}>
                          <RadialBar dataKey="value" background={{ fill: 'hsl(var(--muted))' }} cornerRadius={10} />
                        </RadialBarChart>
                      </ResponsiveContainer>
                      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">{g.value}%</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{g.icon} {g.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{formatCurrency(g.saved)} / {formatCurrency(g.target)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ));

      case 'account-balances':
        if (accounts.length === 0) return null;
        return wrapCollapsible(sectionId, idx, label, (
          <Card className="bg-card/80 backdrop-blur-sm border border-border/50 shadow-sm">
            <CardHeader className="pb-2 cursor-pointer group/header" onClick={() => onNavigate('budget')}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2"><CreditCard className="h-4 w-4 text-primary" /> Account Balances</CardTitle>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-muted-foreground">{formatCurrency(totalAccountBalance)} total</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover/header:opacity-100 transition-opacity" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={accounts.map(a => ({ name: a.name, balance: a.balance, icon: a.icon }))}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                  <Bar dataKey="balance" radius={[4, 4, 0, 0]}>
                    {accounts.map((_, i) => <Cell key={i} fill={BUDGET_CHART_COLORS[i % BUDGET_CHART_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ));

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{displayName ? `${displayName}'s Budget Dashboard` : "My Budget Dashboard"}</h1>
          <p className="text-muted-foreground">Your financial overview at a glance</p>
        </div>
        <ReorderToggle isReordering={isReordering} onToggle={() => setIsReordering(!isReordering)} onReset={resetOrder} />
      </div>
      {order.map((sectionId, idx) => renderSection(sectionId, idx))}
    </div>
  );
}
