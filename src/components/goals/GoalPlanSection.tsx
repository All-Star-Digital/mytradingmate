import { useState, useEffect, useCallback } from "react";
import GoalCelebration from "./GoalCelebration";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Check, CheckCheck, ChevronDown, ChevronRight, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { format, addMonths, addYears } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface PlanItem {
  id?: string;
  yearNumber: number;
  periodType: "yearly" | "quarterly" | "monthly" | "weekly" | "daily";
  quarterNumber?: number;
  monthNumber?: number;
  title: string;
  completed: boolean;
  completedAt?: string;
  locked: boolean;
  targetDate?: string;
}

interface GoalPlanSectionProps {
  userId: string;
  open: boolean;
  onToggle: () => void;
}

const PERIOD_COLORS: Record<string, { border: string; bg: string; text: string; checkbox: string }> = {
  yearly: { border: "border-emerald-500/20", bg: "bg-emerald-500/5", text: "text-emerald-400", checkbox: "border-emerald-500/50 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500" },
  quarterly: { border: "border-cyan-500/20", bg: "bg-cyan-500/5", text: "text-cyan-400", checkbox: "border-cyan-500/50 data-[state=checked]:bg-cyan-500 data-[state=checked]:border-cyan-500" },
  monthly: { border: "border-blue-500/20", bg: "bg-blue-500/5", text: "text-blue-400", checkbox: "border-blue-500/50 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500" },
  weekly: { border: "border-amber-500/20", bg: "bg-amber-500/5", text: "text-amber-400", checkbox: "border-amber-500/50 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500" },
  daily: { border: "border-rose-500/20", bg: "bg-rose-500/5", text: "text-rose-400", checkbox: "border-rose-500/50 data-[state=checked]:bg-rose-500 data-[state=checked]:border-rose-500" },
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const getQuarterLabel = (quarterIndex: number, startDate: Date | null) => {
  if (!startDate) return QUARTER_LABELS_DEFAULT[quarterIndex];
  const qStart = addMonths(startDate, quarterIndex * 3);
  const qEnd = addMonths(qStart, 2);
  return `${format(qStart, "MMM")}–${format(qEnd, "MMM")} ${format(qStart, "yyyy")}`;
};

const getMonthLabel = (monthOffset: number, startDate: Date | null) => {
  if (!startDate) {
    return `${MONTH_NAMES[monthOffset % 12]} (Month ${monthOffset + 1})`;
  }
  const d = addMonths(startDate, monthOffset);
  return `${format(d, "MMM yyyy")} (Month ${monthOffset + 1})`;
};

const getYearDateRange = (yearIndex: number, startDate: Date | null) => {
  if (!startDate) return "";
  const yStart = addYears(startDate, yearIndex);
  const yEnd = addMonths(yStart, 11);
  return `${format(yStart, "MMM yyyy")} – ${format(yEnd, "MMM yyyy")}`;
};

const QUARTER_LABELS_DEFAULT = ["1st Quarter (Jan–Mar)", "2nd Quarter (Apr–Jun)", "3rd Quarter (Jul–Sep)", "4th Quarter (Oct–Dec)"];

const GoalPlanSection = ({ userId, open, onToggle }: GoalPlanSectionProps) => {
  const [planYears, setPlanYears] = useState(5);
  const [selectedYear, setSelectedYear] = useState(1);
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [items, setItems] = useState<PlanItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(["yearly"]));
  const [newItemTexts, setNewItemTexts] = useState<Record<string, string>>({});
  const [celebrationLevel, setCelebrationLevel] = useState<"daily" | "weekly" | "monthly" | "quarterly" | "yearly" | null>(null);
  const clearCelebration = useCallback(() => setCelebrationLevel(null), []);
  const deleteConfirm = useDeleteConfirm();

  // Load from DB
  useEffect(() => {
    if (!userId) return;
    const load = async () => {
      // Load plan items
      const { data } = await supabase
        .from("goal_plan_items" as any)
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: true });
      if (data && (data as any[]).length > 0) {
        const d = data as any[];
        setPlanYears(d[0]?.plan_years || 5);
        setItems(d.map((r: any) => ({
          id: r.id,
          yearNumber: r.year_number,
          periodType: r.period_type,
          quarterNumber: r.quarter_number,
          monthNumber: r.month_number,
          title: r.title,
          completed: r.completed,
          completedAt: r.completed_at,
          locked: r.locked,
          targetDate: r.target_date,
        })));
      }
      // Load start date from goal_settings
      const { data: settings } = await supabase
        .from("goal_settings")
        .select("plan_start_date")
        .eq("user_id", userId)
        .maybeSingle();
      if (settings?.plan_start_date) {
        setStartDate(new Date(settings.plan_start_date + "T00:00:00"));
      }
      setLoaded(true);
    };
    load();
  }, [userId]);

  const saveStartDate = async (date: Date | null) => {
    setStartDate(date);
    const dateStr = date ? format(date, "yyyy-MM-dd") : null;
    const { data: existing } = await supabase
      .from("goal_settings")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (existing) {
      await supabase.from("goal_settings").update({ plan_start_date: dateStr } as any).eq("user_id", userId);
    } else {
      await supabase.from("goal_settings").insert({ user_id: userId, plan_start_date: dateStr } as any);
    }
    toast.success(date ? `Plan starts ${format(date, "PPP")} 📅` : "Start date cleared");
  };

  const saveItem = async (item: PlanItem) => {
    const payload = {
      user_id: userId,
      plan_years: planYears,
      year_number: item.yearNumber,
      period_type: item.periodType,
      quarter_number: item.quarterNumber || null,
      month_number: item.monthNumber || null,
      title: item.title,
      completed: item.completed,
      completed_at: item.completedAt || null,
      locked: item.locked,
      target_date: item.targetDate || null,
      updated_at: new Date().toISOString(),
    };
    if (item.id) {
      await supabase.from("goal_plan_items" as any).update(payload).eq("id", item.id);
    } else {
      const { data } = await supabase.from("goal_plan_items" as any).insert(payload).select("id").single();
      if (data) item.id = (data as any).id;
    }
    return item;
  };

  const addItem = async (periodType: PlanItem["periodType"], quarterNumber?: number, monthNumber?: number) => {
    const key = `${selectedYear}-${periodType}-${quarterNumber || ""}-${monthNumber || ""}`;
    const text = (newItemTexts[key] || "").trim();
    if (!text) return;

    const newItem: PlanItem = {
      yearNumber: selectedYear,
      periodType,
      quarterNumber,
      monthNumber,
      title: text,
      completed: false,
      locked: false,
    };
    const saved = await saveItem(newItem);
    setItems(prev => [...prev, saved]);
    setNewItemTexts(prev => ({ ...prev, [key]: "" }));
    toast.success("Goal added ✅");
  };

  const toggleComplete = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;
    const nowCompleting = !item.completed;
    setItems(prev => prev.map(i => {
      if (i.id !== id) return i;
      const updated = { ...i, completed: nowCompleting, completedAt: nowCompleting ? new Date().toISOString() : undefined };
      saveItem(updated);
      return updated;
    }));
    if (nowCompleting) {
      setCelebrationLevel(item.periodType);
    }
  };

  const toggleLock = async (id: string) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, locked: !item.locked };
      saveItem(updated);
      return updated;
    }));
  };

  const deleteItem = async (id: string) => {
    await supabase.from("goal_plan_items" as any).delete().eq("id", id);
    setItems(prev => prev.filter(i => i.id !== id));
    toast.success("Goal removed");
  };

  const completeAll = async (periodType: PlanItem["periodType"], quarter?: number, month?: number) => {
    const filtered = getItems(periodType, quarter, month);
    const allCompleted = filtered.every(i => i.completed);
    const now = new Date().toISOString();
    setItems(prev => prev.map(item => {
      if (
        item.yearNumber === selectedYear &&
        item.periodType === periodType &&
        (quarter === undefined || item.quarterNumber === quarter) &&
        (month === undefined || item.monthNumber === month)
      ) {
        const updated = { ...item, completed: !allCompleted, completedAt: !allCompleted ? now : undefined };
        saveItem(updated);
        return updated;
      }
      return item;
    }));
    if (!allCompleted) {
      setCelebrationLevel(periodType);
    }
    toast.success(allCompleted ? "All goals uncompleted" : "All goals completed! 🎉");
  };

  const toggleSection = (key: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const getItems = (periodType: string, quarter?: number, month?: number) =>
    items.filter(i =>
      i.yearNumber === selectedYear &&
      i.periodType === periodType &&
      (quarter === undefined || i.quarterNumber === quarter) &&
      (month === undefined || i.monthNumber === month)
    );

  const renderItemList = (periodType: PlanItem["periodType"], quarter?: number, month?: number) => {
    const key = `${selectedYear}-${periodType}-${quarter || ""}-${month || ""}`;
    const filtered = getItems(periodType, quarter, month);
    const colors = PERIOD_COLORS[periodType];
    const inputText = newItemTexts[key] || "";

    return (
      <div className="space-y-2">
        {filtered.map(item => (
          <div key={item.id} className={cn(
            "flex items-center gap-3 rounded-lg border p-3 transition-all",
            item.completed ? `${colors.bg} ${colors.border} opacity-70` : "bg-muted border-border"
          )}>
            <Checkbox
              checked={item.completed}
              onCheckedChange={() => item.id && toggleComplete(item.id)}
              disabled={item.locked}
              className={colors.checkbox}
            />
            <span className={cn("flex-1 text-sm", item.completed && "line-through text-muted-foreground")}>
              {item.title}
            </span>
            {item.completedAt && (
              <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                ✓ {format(new Date(item.completedAt), "dd MMM yyyy, h:mm a")}
              </span>
            )}
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => item.id && toggleLock(item.id)}
                className={cn(
                  "p-1 rounded-md transition-colors",
                  item.locked ? "text-primary hover:text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
                title={item.locked ? "Unlock" : "Lock"}
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
              {!item.locked && (
                <button
                  onClick={() => item.id && deleteConfirm.requestDelete(item.id)}
                  className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
        <div className="flex gap-2">
          <Input
            placeholder={`Add ${periodType} goal...`}
            value={inputText}
            onChange={e => setNewItemTexts(prev => ({ ...prev, [key]: e.target.value }))}
            onKeyDown={e => e.key === "Enter" && inputText.trim() && addItem(periodType, quarter, month)}
            className="bg-muted border-border text-sm"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!inputText.trim()}
            onClick={() => addItem(periodType, quarter, month)}
            className={`${colors.border} ${colors.text} hover:${colors.bg}`}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        {filtered.length > 0 && (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className={cn("h-full rounded-full transition-all duration-500", periodType === "yearly" ? "bg-emerald-500" : periodType === "quarterly" ? "bg-cyan-500" : periodType === "monthly" ? "bg-blue-500" : periodType === "weekly" ? "bg-amber-500" : "bg-rose-500")}
                style={{ width: `${(filtered.filter(i => i.completed).length / filtered.length) * 100}%` }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground font-medium">
              {filtered.filter(i => i.completed).length}/{filtered.length}
            </span>
            <button
              onClick={() => completeAll(periodType, quarter, month)}
              className={cn(
                "flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border transition-all",
                filtered.every(i => i.completed)
                  ? `${colors.border} ${colors.text} ${colors.bg}`
                  : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
              )}
              title={filtered.every(i => i.completed) ? "Uncomplete All" : "Complete All"}
            >
              <CheckCheck className="w-3 h-3" />
              {filtered.every(i => i.completed) ? "Undo All" : "Complete All"}
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderSection = (
    key: string,
    emoji: string,
    label: string,
    periodType: PlanItem["periodType"],
    subtitle: string,
    quarter?: number,
    month?: number
  ) => {
    const isOpen = expandedSections.has(key);
    const colors = PERIOD_COLORS[periodType];
    return (
      <div key={key} className="space-y-2">
        <button
          onClick={() => toggleSection(key)}
          className="flex items-center gap-2 w-full text-left"
        >
          {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          <h3 className={cn("text-sm font-semibold flex items-center gap-2", colors.text)}>
            {emoji} {label}
            <span className="text-[10px] text-muted-foreground font-normal">— {subtitle}</span>
          </h3>
        </button>
        {isOpen && (
          <div className="ml-6">
            {renderItemList(periodType, quarter, month)}
          </div>
        )}
      </div>
    );
  };

  return (
    <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-green-500/10">
      <CardHeader className="cursor-pointer select-none" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-xl">
            🔥 That's Awesome — Now How Do We Get There?
          </CardTitle>
          {open ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
        </div>
        <p className="text-sm text-muted-foreground">
          Let's break your big goal into bite-sized action steps 🧩
        </p>
      </CardHeader>
      {open && (
        <CardContent className="space-y-6">
          {/* Start Date Picker */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">📅 When do you want to start?</label>
            <div className="flex items-center gap-3">
              <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-[260px] justify-start text-left font-normal",
                      !startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : <span>Pick a start date...</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate || undefined}
                    onSelect={(d) => {
                      if (d) {
                        saveStartDate(d);
                        setStartDateOpen(false);
                      }
                    }}
                    captionLayout="dropdown-buttons"
                    fromYear={2020}
                    toYear={2040}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
              {startDate && (
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => saveStartDate(null)}>
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            {startDate && (
              <p className="text-xs text-muted-foreground">
                Your plan runs from <span className="text-emerald-400 font-medium">{format(startDate, "PPP")}</span> to <span className="text-emerald-400 font-medium">{format(addYears(startDate, planYears - 1), "MMM yyyy")}</span>
              </p>
            )}
          </div>

          {/* Year Plan Selector */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">🗓️ How many years do you want to plan for?</label>
            <div className="flex gap-2 flex-wrap">
              {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setPlanYears(n);
                    if (selectedYear > n) setSelectedYear(1);
                  }}
                  className={cn(
                    "w-10 h-10 rounded-lg text-sm font-bold border transition-all",
                    planYears === n
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Year Tabs */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">🎯 Select Year</label>
            <div className="flex gap-2 flex-wrap">
              {Array.from({ length: planYears }, (_, i) => i + 1).map(yr => {
                const yearItems = items.filter(i => i.yearNumber === yr);
                const completedCount = yearItems.filter(i => i.completed).length;
                const yearRange = getYearDateRange(yr - 1, startDate);
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={cn(
                      "px-4 py-2 rounded-lg text-sm font-semibold border transition-all relative",
                      selectedYear === yr
                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-400"
                        : "bg-muted border-border text-muted-foreground hover:text-foreground"
                    )}
                    title={yearRange}
                  >
                    Year {yr}
                    {yearItems.length > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 text-[9px] bg-primary text-primary-foreground rounded-full w-4 h-4 flex items-center justify-center">
                        {completedCount}/{yearItems.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Year Content */}
          <div className="space-y-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              📌 Year {selectedYear} Goals
              {startDate && (
                <span className="text-xs font-normal text-muted-foreground ml-1">
                  ({getYearDateRange(selectedYear - 1, startDate)})
                </span>
              )}
            </h2>

            {/* Yearly Goals */}
            {renderSection(`yearly-${selectedYear}`, "🏆", `Year ${selectedYear} Goals`, "yearly", "What do you want to achieve this year?")}

            {/* Quarterly Breakdown */}
            <div className="space-y-3 pt-2 border-t border-emerald-500/10">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                📊 Quarterly Breakdown
              </h3>
              {[1, 2, 3, 4].map(q => {
                const yearOffset = selectedYear - 1;
                const quarterOffset = yearOffset * 4 + (q - 1);
                const quarterLabel = startDate
                  ? getQuarterLabel(quarterOffset, startDate)
                  : QUARTER_LABELS_DEFAULT[q - 1];
                return (
                  <div key={q} className="space-y-2">
                    {renderSection(
                      `q${q}-${selectedYear}`,
                      "📆",
                      quarterLabel,
                      "quarterly",
                      "3-month milestones",
                      q
                    )}

                    {/* Monthly within quarter */}
                    {expandedSections.has(`q${q}-${selectedYear}`) && (
                      <div className="ml-6 space-y-2 pt-1">
                        {[1, 2, 3].map(m => {
                          const actualMonth = (q - 1) * 3 + m;
                          const totalMonthOffset = (selectedYear - 1) * 12 + actualMonth - 1;
                          const monthLabel = startDate
                            ? getMonthLabel(totalMonthOffset, startDate)
                            : `${MONTH_NAMES[actualMonth - 1]} (Month ${actualMonth})`;
                          return renderSection(
                            `m${actualMonth}-${selectedYear}`,
                            "🗓️",
                            monthLabel,
                            "monthly",
                            "What's the #1 focus?",
                            q,
                            actualMonth
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Weekly Goals */}
            <div className="pt-2 border-t border-emerald-500/10">
              {renderSection(`weekly-${selectedYear}`, "📋", "Weekly Goals", "weekly", "Break it down further")}
            </div>

            {/* Daily Goals */}
            <div className="pt-2 border-t border-emerald-500/10">
              {renderSection(`daily-${selectedYear}`, "⚡", "Daily Goals", "daily", "One step right now")}
            </div>
          </div>

          {/* Motivational nudge */}
          <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
            <p className="text-xs text-muted-foreground">
              💡 <span className="text-emerald-400 font-medium">Small daily actions compound into massive results.</span> You've got this! 🚀
            </p>
          </div>
        </CardContent>
      )}

      <DeleteConfirmDialog
        open={deleteConfirm.isOpen}
        onOpenChange={() => deleteConfirm.cancelDelete()}
        onConfirm={() => deleteConfirm.confirmDelete((id) => deleteItem(id))}
        title="Remove Goal"
        description="Are you sure you want to remove this goal? This action cannot be undone."
      />
      <GoalCelebration level={celebrationLevel} onComplete={clearCelebration} />
    </Card>
  );
};

export default GoalPlanSection;
