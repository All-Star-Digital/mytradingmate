import { useMemo, useState, useEffect, useCallback } from 'react';
import { useBudget } from '@/context/BudgetContext';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, CreditCard, DollarSign, Landmark, RefreshCcw, X } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths, differenceInDays, addWeeks, isToday, isSameMonth } from 'date-fns';
import { cn } from '@/lib/utils';
import { CURRENCIES } from '@/types/budget';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import type { FutureExpense } from '@/components/budget/FutureExpensesTab';
import type { BusinessExpense } from '@/components/budget/BusinessExpensesTab';

type PaymentEvent = {
  id: string;
  date: Date;
  title: string;
  amount: number;
  currency: string;
  icon: string;
  type: 'recurring-payment' | 'subscription' | 'debt' | 'income' | 'future-expense' | 'business-expense';
  color: string;
  meta?: string;
};

function parseLocalDate(dateStr: string): Date {
  if (dateStr && dateStr.length === 10) return new Date(dateStr + "T00:00:00");
  return new Date(dateStr);
}

function getNextPaymentDate(currentDate: string, frequency: string): Date {
  const base = parseLocalDate(currentDate);
  switch (frequency) {
    case 'weekly': return addWeeks(base, 1);
    case 'biweekly': return addWeeks(base, 2);
    case 'monthly': return addMonths(base, 1);
    case 'quarterly': return addMonths(base, 3);
    case 'yearly': return addMonths(base, 12);
    default: return addMonths(base, 1);
  }
}

function getAllFuturePaymentDates(startDate: string, frequency: string, monthsAhead: number = 24): Date[] {
  let current = parseLocalDate(startDate);
  const now = new Date();
  const currentMonthStart = startOfMonth(now);
  const horizon = addMonths(now, monthsAhead);
  const dates: Date[] = [];

  // Advance past dates but keep any in the current month
  while (current < currentMonthStart) {
    current = getNextPaymentDate(current.toISOString().split('T')[0], frequency);
  }

  // Collect future dates up to horizon
  while (current <= horizon) {
    dates.push(new Date(current));
    current = getNextPaymentDate(current.toISOString().split('T')[0], frequency);
  }

  return dates;
}

