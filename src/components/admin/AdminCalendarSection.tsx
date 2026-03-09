import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, CreditCard, Rocket, MessageCircle, AlertTriangle, Bell, Plus, Trash2, X, Edit2, CheckCircle2 } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths, isToday, isPast, differenceInDays, addWeeks, addQuarters, addYears } from "date-fns";

/** Parse a YYYY-MM-DD string as a local date (not UTC) */
function parseLocalDate(dateStr: string): Date {
  // Append T00:00:00 so the Date constructor uses local time
  if (dateStr && dateStr.length === 10) return new Date(dateStr + "T00:00:00");
  return new Date(dateStr);
}

function advanceByFrequency(d: Date, frequency: string): Date {
  switch (frequency) {
    case "weekly": return addWeeks(d, 1);
    case "fortnightly": return addWeeks(d, 2);
    case "monthly": return addMonths(d, 1);
    case "quarterly": return addQuarters(d, 1);
    case "yearly": return addYears(d, 1);
    default: return addMonths(d, 1);
  }
}

/** Generate all recurring occurrences from a start date up to 24 months into the future */
function getAllRecurringDates(dateStr: string, frequency: string): Date[] {
  let d = parseLocalDate(dateStr);
  const now = new Date();
  const horizon = addMonths(now, 24);
  const dates: Date[] = [];
  // Advance past dates but keep any that fall within the current month
  const currentMonthStart = startOfMonth(now);
  while (d < currentMonthStart) {
    d = advanceByFrequency(d, frequency);
  }
  // Collect all dates up to the horizon
  while (d <= horizon) {
    dates.push(d);
    d = advanceByFrequency(d, frequency);
  }
  return dates;
}

interface CalendarEvent {
  id: string;
  date: Date;
  title: string;
  type: "expense" | "coming_soon" | "sla_breach" | "feature_start" | "feature_deadline" | "custom_event" | "task_due" | "future_purchase";
  color: string;
  icon: string;
  meta?: string;
}

const EVENT_CATEGORIES = ["Promotion", "Sale", "Holiday", "Meeting", "Deadline", "Launch", "Review", "Other"];
const EVENT_COLORS = [
  "hsl(142, 71%, 45%)", "hsl(217, 91%, 60%)", "hsl(45, 93%, 47%)",
  "hsl(280, 67%, 55%)", "hsl(330, 80%, 55%)", "hsl(180, 70%, 45%)",
  "hsl(0, 84%, 60%)", "hsl(var(--primary))",
];
const EVENT_ICONS = ["📅", "🎉", "🛍️", "🔥", "📣", "🚀", "💡", "⭐", "📝", "🎯"];

