import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, CreditCard, Rocket, MessageCircle, AlertTriangle, Bell } from "lucide-react";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths, isToday, isPast, differenceInDays } from "date-fns";

interface CalendarEvent {
  id: string;
  date: Date;
  title: string;
  type: "expense" | "coming_soon" | "sla_breach" | "feature_start" | "feature_deadline";
  color: string;
  icon: string;
  meta?: string;
}

const AdminCalendarSection: React.FC = () => {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  useEffect(() => { fetchCalendarData(); }, []);

  const fetchCalendarData = async () => {
    setLoading(true);
    const [expRes, featRes, rulesRes, subsRes, repliesRes] = await Promise.all([
      supabase.from("admin_expenses").select("*").eq("is_recurring", true),
      supabase.from("coming_soon_features").select("*").eq("is_active", true),
      supabase.from("admin_feature_rules").select("*"),
      supabase.from("contact_admin_submissions").select("id, category, status, created_at").in("status", ["open", "in_progress"]),
      supabase.from("admin_submission_replies").select("submission_id, is_admin, created_at"),
      supabase.from("admin_sla_rules").select("*"),
    ]);

    const allEvents: CalendarEvent[] = [];

    // Recurring expenses
    if (expRes.data) {
      (expRes.data as any[]).forEach(exp => {
        allEvents.push({
          id: `exp-${exp.id}`,
          date: new Date(exp.next_payment_date),
          title: `${exp.icon} ${exp.name} — $${exp.amount}`,
          type: "expense",
          color: "hsl(var(--destructive))",
          icon: exp.icon,
          meta: `${exp.frequency} · ${exp.category}`,
        });
      });
    }

    // Coming soon features with dates
    if (featRes.data) {
      (featRes.data as any[]).forEach(f => {
        if (f.release_date) {
          allEvents.push({
            id: `feat-${f.id}`,
            date: new Date(f.release_date),
            title: `🚀 ${f.title}`,
            type: "coming_soon",
            color: "hsl(280, 67%, 55%)",
            icon: "🚀",
            meta: `Status: ${f.status}`,
          });
        }
      });
    }

    // Feature rules (start work / deadline)
    if (rulesRes.data) {
      const featMap: Record<string, string> = {};
      if (featRes.data) (featRes.data as any[]).forEach(f => { featMap[f.id] = f.title; });

      (rulesRes.data as any[]).forEach(r => {
        const featTitle = featMap[r.feature_id] || "Unknown feature";
        if (r.start_work_date) {
          allEvents.push({
            id: `fstart-${r.id}`,
            date: new Date(r.start_work_date),
            title: `🔨 Start: ${featTitle}`,
            type: "feature_start",
            color: "hsl(217, 91%, 60%)",
            icon: "🔨",
            meta: r.notes || undefined,
          });
        }
        if (r.target_complete_date) {
          allEvents.push({
            id: `fend-${r.id}`,
            date: new Date(r.target_complete_date),
            title: `🏁 Deadline: ${featTitle}`,
            type: "feature_deadline",
            color: "hsl(0, 84%, 60%)",
            icon: "🏁",
            meta: r.notes || undefined,
          });
        }
      });
    }

    // SLA breaches for open submissions
    const slaRulesRes = await supabase.from("admin_sla_rules").select("*");
    if (subsRes.data && slaRulesRes.data) {
      const slaMap: Record<string, number> = {};
      (slaRulesRes.data as any[]).forEach(r => { slaMap[r.category] = r.response_hours; });
      const adminReplies = new Set<string>();
      if (repliesRes.data) {
        (repliesRes.data as any[]).forEach(r => { if (r.is_admin) adminReplies.add(r.submission_id); });
      }

      (subsRes.data as any[]).forEach(sub => {
        if (adminReplies.has(sub.id)) return; // Already responded
        const slaHours = slaMap[sub.category] || 48;
        const dueDate = new Date(new Date(sub.created_at).getTime() + slaHours * 3600000);
        allEvents.push({
          id: `sla-${sub.id}`,
          date: dueDate,
          title: `⚠️ SLA Due: ${sub.category.replace("_", " ")}`,
          type: "sla_breach",
          color: isPast(dueDate) ? "hsl(0, 84%, 60%)" : "hsl(45, 93%, 47%)",
          icon: "⚠️",
          meta: isPast(dueDate) ? "BREACHED" : `Due in ${differenceInDays(dueDate, new Date())}d`,
        });
      });
    }

    setEvents(allEvents);
    setLoading(false);
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad to start on Sunday
  const startDay = monthStart.getDay();
  const paddedDays: (Date | null)[] = [...Array(startDay).fill(null), ...daysInMonth];

  const eventsForDate = (date: Date) => events.filter(e => isSameDay(e.date, date));
  const selectedEvents = selectedDate ? eventsForDate(selectedDate) : [];

  // Upcoming alerts (next 7 days)
  const upcomingAlerts = useMemo(() => {
    const now = new Date();
    return events
      .map(e => ({ ...e, daysUntil: differenceInDays(e.date, now) }))
      .filter(e => e.daysUntil >= -1 && e.daysUntil <= 7)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [events]);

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar Grid */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl p-4">
          {/* Month navigation */}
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

          {/* Day headers */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
              <div key={d} className="text-center text-[10px] font-bold text-muted-foreground py-1">{d}</div>
            ))}
          </div>

          {/* Calendar cells */}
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
                    {format(day, "d")}
                  </span>
                  {dayEvents.length > 0 && (
                    <div className="flex gap-0.5 mt-0.5 flex-wrap justify-center">
                      {dayEvents.slice(0, 3).map((e, j) => (
                        <span key={j} className="w-1.5 h-1.5 rounded-full" style={{ background: e.color }} />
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
              { color: "hsl(var(--destructive))", label: "Bills Due" },
              { color: "hsl(280, 67%, 55%)", label: "Coming Soon" },
              { color: "hsl(217, 91%, 60%)", label: "Start Work" },
              { color: "hsl(0, 84%, 60%)", label: "Deadline" },
              { color: "hsl(45, 93%, 47%)", label: "SLA Due" },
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
          <h3 className="text-sm font-bold text-foreground mb-3">
            {selectedDate ? format(selectedDate, "EEEE, MMMM d, yyyy") : "Select a date"}
          </h3>
          {!selectedDate ? (
            <p className="text-sm text-muted-foreground text-center py-8">Click a date to view events</p>
          ) : selectedEvents.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No events on this date</p>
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
                      <p className="text-[10px] text-muted-foreground mt-1 capitalize">
                        {ev.type.replace("_", " ")}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* All events summary */}
          <div className="mt-4 pt-3 border-t border-border">
            <p className="text-xs text-muted-foreground mb-2">This Month Summary</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <CreditCard className="w-3 h-3 text-red-400" />
                <span className="text-foreground">{events.filter(e => e.type === "expense" && isSameMonth(e.date, currentMonth)).length} bills</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Rocket className="w-3 h-3 text-purple-400" />
                <span className="text-foreground">{events.filter(e => (e.type === "coming_soon" || e.type === "feature_start" || e.type === "feature_deadline") && isSameMonth(e.date, currentMonth)).length} features</span>
              </div>
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3 text-amber-400" />
                <span className="text-foreground">{events.filter(e => e.type === "sla_breach" && isSameMonth(e.date, currentMonth)).length} SLA items</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CalendarIcon className="w-3 h-3 text-primary" />
                <span className="text-foreground">{events.filter(e => isSameMonth(e.date, currentMonth)).length} total</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCalendarSection;