export default function BudgetCalendarTab() {
  const { budgetCategories, subscriptions, debts, recurringIncomes } = useBudget();
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [futureExpenses, setFutureExpenses] = useState<FutureExpense[]>([]);
  const [bizExpenses, setBizExpenses] = useState<BusinessExpense[]>([]);

  const fetchFutureExpenses = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase.from('budget_future_expenses').select('*').eq('user_id', user.id);
    if (data) setFutureExpenses(data.map(d => ({ ...d, amount: Number(d.amount), reminder_days: Array.isArray(d.reminder_days) ? (d.reminder_days as number[]) : [] })));
  }, [user?.id]);

  const fetchBizExpenses = useCallback(async () => {
    if (!user?.id) return;
    const { data } = await supabase.from('budget_business_expenses' as any).select('*').eq('user_id', user.id);
    if (data) setBizExpenses((data as any[]).map(d => ({ ...d, amount: Number(d.amount), reminder_days: Array.isArray(d.reminder_days) ? d.reminder_days as number[] : [], is_recurring: d.is_recurring ?? false, payment_frequency: d.payment_frequency || 'monthly', next_payment_date: d.next_payment_date || null, paused: d.paused ?? false })));
  }, [user?.id]);

  useEffect(() => { fetchFutureExpenses(); fetchBizExpenses(); }, [fetchFutureExpenses, fetchBizExpenses]);

  const allEvents = useMemo((): PaymentEvent[] => {
    const events: PaymentEvent[] = [];

    // Recurring budget categories
    budgetCategories
      .filter(c => c.isRecurring && !c.paused && c.nextPaymentDate)
      .forEach(cat => {
        const dates = getAllFuturePaymentDates(cat.nextPaymentDate!, cat.paymentFrequency || 'monthly');
        dates.forEach(date => {
          events.push({
            id: `cat-${cat.id}-${date.getTime()}`,
            date, title: cat.name, amount: cat.budgeted,
            currency: cat.currency || 'USD', icon: cat.icon,
            type: 'recurring-payment', color: 'hsl(var(--destructive))',
            meta: `${cat.paymentFrequency || 'monthly'} · ${cat.category}`,
          });
        });
      });

    // Subscriptions
    subscriptions
      .filter(s => s.active)
      .forEach(sub => {
        const dates = getAllFuturePaymentDates(sub.nextBillingDate, sub.billingCycle);
        dates.forEach(date => {
          events.push({
            id: `sub-${sub.id}-${date.getTime()}`,
            date, title: sub.name, amount: sub.amount,
            currency: sub.currency, icon: sub.icon,
            type: 'subscription', color: 'hsl(280, 67%, 55%)',
            meta: `${sub.billingCycle} · ${sub.category}`,
          });
        });
      });

    // Debts
    debts
      .filter(d => !d.paused && d.nextPaymentDate)
      .forEach(debt => {
        const dates = getAllFuturePaymentDates(debt.nextPaymentDate!, debt.paymentFrequency || 'monthly');
        dates.forEach(date => {
          events.push({
            id: `debt-${debt.id}-${date.getTime()}`,
            date, title: debt.name, amount: debt.minimumPayment,
            currency: debt.currency || 'USD', icon: '💳',
            type: 'debt', color: 'hsl(0, 84%, 60%)',
            meta: `${debt.paymentFrequency || 'monthly'} · Min payment · ${debt.priority} priority`,
          });
        });
      });

    // Recurring income
    recurringIncomes
      .filter(r => r.recurring && r.locked)
      .forEach(inc => {
        const dates = getAllFuturePaymentDates(inc.nextPayDate, inc.frequency);
        dates.forEach(date => {
          events.push({
            id: `inc-${inc.id}-${date.getTime()}`,
            date, title: inc.name, amount: inc.amount,
            currency: inc.currency || 'USD', icon: inc.icon,
            type: 'income', color: 'hsl(142, 71%, 45%)',
            meta: `${inc.frequency} · ${inc.category}`,
          });
        });
      });

    // Future expenses
    futureExpenses.forEach(exp => {
      const date = parseLocalDate(exp.expense_date);
      events.push({
        id: `future-${exp.id}`,
        date, title: exp.name, amount: exp.amount,
        currency: exp.currency, icon: exp.icon,
        type: 'future-expense', color: 'hsl(36, 90%, 55%)',
        meta: `${exp.category}${exp.description ? ' · ' + exp.description : ''}`,
      });
      // Add reminder marker events
      (exp.reminder_days || []).forEach(days => {
        const reminderDate = new Date(date);
        reminderDate.setDate(reminderDate.getDate() - days);
        if (reminderDate >= new Date()) {
          events.push({
            id: `future-rem-${exp.id}-${days}`,
            date: reminderDate, title: `⏰ ${exp.name} in ${days}d`,
            amount: exp.amount, currency: exp.currency, icon: '🔔',
            type: 'future-expense', color: 'hsl(36, 90%, 55%)',
            meta: `Reminder: ${days} days before`,
          });
        }
      });
    });

    // Business expenses (recurring ones get projected, one-off get single date)
    bizExpenses.forEach(biz => {
      if (biz.is_recurring && !biz.paused && biz.next_payment_date) {
        const dates = getAllFuturePaymentDates(biz.next_payment_date, biz.payment_frequency || 'monthly');
        dates.forEach(date => {
          events.push({
            id: `biz-${biz.id}-${date.getTime()}`,
            date, title: biz.name, amount: biz.amount,
            currency: biz.currency, icon: biz.icon,
            type: 'business-expense', color: 'hsl(220, 70%, 55%)',
            meta: `${biz.payment_frequency} · ${biz.category}`,
          });
        });
      } else {
        const date = parseLocalDate(biz.expense_date);
        events.push({
          id: `biz-${biz.id}`,
          date, title: biz.name, amount: biz.amount,
          currency: biz.currency, icon: biz.icon,
          type: 'business-expense', color: 'hsl(220, 70%, 55%)',
          meta: `${biz.category}${biz.description ? ' · ' + biz.description : ''}`,
        });
      }
    });

    return events;
  }, [budgetCategories, subscriptions, debts, recurringIncomes, futureExpenses, bizExpenses]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDay = monthStart.getDay();
  const paddedDays: (Date | null)[] = [...Array(startDay).fill(null), ...daysInMonth];

  const eventsForDate = (date: Date) => allEvents.filter(e => isSameDay(e.date, date));

  // Filtered events for the side panel — either by selected date, filter type, or both
  const selectedEvents = useMemo(() => {
    let filtered = allEvents;
    if (selectedDate) {
      filtered = filtered.filter(e => isSameDay(e.date, selectedDate));
    }
    if (filterType) {
      const monthFiltered = selectedDate ? filtered : filtered.filter(e => isSameMonth(e.date, currentMonth));
      filtered = monthFiltered.filter(e => e.type === filterType);
    }
    if (!selectedDate && !filterType) return [];
    return filtered.sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [allEvents, selectedDate, filterType, currentMonth]);

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return allEvents
      .map(e => ({ ...e, daysUntil: differenceInDays(e.date, now) }))
      .filter(e => e.daysUntil >= 0 && e.daysUntil <= 7)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [allEvents]);

  // Monthly counts by type
  const monthCounts = useMemo(() => {
    const monthEvents = allEvents.filter(e => isSameMonth(e.date, currentMonth));
    return {
      'recurring-payment': monthEvents.filter(e => e.type === 'recurring-payment').length,
      'subscription': monthEvents.filter(e => e.type === 'subscription').length,
      'debt': monthEvents.filter(e => e.type === 'debt').length,
      'income': monthEvents.filter(e => e.type === 'income').length,
      'future-expense': monthEvents.filter(e => e.type === 'future-expense').length,
      'business-expense': monthEvents.filter(e => e.type === 'business-expense').length,
      total: monthEvents.length,
    };
  }, [allEvents, currentMonth]);

  const monthSummary = useMemo(() => {
    const monthEvents = allEvents.filter(e => isSameMonth(e.date, currentMonth));
    const byType: Record<string, number> = { 'recurring-payment': 0, 'subscription': 0, 'debt': 0, 'income': 0, 'future-expense': 0, 'business-expense': 0 };
    monthEvents.forEach(e => { byType[e.type] = (byType[e.type] || 0) + e.amount; });
    return byType;
  }, [allEvents, currentMonth]);

  const handleFilterClick = (type: string) => {
    if (filterType === type) {
      setFilterType(null);
    } else {
      setFilterType(type);
      setSelectedDate(null);
    }
  };

  const panelTitle = filterType
    ? `${filterType === 'recurring-payment' ? 'Recurring Bills' : filterType === 'subscription' ? 'Subscriptions' : filterType === 'debt' ? 'Debt Payments' : filterType === 'future-expense' ? 'Future Expenses' : filterType === 'business-expense' ? 'Business Expenses' : 'Income'} — ${format(currentMonth, 'MMMM')}`
    : selectedDate
      ? format(selectedDate, 'EEEE, MMMM d, yyyy')
      : 'Select a date';

  return (
    <div className="space-y-4 max-w-6xl mx-auto animate-fade-in p-4">
      {/* Header */}
      <div className="bg-card border border-primary/20 rounded-xl px-6 py-4 glow-primary">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-primary" />
          My Calendar
        </h2>
        <p className="text-xs text-muted-foreground mt-1">
          All recurring payments, subscriptions, debts, and income dates
        </p>
      </div>

      {/* Upcoming Alert Banner */}
      {upcomingEvents.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4" /> Due Soon (Next 7 Days) — {upcomingEvents.length} item{upcomingEvents.length !== 1 ? 's' : ''}
          </h3>
          <ScrollArea className="max-h-32">
            <div className="space-y-1">
              {upcomingEvents.map(e => (
                <div key={e.id} className="flex items-center justify-between text-sm">
                  <span className="text-foreground flex items-center gap-1.5 truncate">
                    <span>{e.icon}</span>
                    <span className="truncate">{e.title}</span>
                    {e.daysUntil === 0 ? (
                      <span className="ml-2 text-xs text-amber-400 font-bold">TODAY</span>
                    ) : (
                      <span className="ml-2 text-xs text-muted-foreground">in {e.daysUntil}d</span>
                    )}
                  </span>
                  <span className="text-xs font-mono ml-2 shrink-0">
                    {CURRENCIES.find(c => c.value === e.currency)?.symbol}{e.amount.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      )}

      {/* Month Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-card border border-border rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <RefreshCcw className="w-4 h-4 text-destructive" />
            <span className="text-xs font-medium text-muted-foreground">Recurring</span>
          </div>
          <p className="text-lg font-bold text-destructive">${monthSummary['recurring-payment'].toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <Landmark className="w-4 h-4" style={{ color: 'hsl(280, 67%, 55%)' }} />
            <span className="text-xs font-medium text-muted-foreground">Subscriptions</span>
          </div>
          <p className="text-lg font-bold" style={{ color: 'hsl(280, 67%, 55%)' }}>${monthSummary['subscription'].toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <CreditCard className="w-4 h-4" style={{ color: 'hsl(0, 84%, 60%)' }} />
            <span className="text-xs font-medium text-muted-foreground">Debt</span>
          </div>
          <p className="text-lg font-bold" style={{ color: 'hsl(0, 84%, 60%)' }}>${monthSummary['debt'].toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <CalendarIcon className="w-4 h-4" style={{ color: 'hsl(36, 90%, 55%)' }} />
            <span className="text-xs font-medium text-muted-foreground">Future</span>
          </div>
          <p className="text-lg font-bold" style={{ color: 'hsl(36, 90%, 55%)' }}>${(monthSummary['future-expense'] || 0).toFixed(2)}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3">
          <div className="flex items-center gap-2 mb-1">
            <DollarSign className="w-4 h-4 text-profit" />
            <span className="text-xs font-medium text-muted-foreground">Income</span>
          </div>
          <p className="text-lg font-bold text-profit">${monthSummary['income'].toFixed(2)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendar Grid */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-bold text-foreground">{format(currentMonth, 'MMMM yyyy')}</h3>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="text-center text-[10px] font-bold text-muted-foreground py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {paddedDays.map((day, i) => {
              if (!day) return <div key={`pad-${i}`} className="aspect-square" />;
              const dayEvents = eventsForDate(day);
              const isSelected = selectedDate && isSameDay(day, selectedDate);
              const today = isToday(day);
              return (
                <button
                  key={day.toISOString()}
                  onClick={() => { setSelectedDate(day); setFilterType(null); }}
                  className={cn(
                    "aspect-square rounded-lg text-xs flex flex-col items-center justify-start p-1 transition-all relative",
                    today && "ring-1 ring-primary",
                    isSelected && "bg-primary/20 ring-2 ring-primary",
                    !isSelected && !today && "hover:bg-muted/50",
                    !isSameMonth(day, currentMonth) && "opacity-30"
                  )}
                >
                  <span className={cn("text-foreground font-medium", today && "text-primary font-bold")}>
                    {format(day, 'd')}
                  </span>
                  {dayEvents.length > 0 && (
                    <div className="flex flex-wrap gap-0.5 mt-0.5 justify-center">
                      {dayEvents.slice(0, 3).map((e, idx) => (
                        <div
                          key={`${e.id}-${idx}`}
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ background: e.color }}
                          title={e.title}
                        />
                      ))}
                      {dayEvents.length > 3 && (
                        <span className="text-[8px] text-muted-foreground">+{dayEvents.length - 3}</span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-border">
            {[
              { color: 'hsl(var(--destructive))', label: 'Recurring Bills' },
              { color: 'hsl(280, 67%, 55%)', label: 'Subscriptions' },
              { color: 'hsl(0, 84%, 60%)', label: 'Debt Payments' },
              { color: 'hsl(142, 71%, 45%)', label: 'Income' },
            ].map(l => (
              <div key={l.label} className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <span className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                {l.label}
              </div>
            ))}
          </div>
        </div>

        {/* Event Detail Panel */}
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-foreground">
              {panelTitle}
            </h3>
            {filterType && (
              <button onClick={() => setFilterType(null)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!selectedDate && !filterType ? (
            <p className="text-xs text-muted-foreground text-center py-8">Click a date or category below to view details</p>
          ) : selectedEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">No payments on this date</p>
          ) : (
            <ScrollArea className="h-[350px]">
              <div className="space-y-2">
                {selectedEvents.map(e => (
                  <div
                    key={e.id}
                    className="p-3 rounded-lg border border-border hover:border-primary/30 transition-colors"
                  >
                    <div className="flex items-start gap-2">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style={{ background: e.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-foreground flex items-center gap-1.5">
                            <span>{e.icon}</span>
                            <span className="truncate">{e.title}</span>
                          </span>
                          <span className="text-xs font-mono font-semibold shrink-0 ml-2" style={{ color: e.color }}>
                            {CURRENCIES.find(c => c.value === e.currency)?.symbol}{e.amount.toFixed(2)}
                          </span>
                        </div>
                        {e.meta && (
                          <p className="text-xs text-muted-foreground mt-0.5">{e.meta}</p>
                        )}
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className="text-[10px] font-medium px-2 py-0.5 rounded capitalize"
                            style={{ background: `${e.color}20`, color: e.color }}
                          >
                            {e.type === 'recurring-payment' ? 'Recurring Bill' : e.type === 'subscription' ? 'Subscription' : e.type === 'debt' ? 'Debt Payment' : e.type === 'future-expense' ? 'Future Expense' : 'Income'}
                          </span>
                          {!selectedDate && (
                            <span className="text-[10px] text-muted-foreground">
                              {format(e.date, 'MMM d')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}

          {/* Month Summary — Clickable Counters */}
          <div className="mt-4 pt-3 border-t border-border">
            <p className="text-xs text-muted-foreground mb-2">This Month Summary</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => handleFilterClick('recurring-payment')}
                className={cn(
                  "flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1",
                  filterType === 'recurring-payment' && "text-foreground font-medium bg-muted/50"
                )}
              >
                <RefreshCcw className="w-3 h-3 text-destructive" />
                <span>{monthCounts['recurring-payment']} recurring bills</span>
              </button>
              <button
                onClick={() => handleFilterClick('subscription')}
                className={cn(
                  "flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1",
                  filterType === 'subscription' && "text-foreground font-medium bg-muted/50"
                )}
              >
                <Landmark className="w-3 h-3" style={{ color: 'hsl(280, 67%, 55%)' }} />
                <span>{monthCounts['subscription']} subscriptions</span>
              </button>
              <button
                onClick={() => handleFilterClick('debt')}
                className={cn(
                  "flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1",
                  filterType === 'debt' && "text-foreground font-medium bg-muted/50"
                )}
              >
                <CreditCard className="w-3 h-3" style={{ color: 'hsl(0, 84%, 60%)' }} />
                <span>{monthCounts['debt']} debt payments</span>
              </button>
              <button
                onClick={() => handleFilterClick('income')}
                className={cn(
                  "flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1",
                  filterType === 'income' && "text-foreground font-medium bg-muted/50"
                )}
              >
                <DollarSign className="w-3 h-3 text-profit" />
                <span>{monthCounts['income']} income</span>
              </button>
              <button
                onClick={() => handleFilterClick('future-expense')}
                className={cn(
                  "flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1",
                  filterType === 'future-expense' && "text-foreground font-medium bg-muted/50"
                )}
              >
                <CalendarIcon className="w-3 h-3" style={{ color: 'hsl(36, 90%, 55%)' }} />
                <span>{monthCounts['future-expense'] || 0} future expenses</span>
              </button>
              <button
                onClick={() => handleFilterClick('business-expense')}
                className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1", filterType === 'business-expense' && "bg-primary/10 text-primary font-semibold")}
              >
                <CalendarIcon className="w-3 h-3" style={{ color: 'hsl(220, 70%, 55%)' }} />
                <span>{monthCounts['business-expense'] || 0} business expenses</span>
              </button>
              <button
                onClick={() => { setFilterType(null); setSelectedDate(null); }}
                className="flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1.5 py-1 -mx-1 col-span-2"
              >
                <CalendarIcon className="w-3 h-3 text-primary" />
                <span>{monthCounts.total} total this month</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