const AdminCalendarSection: React.FC = () => {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  // Event form
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [evTitle, setEvTitle] = useState("");
  const [evDesc, setEvDesc] = useState("");
  const [evDate, setEvDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [evEndDate, setEvEndDate] = useState("");
  const [evColor, setEvColor] = useState(EVENT_COLORS[0]);
  const [evIcon, setEvIcon] = useState("📅");
  const [evCategory, setEvCategory] = useState("Other");
  const [evIsRecurring, setEvIsRecurring] = useState(false);
  const [evFrequency, setEvFrequency] = useState("yearly");
  const [evReminderDays, setEvReminderDays] = useState<number[]>([]);

  const REMINDER_OPTIONS = [60, 30, 14, 7, 3, 1];

  const toggleReminderDay = (day: number) => {
    setEvReminderDays(prev => 
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort((a, b) => b - a)
    );
  };

  useEffect(() => { fetchCalendarData(); }, []);

  const fetchCalendarData = async () => {
    setLoading(true);
    const [expRes, featRes, rulesRes, subsRes, repliesRes, customEventsRes, tasksRes, devExpRes, mktExpRes, fpRes] = await Promise.all([
      supabase.from("admin_expenses").select("*").eq("is_recurring", true),
      supabase.from("coming_soon_features").select("*").eq("is_active", true),
      supabase.from("admin_feature_rules").select("*"),
      supabase.from("contact_admin_submissions").select("id, category, status, created_at").in("status", ["open", "in_progress"]),
      supabase.from("admin_submission_replies").select("submission_id, is_admin, created_at"),
      supabase.from("admin_events").select("*").order("event_date"),
      supabase.from("admin_tasks").select("id, title, due_date, status, priority").not("due_date", "is", null),
      supabase.from("admin_dev_expenses").select("*").eq("is_recurring", true),
      supabase.from("admin_marketing_expenses" as any).select("*").eq("is_recurring", true),
      supabase.from("admin_future_purchases" as any).select("*").not("status", "in", "(purchased,cancelled)"),
    ]);

    const allEvents: CalendarEvent[] = [];

    // Recurring admin expenses (skip auto-synced from Dev/Marketing to avoid duplicates)
    if (expRes.data) {
      (expRes.data as any[]).forEach(exp => {
        const isSynced = (exp.notes || '').startsWith('Auto-synced from');
        if (isSynced) return;
        const dates = getAllRecurringDates(exp.next_payment_date, exp.frequency);
        dates.forEach((date, idx) => {
          allEvents.push({
            id: `exp-${exp.id}-${idx}`, date,
            title: `${exp.icon} ${exp.name} — $${exp.amount}`, type: "expense",
            color: "hsl(var(--destructive))", icon: exp.icon,
            meta: `${exp.frequency} · ${exp.category}`,
          });
        });
      });
    }

    // Recurring dev expenses
    if (devExpRes.data) {
      (devExpRes.data as any[]).forEach(exp => {
        const icon = exp.icon || "🏗️";
        const dates = getAllRecurringDates(exp.expense_date, exp.frequency);
        dates.forEach((date, idx) => {
          allEvents.push({
            id: `dev-${exp.id}-${idx}`, date,
            title: `${icon} ${exp.name} — $${exp.amount}`, type: "expense",
            color: "hsl(var(--destructive))", icon,
            meta: `${exp.frequency} · Dev · ${exp.category}`,
          });
        });
      });
    }

    // Recurring marketing expenses
    if (mktExpRes.data) {
      (mktExpRes.data as any[]).forEach(exp => {
        const icon = exp.icon || "📣";
        const dates = getAllRecurringDates(exp.expense_date, exp.frequency);
        dates.forEach((date, idx) => {
          allEvents.push({
            id: `mkt-${exp.id}-${idx}`, date,
            title: `${icon} ${exp.name} — $${exp.amount}`, type: "expense",
            color: "hsl(var(--destructive))", icon,
            meta: `${exp.frequency} · Marketing · ${exp.category}`,
          });
        });
      });
    }

    // Coming soon features
    if (featRes.data) {
      (featRes.data as any[]).forEach(f => {
        if (f.release_date) {
          allEvents.push({
            id: `feat-${f.id}`, date: parseLocalDate(f.release_date),
            title: `🚀 ${f.title}`, type: "coming_soon",
            color: "hsl(280, 67%, 55%)", icon: "🚀", meta: `Status: ${f.status}`,
          });
        }
      });
    }

    // Feature rules
    if (rulesRes.data) {
      const featMap: Record<string, string> = {};
      if (featRes.data) (featRes.data as any[]).forEach(f => { featMap[f.id] = f.title; });
      (rulesRes.data as any[]).forEach(r => {
        const featTitle = featMap[r.feature_id] || "Unknown feature";
        if (r.start_work_date) {
          allEvents.push({
            id: `fstart-${r.id}`, date: parseLocalDate(r.start_work_date),
            title: `🔨 Start: ${featTitle}`, type: "feature_start",
            color: "hsl(217, 91%, 60%)", icon: "🔨", meta: r.notes || undefined,
          });
        }
        if (r.target_complete_date) {
          allEvents.push({
            id: `fend-${r.id}`, date: parseLocalDate(r.target_complete_date),
            title: `🏁 Deadline: ${featTitle}`, type: "feature_deadline",
            color: "hsl(0, 84%, 60%)", icon: "🏁", meta: r.notes || undefined,
          });
        }
      });
    }

    // SLA breaches
    const slaRulesRes = await supabase.from("admin_sla_rules").select("*");
    if (subsRes.data && slaRulesRes.data) {
      const slaMap: Record<string, number> = {};
      (slaRulesRes.data as any[]).forEach(r => { slaMap[r.category] = r.response_hours; });
      const adminReplies = new Set<string>();
      if (repliesRes.data) (repliesRes.data as any[]).forEach(r => { if (r.is_admin) adminReplies.add(r.submission_id); });
      (subsRes.data as any[]).forEach(sub => {
        if (adminReplies.has(sub.id)) return;
        const slaHours = slaMap[sub.category] || 48;
        const dueDate = new Date(new Date(sub.created_at).getTime() + slaHours * 3600000);
        allEvents.push({
          id: `sla-${sub.id}`, date: dueDate,
          title: `⚠️ SLA Due: ${sub.category.replace("_", " ")}`, type: "sla_breach",
          color: isPast(dueDate) ? "hsl(0, 84%, 60%)" : "hsl(45, 93%, 47%)", icon: "⚠️",
          meta: isPast(dueDate) ? "BREACHED" : `Due in ${differenceInDays(dueDate, new Date())}d`,
        });
      });
    }

    // Custom admin events
    if (customEventsRes.data) {
      (customEventsRes.data as any[]).forEach(ev => {
        allEvents.push({
          id: `ev-${ev.id}`, date: parseLocalDate(ev.event_date),
          title: `${ev.icon} ${ev.title}`, type: "custom_event",
          color: ev.color, icon: ev.icon,
          meta: ev.description || ev.category,
        });
      });
    }

    // Tasks with due dates
    if (tasksRes.data) {
      (tasksRes.data as any[]).forEach(t => {
        if (t.due_date && t.status !== "done") {
          allEvents.push({
            id: `task-${t.id}`, date: parseLocalDate(t.due_date),
            title: `✅ ${t.title}`, type: "task_due",
            color: t.priority === "high" ? "hsl(0, 84%, 60%)" : t.priority === "medium" ? "hsl(45, 93%, 47%)" : "hsl(217, 91%, 60%)",
            icon: "✅", meta: `${t.priority} priority`,
          });
        }
      });
    }

    // Future purchases with 30/14/7/3 day reminder markers
    if (fpRes.data) {
      const REMINDER_DAYS = [30, 14, 7, 3];
      (fpRes.data as any[]).forEach(fp => {
        if (!fp.purchase_date) return;
        const fpDate = parseLocalDate(fp.purchase_date);
        const fpIcon = fp.icon || "🛒";
        const fpAmount = `${fp.currency} ${Number(fp.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;

        // Main purchase date event
        allEvents.push({
          id: `fp-${fp.id}`, date: fpDate,
          title: `${fpIcon} ${fp.name} — ${fpAmount}`, type: "future_purchase",
          color: "hsl(270, 70%, 55%)", icon: fpIcon,
          meta: `${fp.priority} priority · ${fp.category} · ${fp.status}`,
        });

        // Reminder events at 30, 14, 7, 3 days before
        REMINDER_DAYS.forEach(daysBefore => {
          const reminderDate = new Date(fpDate.getTime() - daysBefore * 86400000);
          if (reminderDate >= new Date(new Date().toDateString())) {
            allEvents.push({
              id: `fp-remind-${fp.id}-${daysBefore}`, date: reminderDate,
              title: `🔔 ${daysBefore}d reminder: ${fp.name}`, type: "future_purchase",
              color: daysBefore <= 3 ? "hsl(0, 84%, 60%)" : daysBefore <= 7 ? "hsl(45, 93%, 47%)" : "hsl(217, 91%, 60%)",
              icon: "🔔",
              meta: `Purchase in ${daysBefore} days · ${fpAmount}`,
            });
          }
        });
      });
    }

    setEvents(allEvents);
    setLoading(false);
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startDay = monthStart.getDay();
  const paddedDays: (Date | null)[] = [...Array(startDay).fill(null), ...daysInMonth];
  const eventsForDate = (date: Date) => events.filter(e => isSameDay(e.date, date));
  const [filterType, setFilterType] = useState<string | null>(null);
  const selectedEvents = selectedDate
    ? eventsForDate(selectedDate).filter(e => !filterType || e.type === filterType)
    : filterType
      ? events.filter(e => e.type === filterType && isSameMonth(e.date, currentMonth))
      : [];

  const upcomingAlerts = useMemo(() => {
    const now = new Date();
    return events
      .map(e => ({ ...e, daysUntil: differenceInDays(e.date, now) }))
      .filter(e => e.daysUntil >= -1 && e.daysUntil <= 7)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [events]);

  // ─── Event Handlers ───
  const resetEventForm = () => {
    setEvTitle(""); setEvDesc(""); setEvDate(format(new Date(), "yyyy-MM-dd"));
    setEvEndDate(""); setEvColor(EVENT_COLORS[0]); setEvIcon("📅");
    setEvCategory("Other"); setEvIsRecurring(false); setEvFrequency("yearly");
    setEvReminderDays([]); setEditingEvent(null); setShowEventForm(false);
  };

  const handleSaveEvent = async () => {
    if (!evTitle || !user) return;
    const data = {
      title: evTitle, description: evDesc, event_date: evDate,
      end_date: evEndDate || null, color: evColor, icon: evIcon,
      category: evCategory, is_recurring: evIsRecurring,
      recurrence_frequency: evFrequency,
      reminder_days_before: evReminderDays.length > 0 ? Math.min(...evReminderDays) : 0,
      reminder_days: evReminderDays,
      created_by: user.id,
    } as any;
    if (editingEvent) {
      await supabase.from("admin_events").update(data).eq("id", editingEvent.id);
      toast.success("Event updated");
    } else {
      await supabase.from("admin_events").insert(data);
      toast.success("Event created");
    }
    resetEventForm();
    fetchCalendarData();
  };

  const handleDeleteEvent = async (eventId: string) => {
    // Only delete custom events (strip prefix)
    const realId = eventId.replace("ev-", "");
    await supabase.from("admin_events").delete().eq("id", realId);
    toast.success("Event deleted");
    fetchCalendarData();
  };

  const startEditEvent = async (eventId: string) => {
    const realId = eventId.replace("ev-", "");
    const { data } = await supabase.from("admin_events").select("*").eq("id", realId).single();
    if (!data) return;
    setEditingEvent(data);
    setEvTitle(data.title); setEvDesc(data.description); setEvDate(data.event_date);
    setEvEndDate(data.end_date || ""); setEvColor(data.color); setEvIcon(data.icon);
    setEvCategory(data.category); setEvIsRecurring(data.is_recurring);
    setEvFrequency(data.recurrence_frequency);
    // Support legacy single reminder or new multi-reminder array
    const days = Array.isArray(data.reminder_days) && data.reminder_days.length > 0
      ? (data.reminder_days as number[])
      : data.reminder_days_before > 0 ? [data.reminder_days_before] : [];
    setEvReminderDays(days);
    setShowEventForm(true);
  };

  if (loading) return <div className="text-center py-8 text-muted-foreground">Loading calendar…</div>;

  return (
    <div className="space-y-6">
      {/* Upcoming alerts banner */}
      {upcomingAlerts.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4">
          <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2 mb-2">
            <Bell className="w-4 h-4" /> Upcoming (Next 7 Days) — {upcomingAlerts.length} items
          </h3>
          <div className="space-y-1 max-h-[150px] overflow-y-auto">
            {upcomingAlerts.map(a => (
              <div key={a.id} className="flex items-center justify-between text-sm">
                <span className="text-foreground truncate">
                  {a.title}
                  {a.daysUntil < 0 ? (
                    <span className="ml-2 text-xs text-red-400 font-bold animate-pulse">OVERDUE</span>
                  ) : a.daysUntil === 0 ? (
                    <span className="ml-2 text-xs text-amber-400 font-bold">TODAY</span>
                  ) : (
                    <span className="ml-2 text-xs text-muted-foreground">in {a.daysUntil}d</span>
                  )}
                </span>
                <span className="text-xs text-muted-foreground shrink-0 ml-2">{format(a.date, "MMM d")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Event Button */}
      <div className="flex gap-2">
        <button onClick={() => { resetEventForm(); setShowEventForm(true); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
          <Plus className="w-4 h-4" /> Add Event
        </button>
      </div>

      {/* Event Form */}
      {showEventForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
          <h3 className="text-sm font-bold text-foreground">{editingEvent ? "Edit Event" : "New Event"}</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="col-span-2">
              <label className="text-xs text-muted-foreground">Title</label>
              <input value={evTitle} onChange={e => setEvTitle(e.target.value)} placeholder="e.g. Black Friday Sale"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Start Date</label>
              <input type="date" value={evDate} onChange={e => setEvDate(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">End Date (opt)</label>
              <input type="date" value={evEndDate} onChange={e => setEvEndDate(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Category</label>
              <select value={evCategory} onChange={e => setEvCategory(e.target.value)}
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                {EVENT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-span-2 md:col-span-4">
              <label className="text-xs text-muted-foreground flex items-center gap-1 mb-1.5">
                <Bell className="w-3 h-3" /> Reminders (days before event)
              </label>
              <div className="flex flex-wrap gap-2">
                {REMINDER_OPTIONS.map(day => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleReminderDay(day)}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                      evReminderDays.includes(day)
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted text-muted-foreground border-border hover:border-primary/50 hover:text-foreground"
                    )}
                  >
                    {day === 1 ? "1 day" : `${day} days`}
                  </button>
                ))}
                {evReminderDays.length > 0 && (
                  <span className="px-2 py-1.5 text-xs text-muted-foreground">
                    ✓ {evReminderDays.sort((a, b) => b - a).join(", ")} days before
                  </span>
                )}
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Icon</label>
              <div className="flex flex-wrap gap-1 mt-1">
                {EVENT_ICONS.map(i => (
                  <button key={i} onClick={() => setEvIcon(i)}
                    className={cn("w-7 h-7 rounded-lg text-sm flex items-center justify-center border transition-colors",
                      evIcon === i ? "border-primary bg-primary/10" : "border-border hover:border-primary/40")}>
                    {i}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Color</label>
              <div className="flex flex-wrap gap-1 mt-1">
                {EVENT_COLORS.map(c => (
                  <button key={c} onClick={() => setEvColor(c)}
                    className={cn("w-6 h-6 rounded-full border-2 transition-colors",
                      evColor === c ? "border-foreground scale-110" : "border-transparent")}
                    style={{ background: c }} />
                ))}
              </div>
            </div>
            <div className="col-span-2 md:col-span-4">
              <label className="text-xs text-muted-foreground">Description</label>
              <input value={evDesc} onChange={e => setEvDesc(e.target.value)} placeholder="Optional details"
                className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <input type="checkbox" checked={evIsRecurring} onChange={e => setEvIsRecurring(e.target.checked)} className="accent-primary" />
              Recurring
            </label>
            {evIsRecurring && (
              <select value={evFrequency} onChange={e => setEvFrequency(e.target.value)}
                className="px-2 py-1 text-sm bg-muted border border-border rounded-lg text-foreground">
                {["weekly", "monthly", "quarterly", "yearly"].map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={handleSaveEvent}
              className="px-4 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
              {editingEvent ? "Update" : "Create Event"}
            </button>
            <button onClick={resetEventForm}
              className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Grid */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-4">
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-bold text-foreground">{format(currentMonth, "MMMM yyyy")}</h3>
            <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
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
                <button key={day.toISOString()} onClick={() => setSelectedDate(day)}
                  className={cn(
                    "aspect-square rounded-lg text-xs flex flex-col items-center justify-start p-1 transition-all relative",
                    today && "ring-1 ring-primary",
                    isSelected && "bg-primary/20 ring-2 ring-primary",
                    !isSelected && !today && "hover:bg-muted/50",
                    !isSameMonth(day, currentMonth) && "opacity-30"
                  )}>
                  <span className={cn("text-foreground font-medium", today && "text-primary font-bold")}>{format(day, "d")}</span>
                  {dayEvents.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                      {dayEvents.slice(0, 3).map((e, j) => (
                        <span key={j} className="w-1.5 h-1.5 rounded-full" style={{ background: e.color }} />
                      ))}
                      {dayEvents.length > 3 && <span className="text-[8px] text-muted-foreground">+{dayEvents.length - 3}</span>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-3 mt-4 pt-3 border-t border-border">
            {[
              { color: "hsl(var(--destructive))", label: "Bills Due" },
              { color: "hsl(280, 67%, 55%)", label: "Coming Soon" },
              { color: "hsl(217, 91%, 60%)", label: "Start Work" },
              { color: "hsl(0, 84%, 60%)", label: "Deadline" },
              { color: "hsl(45, 93%, 47%)", label: "SLA Due" },
              { color: "hsl(142, 71%, 45%)", label: "Custom Event" },
              { color: "hsl(var(--primary))", label: "Task Due" },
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
              {filterType ? `${filterType.replace(/_/g, " ")} — ${format(currentMonth, "MMMM")}` : selectedDate ? format(selectedDate, "EEEE, MMMM d, yyyy") : "Select a date"}
            </h3>
            {filterType && (
              <button onClick={() => setFilterType(null)} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {!selectedDate && !filterType ? (
            <p className="text-sm text-muted-foreground text-center py-8">Click a date to view events</p>
          ) : selectedEvents.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground mb-3">No events on this date</p>
              <button onClick={() => { resetEventForm(); setEvDate(format(selectedDate, "yyyy-MM-dd")); setShowEventForm(true); }}
                className="text-xs text-primary hover:underline">+ Add event for this date</button>
            </div>
          ) : (
            <div className="space-y-3 max-h-[400px] overflow-y-auto">
              {selectedEvents.map(ev => (
                <div key={ev.id} className="p-3 rounded-lg border border-border hover:border-primary/30 transition-colors">
                  <div className="flex items-start gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5" style={{ background: ev.color }} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{ev.title}</p>
                      {ev.meta && (
                        <p className={cn("text-xs mt-0.5", ev.meta === "BREACHED" ? "text-red-400 font-bold" : "text-muted-foreground")}>
                          {ev.meta}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground mt-1 capitalize">{ev.type.replace(/_/g, " ")}</p>
                    </div>
                    {ev.type === "custom_event" && (
                      <div className="flex gap-1 shrink-0">
                        <button onClick={() => startEditEvent(ev.id)}
                          className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button onClick={() => handleDeleteEvent(ev.id)}
                          className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Month summary */}
          <div className="mt-4 pt-3 border-t border-border">
            <p className="text-xs text-muted-foreground mb-2">This Month Summary</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button onClick={() => { setFilterType("expense"); setSelectedDate(null); }} className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1", filterType === "expense" && "text-foreground font-medium")}>
                <CreditCard className="w-3 h-3 text-destructive" />
                <span>{events.filter(e => e.type === "expense" && isSameMonth(e.date, currentMonth)).length} bills</span>
              </button>
              <button onClick={() => { setFilterType("coming_soon"); setSelectedDate(null); }} className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1", filterType === "coming_soon" && "text-foreground font-medium")}>
                <Rocket className="w-3 h-3 text-purple-400" />
                <span>{events.filter(e => ["coming_soon", "feature_start", "feature_deadline"].includes(e.type) && isSameMonth(e.date, currentMonth)).length} features</span>
              </button>
              <button onClick={() => { setFilterType("sla_breach"); setSelectedDate(null); }} className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1", filterType === "sla_breach" && "text-foreground font-medium")}>
                <AlertTriangle className="w-3 h-3 text-amber-400" />
                <span>{events.filter(e => e.type === "sla_breach" && isSameMonth(e.date, currentMonth)).length} SLA items</span>
              </button>
              <button onClick={() => { setFilterType("task_due"); setSelectedDate(null); }} className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1", filterType === "task_due" && "text-foreground font-medium")}>
                <CheckCircle2 className="w-3 h-3 text-profit" />
                <span>{events.filter(e => e.type === "task_due" && isSameMonth(e.date, currentMonth)).length} tasks</span>
              </button>
              <button onClick={() => { setFilterType("custom_event"); setSelectedDate(null); }} className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1", filterType === "custom_event" && "text-foreground font-medium")}>
                <CalendarIcon className="w-3 h-3 text-emerald-400" />
                <span>{events.filter(e => e.type === "custom_event" && isSameMonth(e.date, currentMonth)).length} events</span>
              </button>
              <button onClick={() => { setFilterType("future_purchase"); setSelectedDate(null); }} className={cn("flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1", filterType === "future_purchase" && "text-foreground font-medium")}>
                <Bell className="w-3 h-3 text-violet-400" />
                <span>{events.filter(e => e.type === "future_purchase" && isSameMonth(e.date, currentMonth)).length} purchases</span>
              </button>
              <button onClick={() => { setFilterType(null); setSelectedDate(null); }} className="flex items-center gap-1.5 hover:text-foreground transition-colors rounded px-1 -mx-1">
                <CalendarIcon className="w-3 h-3 text-primary" />
                <span>{events.filter(e => isSameMonth(e.date, currentMonth)).length} total</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCalendarSection;
