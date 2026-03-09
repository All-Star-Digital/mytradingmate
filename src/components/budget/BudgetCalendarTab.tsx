import { useMemo, useState } from 'react';
import { useBudget } from '@/context/BudgetContext';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, CreditCard, DollarSign, Landmark, RefreshCcw } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, addMonths, subMonths, differenceInDays, addWeeks, addDays, isToday, isSameMonth } from 'date-fns';
import { cn } from '@/lib/utils';
import { CURRENCIES } from '@/types/budget';
import { ScrollArea } from '@/components/ui/scroll-area';

type PaymentEvent = {
  id: string;
  date: Date;
  title: string;
  amount: number;
  currency: string;
  icon: string;
  type: 'recurring-payment' | 'subscription' | 'debt' | 'income';
  color: string;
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

function getAllFuturePaymentDates(startDate: string, frequency: string, monthsAhead: number = 12): Date[] {
  let current = parseLocalDate(startDate);
  const now = new Date();
  const horizon = addMonths(now, monthsAhead);
  const dates: Date[] = [];

  // Advance past dates
  while (current < now) {
    current = getNextPaymentDate(current.toISOString().split('T')[0], frequency);
  }

  // Collect future dates
  while (current <= horizon) {
    dates.push(new Date(current));
    current = getNextPaymentDate(current.toISOString().split('T')[0], frequency);
  }

  return dates;
}

export default function BudgetCalendarTab() {
  const { budgetCategories, subscriptions, debts, recurringIncomes } = useBudget();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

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
            date,
            title: cat.name,
            amount: cat.budgeted,
            currency: cat.currency || 'USD',
            icon: cat.icon,
            type: 'recurring-payment',
            color: 'hsl(var(--destructive))',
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
            date,
            title: sub.name,
            amount: sub.amount,
            currency: sub.currency,
            icon: sub.icon,
            type: 'subscription',
            color: 'hsl(280, 67%, 55%)',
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
            date,
            title: debt.name,
            amount: debt.minimumPayment,
            currency: debt.currency || 'USD',
            icon: '💳',
            type: 'debt',
            color: 'hsl(0, 84%, 60%)',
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
            date,
            title: inc.name,
            amount: inc.amount,
            currency: inc.currency || 'USD',
            icon: inc.icon,
            type: 'income',
            color: 'hsl(142, 71%, 45%)',
          });
        });
      });

    return events;
  }, [budgetCategories, subscriptions, debts, recurringIncomes]);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDay = monthStart.getDay();
  const paddedDays: (Date | null)[] = [...Array(startDay).fill(null), ...daysInMonth];

  const eventsForDate = (date: Date) => allEvents.filter(e => isSameDay(e.date, date));
  const selectedEvents = selectedDate ? eventsForDate(selectedDate) : [];

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return allEvents
      .map(e => ({ ...e, daysUntil: differenceInDays(e.date, now) }))
      .filter(e => e.daysUntil >= 0 && e.daysUntil <= 7)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [allEvents]);

  const monthSummary = useMemo(() => {
    const monthEvents = allEvents.filter(e => isSameMonth(e.date, currentMonth));
    const byType = {
      'recurring-payment': 0,
      'subscription': 0,
      'debt': 0,
      'income': 0,
    };
    monthEvents.forEach(e => {
      byType[e.type] += e.amount;
    });
    return byType;
  }, [allEvents, currentMonth]);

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

      {/* Month Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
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
                  onClick={() => setSelectedDate(day)}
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
                          className="w-1 h-1 rounded-full"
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
        </div>

        {/* Selected Date Events */}
        <div className="bg-card border border-border rounded-xl p-4">
          <h3 className="text-sm font-bold text-foreground mb-3">
            {selectedDate ? format(selectedDate, 'MMM d, yyyy') : 'Select a date'}
          </h3>
          {selectedEvents.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">No payments on this date</p>
          ) : (
            <ScrollArea className="h-[400px]">
              <div className="space-y-2">
                {selectedEvents.map(e => (
                  <div
                    key={e.id}
                    className="bg-muted/30 border border-border rounded-lg p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <span>{e.icon}</span>
                        <span className="truncate">{e.title}</span>
                      </span>
                      <span className="text-xs font-mono font-semibold" style={{ color: e.color }}>
                        {CURRENCIES.find(c => c.value === e.currency)?.symbol}{e.amount.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded"
                        style={{ background: `${e.color}20`, color: e.color }}
                      >
                        {e.type === 'recurring-payment' ? 'Recurring' : e.type === 'subscription' ? 'Subscription' : e.type === 'debt' ? 'Debt Payment' : 'Income'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  );
}
