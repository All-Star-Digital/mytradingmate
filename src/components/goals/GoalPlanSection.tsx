import React, { useState, useEffect, useCallback } from "react";
import GoalCelebration from "./GoalCelebration";
import GoalAreaCards from "./GoalAreaCards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CalendarIcon, Check, CheckCheck, ChevronDown, ChevronRight, FolderPlus, Lock, Pencil, Plus, Save, Trash2, X, ArrowDown, Sparkles, RotateCcw } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { format, addMonths, addYears, addDays, startOfDay, differenceInDays, isToday } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type RecurrenceType = "none" | "daily" | "specific_days" | "interval";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
  areaId?: string | null;
  recurrenceType?: RecurrenceType;
  recurrenceDays?: number[];
  recurrenceInterval?: number;
  recurrenceStartDate?: string;
}

interface GoalArea {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
  startDate?: string | null;
}

interface GoalPlanSectionProps {
  userId: string;
  open: boolean;
  onToggle: () => void;
  context?: "trading" | "health";
}

const PERIOD_COLORS: Record<string, { border: string; bg: string; text: string; checkbox: string }> = {
  yearly: { border: "border-emerald-500/20", bg: "bg-emerald-500/5", text: "text-emerald-400", checkbox: "border-emerald-500/50 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500" },
  quarterly: { border: "border-cyan-500/20", bg: "bg-cyan-500/5", text: "text-cyan-400", checkbox: "border-cyan-500/50 data-[state=checked]:bg-cyan-500 data-[state=checked]:border-cyan-500" },
  monthly: { border: "border-blue-500/20", bg: "bg-blue-500/5", text: "text-blue-400", checkbox: "border-blue-500/50 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500" },
  weekly: { border: "border-amber-500/20", bg: "bg-amber-500/5", text: "text-amber-400", checkbox: "border-amber-500/50 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500" },
  daily: { border: "border-rose-500/20", bg: "bg-rose-500/5", text: "text-rose-400", checkbox: "border-rose-500/50 data-[state=checked]:bg-rose-500 data-[state=checked]:border-rose-500" },
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const AREA_PRESETS = [
  { name: "Mental Health", icon: "🧠", color: "purple" },
  { name: "Physical Health", icon: "💪", color: "red" },
  { name: "Relationships", icon: "❤️", color: "pink" },
  { name: "Career", icon: "💼", color: "blue" },
  { name: "Finance", icon: "💰", color: "green" },
  { name: "Education", icon: "📚", color: "amber" },
  { name: "Spiritual", icon: "🙏", color: "indigo" },
  { name: "Creative", icon: "🎨", color: "orange" },
];

const HEALTH_AREA_PRESETS = [
  { name: "Mental Health", icon: "🧠", color: "purple" },
  { name: "Physical Health", icon: "💪", color: "red" },
  { name: "Nutrition", icon: "🥗", color: "green" },
  { name: "Sleep", icon: "😴", color: "indigo" },
  { name: "Fitness", icon: "🏃", color: "orange" },
  { name: "Mindfulness", icon: "🧘", color: "cyan" },
  { name: "Recovery", icon: "🩹", color: "pink" },
  { name: "Hydration", icon: "💧", color: "blue" },
];

const PERIOD_ORDER: PlanItem["periodType"][] = ["yearly", "quarterly", "monthly", "weekly", "daily"];
const PERIOD_LABELS: Record<string, string> = {
  yearly: "Yearly",
  quarterly: "Quarterly",
  monthly: "Monthly",
  weekly: "Weekly",
  daily: "Daily",
};

const getQuarterLabel = (quarterIndex: number, startDate: Date | null) => {
  if (!startDate) return QUARTER_LABELS_DEFAULT[quarterIndex % 4];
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

const GoalPlanSection = ({ userId, open, onToggle, context = "trading" }: GoalPlanSectionProps) => {
  const activePresets = context === "health" ? HEALTH_AREA_PRESETS : AREA_PRESETS;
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
  const [completionHistory, setCompletionHistory] = useState<Record<string, string[]>>({});

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  // Goal areas
  const [areas, setAreas] = useState<GoalArea[]>([]);
  const [showAreaCreator, setShowAreaCreator] = useState(false);
  const [newAreaName, setNewAreaName] = useState("");
  const [newAreaIcon, setNewAreaIcon] = useState("🎯");
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string | null>(null);
  const [areaStartDateOpen, setAreaStartDateOpen] = useState<string | null>(null);

  // Daily recurrence state (for new goals)
  const [dailyRecurrenceType, setDailyRecurrenceType] = useState<RecurrenceType>("none");
  const [dailyRecurrenceDays, setDailyRecurrenceDays] = useState<number[]>([]);
  const [dailyRecurrenceInterval, setDailyRecurrenceInterval] = useState(2);
  const [dailyRecurrenceStartDate, setDailyRecurrenceStartDate] = useState(format(new Date(), "yyyy-MM-dd"));

  // Per-item recurrence editing
  const [editingRecurrenceId, setEditingRecurrenceId] = useState<string | null>(null);
  const [editRecurrenceType, setEditRecurrenceType] = useState<RecurrenceType>("none");
  const [editRecurrenceDays, setEditRecurrenceDays] = useState<number[]>([]);
  const [editRecurrenceInterval, setEditRecurrenceInterval] = useState(2);
  const [editRecurrenceStartDate, setEditRecurrenceStartDate] = useState(format(new Date(), "yyyy-MM-dd"));

  const startRecurrenceEdit = (item: PlanItem) => {
    setEditingRecurrenceId(item.id!);
    setEditRecurrenceType((item.recurrenceType as RecurrenceType) || "none");
    setEditRecurrenceDays(item.recurrenceDays || []);
    setEditRecurrenceInterval(item.recurrenceInterval || 2);
    setEditRecurrenceStartDate(item.recurrenceStartDate || format(new Date(), "yyyy-MM-dd"));
  };

  const saveRecurrenceEdit = async (itemId: string) => {
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    const updated = {
      ...item,
      recurrenceType: editRecurrenceType,
      recurrenceDays: editRecurrenceType === "specific_days" ? editRecurrenceDays : [],
      recurrenceInterval: editRecurrenceType === "interval" ? editRecurrenceInterval : 1,
      recurrenceStartDate: editRecurrenceStartDate,
    };
    await saveItem(updated);
    setEditingRecurrenceId(null);
    toast.success("Recurrence updated");
  };

  const saveRecurrenceToAll = async () => {
    const dailyItems = items.filter(i => i.periodType === "daily" && i.yearNumber === selectedYear);
    if (dailyItems.length === 0) return;
    const recurrencePayload = {
      recurrenceType: editRecurrenceType,
      recurrenceDays: editRecurrenceType === "specific_days" ? editRecurrenceDays : [],
      recurrenceInterval: editRecurrenceType === "interval" ? editRecurrenceInterval : 1,
      recurrenceStartDate: editRecurrenceStartDate,
    };
    const updatedItems = dailyItems.map(item => ({ ...item, ...recurrencePayload }));
    await Promise.all(updatedItems.map(item => saveItem(item)));
    setItems(prev => prev.map(item => {
      if (item.periodType === "daily" && item.yearNumber === selectedYear) {
        return { ...item, ...recurrencePayload };
      }
      return item;
    }));
    setEditingRecurrenceId(null);
    toast.success(`Recurrence applied to all ${dailyItems.length} daily goals ✅`);
  };

  // Cascade flow state
  const [cascadeDialog, setCascadeDialog] = useState<{
    parentGoal: string;
    parentPeriod: PlanItem["periodType"];
    area: GoalArea | null;
    quarter?: number;
    month?: number;
  } | null>(null);
  const [cascadeTexts, setCascadeTexts] = useState<Record<string, string>>({});

  // Load from DB
  useEffect(() => {
    if (!userId) return;
    const load = async () => {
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
          areaId: r.area_id,
          recurrenceType: r.recurrence_type || 'none',
          recurrenceDays: r.recurrence_days || [],
          recurrenceInterval: r.recurrence_interval || 1,
          recurrenceStartDate: r.recurrence_start_date,
        })));
      }
      const { data: settings } = await supabase
        .from("goal_settings")
        .select("plan_start_date")
        .eq("user_id", userId)
        .maybeSingle();
      if (settings?.plan_start_date) {
        setStartDate(new Date(settings.plan_start_date + "T00:00:00"));
      }
      // Load areas
      const { data: areasData } = await supabase
        .from("goal_areas" as any)
        .select("*")
        .eq("user_id", userId)
        .order("sort_order", { ascending: true });
      if (areasData) {
        setAreas((areasData as any[]).map((a: any) => ({
          id: a.id, name: a.name, icon: a.icon, color: a.color, sortOrder: a.sort_order, startDate: a.start_date || null,
        })));
      }
      // Load completion history
      const { data: histData } = await supabase
        .from("goal_completion_history" as any)
        .select("goal_id, completed_date")
        .eq("user_id", userId)
        .order("completed_date", { ascending: false });
      if (histData) {
        const histMap: Record<string, string[]> = {};
        for (const h of histData as any[]) {
          if (!histMap[h.goal_id]) histMap[h.goal_id] = [];
          histMap[h.goal_id].push(h.completed_date);
        }
        setCompletionHistory(histMap);
      }
      setLoaded(true);
    };
    load();
  }, [userId]);

  // Auto-reset recurring daily goals at start of each new day
  useEffect(() => {
    if (!loaded || !userId) return;
    const autoReset = async () => {
      const today = startOfDay(new Date());
      const todayStr = format(today, "yyyy-MM-dd");
      const dayOfWeek = today.getDay();

      const recurringDailyItems = items.filter(
        i => i.periodType === "daily" && i.recurrenceType && i.recurrenceType !== "none" && i.completed
      );

      const toReset: PlanItem[] = [];
      for (const item of recurringDailyItems) {
        if (!item.completedAt) continue;
        const completedDate = format(startOfDay(new Date(item.completedAt)), "yyyy-MM-dd");
        if (completedDate === todayStr) continue; // completed today, don't reset

        // Check if goal is active today based on recurrence
        let activeToday = false;
        if (item.recurrenceType === "daily") {
          activeToday = true;
        } else if (item.recurrenceType === "specific_days") {
          activeToday = (item.recurrenceDays || []).includes(dayOfWeek);
        } else if (item.recurrenceType === "interval") {
          const start = item.recurrenceStartDate ? startOfDay(new Date(item.recurrenceStartDate + "T00:00:00")) : today;
          const daysSince = differenceInDays(today, start);
          activeToday = daysSince >= 0 && daysSince % (item.recurrenceInterval || 2) === 0;
        }

        if (activeToday) {
          toReset.push(item);
        }
      }

      if (toReset.length > 0) {
        setItems(prev => prev.map(item => {
          const shouldReset = toReset.find(r => r.id === item.id);
          if (!shouldReset) return item;
          const updated = { ...item, completed: false, completedAt: undefined };
          // Fire and forget DB update
          supabase.from("goal_plan_items" as any)
            .update({ completed: false, completed_at: null, updated_at: new Date().toISOString() } as any)
            .eq("id", item.id)
            .then(() => {});
          return updated;
        }));
        toast.info(`🔄 ${toReset.length} recurring goal${toReset.length > 1 ? "s" : ""} reset for today`);
      }
    };
    autoReset();
  }, [loaded, userId]); // eslint-disable-line react-hooks/exhaustive-deps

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
      area_id: item.areaId || null,
      recurrence_type: item.recurrenceType || 'none',
      recurrence_days: item.recurrenceDays || [],
      recurrence_interval: item.recurrenceInterval || 1,
      recurrence_start_date: item.recurrenceStartDate || null,
    };
    if (item.id) {
      await supabase.from("goal_plan_items" as any).update(payload).eq("id", item.id);
    } else {
      const { data } = await supabase.from("goal_plan_items" as any).insert(payload).select("id").single();
      if (data) item.id = (data as any).id;
    }
    return item;
  };

  const getNextPeriod = (periodType: PlanItem["periodType"]): PlanItem["periodType"] | null => {
    const idx = PERIOD_ORDER.indexOf(periodType);
    return idx < PERIOD_ORDER.length - 1 ? PERIOD_ORDER[idx + 1] : null;
  };

  const addItem = async (periodType: PlanItem["periodType"], quarterNumber?: number, monthNumber?: number, areaId?: string | null) => {
    const key = `${selectedYear}-${periodType}-${quarterNumber || ""}-${monthNumber || ""}-${areaId || ""}`;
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
      areaId: areaId || null,
      ...(periodType === "daily" && dailyRecurrenceType !== "none" ? {
        recurrenceType: dailyRecurrenceType,
        recurrenceDays: dailyRecurrenceType === "specific_days" ? dailyRecurrenceDays : [],
        recurrenceInterval: dailyRecurrenceType === "interval" ? dailyRecurrenceInterval : 1,
        recurrenceStartDate: dailyRecurrenceStartDate,
      } : {}),
    };
    const saved = await saveItem(newItem);
    setItems(prev => [...prev, saved]);
    setNewItemTexts(prev => ({ ...prev, [key]: "" }));
    toast.success("Goal added ✅");

    // Offer cascade flow for higher-level goals
    const nextPeriod = getNextPeriod(periodType);
    if (nextPeriod && areaId) {
      const area = areas.find(a => a.id === areaId) || null;
      setCascadeDialog({
        parentGoal: text,
        parentPeriod: periodType,
        area,
        quarter: quarterNumber,
        month: monthNumber,
      });
    }
  };

  // Direct add for area cards (no newItemTexts dependency)
  const addItemDirect = async (periodType: PlanItem["periodType"], areaId: string, text: string) => {
    const newItem: PlanItem = {
      yearNumber: selectedYear,
      periodType,
      title: text,
      completed: false,
      locked: false,
      areaId,
    };
    const saved = await saveItem(newItem);
    setItems(prev => [...prev, saved]);
    toast.success("Goal added ✅");

    // Offer cascade
    const nextPeriod = getNextPeriod(periodType);
    if (nextPeriod) {
      const area = areas.find(a => a.id === areaId) || null;
      setCascadeDialog({ parentGoal: text, parentPeriod: periodType, area });
    }
  };

  const editItemDirect = async (id: string, newTitle: string) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, title: newTitle };
      saveItem(updated);
      return updated;
    }));
    toast.success("Goal updated ✏️");
  };

  const completeAllByArea = async (periodType: PlanItem["periodType"], areaId: string) => {
    const filtered = items.filter(i => i.yearNumber === selectedYear && i.periodType === periodType && i.areaId === areaId);
    if (filtered.length === 0) return;
    const allCompleted = filtered.every(i => i.completed);
    const now = new Date().toISOString();
    const todayStr = format(new Date(), "yyyy-MM-dd");
    setItems(prev => prev.map(item => {
      if (item.yearNumber === selectedYear && item.periodType === periodType && item.areaId === areaId) {
        const updated = { ...item, completed: !allCompleted, completedAt: !allCompleted ? now : undefined };
        saveItem(updated);
        return updated;
      }
      return item;
    }));
    if (!allCompleted) {
      const historyEntries = filtered.filter(i => i.id).map(i => ({
        user_id: userId, goal_id: i.id!, completed_date: todayStr, area_id: i.areaId || null, period_type: i.periodType,
      }));
      if (historyEntries.length > 0) {
        await supabase.from("goal_completion_history" as any).upsert(historyEntries as any, { onConflict: "goal_id,completed_date" });
        setCompletionHistory(prev => {
          const next = { ...prev };
          for (const e of historyEntries) next[e.goal_id] = [todayStr, ...(next[e.goal_id] || []).filter(d => d !== todayStr)];
          return next;
        });
      }
      setCelebrationLevel(periodType);
    }
    toast.success(allCompleted ? "Goals uncompleted" : "All goals completed! 🎉");
  };

  const addCascadeGoal = async (periodType: PlanItem["periodType"], text: string, areaId: string | null, quarter?: number, month?: number) => {
    if (!text.trim()) return;
    const newItem: PlanItem = {
      yearNumber: selectedYear,
      periodType,
      quarterNumber: quarter,
      monthNumber: month,
      title: text.trim(),
      completed: false,
      locked: false,
      areaId,
    };
    const saved = await saveItem(newItem);
    setItems(prev => [...prev, saved]);
  };

  const handleCascadeSave = async () => {
    if (!cascadeDialog) return;
    const nextPeriod = getNextPeriod(cascadeDialog.parentPeriod);
    if (!nextPeriod) return;

    const areaId = cascadeDialog.area?.id || null;
    const promises: Promise<void>[] = [];

    // Save all non-empty cascade texts
    const allNextPeriods = PERIOD_ORDER.slice(PERIOD_ORDER.indexOf(nextPeriod));
    for (const period of allNextPeriods) {
      const count = period === "quarterly" ? 4 : period === "monthly" ? 3 : 3;
      for (let i = 0; i < count; i++) {
        const key = `cascade-${period}-${i}`;
        const text = cascadeTexts[key]?.trim();
        if (text) {
          let q: number | undefined;
          let m: number | undefined;
          if (period === "quarterly") q = i + 1;
          if (period === "monthly") m = i + 1;
          promises.push(addCascadeGoal(period, text, areaId, q, m));
        }
      }
    }

    await Promise.all(promises);
    if (promises.length > 0) {
      toast.success(`${promises.length} sub-goals created! 🎯`);
    }

    // Expand relevant sections
    const sectionsToExpand = new Set(expandedSections);
    for (const period of allNextPeriods) {
      sectionsToExpand.add(`${period}-${selectedYear}`);
    }
    setExpandedSections(sectionsToExpand);

    setCascadeDialog(null);
    setCascadeTexts({});
  };

  const startEdit = (item: PlanItem) => {
    if (item.locked) return;
    setEditingId(item.id || null);
    setEditText(item.title);
  };

  const saveEdit = async (id: string) => {
    const trimmed = editText.trim();
    if (!trimmed) return;
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const updated = { ...item, title: trimmed };
      saveItem(updated);
      return updated;
    }));
    setEditingId(null);
    setEditText("");
    toast.success("Goal updated ✏️");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText("");
  };

  const toggleComplete = async (id: string) => {
    const item = items.find(i => i.id === id);
    if (!item) return;
    const nowCompleting = !item.completed;
    const todayStr = format(new Date(), "yyyy-MM-dd");
    setItems(prev => prev.map(i => {
      if (i.id !== id) return i;
      const updated = { ...i, completed: nowCompleting, completedAt: nowCompleting ? new Date().toISOString() : undefined };
      saveItem(updated);
      return updated;
    }));

    // Record/remove completion history
    if (nowCompleting) {
      await supabase.from("goal_completion_history" as any).upsert({
        user_id: userId,
        goal_id: id,
        completed_date: todayStr,
        area_id: item.areaId || null,
        period_type: item.periodType,
      } as any, { onConflict: "goal_id,completed_date" });
      setCompletionHistory(prev => ({
        ...prev,
        [id]: [todayStr, ...(prev[id] || [])],
      }));
      setCelebrationLevel(item.periodType);
      // Cancel all recurring reminders linked to this goal
      await supabase.from("goal_reminders" as any)
        .update({ is_sent: true, is_recurring: false } as any)
        .eq("user_id", userId)
        .like("source_id", `%${id}%`)
        .eq("is_sent", false);
    } else {
      await supabase.from("goal_completion_history" as any)
        .delete()
        .eq("goal_id", id)
        .eq("completed_date", todayStr);
      setCompletionHistory(prev => ({
        ...prev,
        [id]: (prev[id] || []).filter(d => d !== todayStr),
      }));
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
    const todayStr = format(new Date(), "yyyy-MM-dd");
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
    // Record completion history for all items
    if (!allCompleted) {
      const historyEntries = filtered.filter(i => i.id).map(i => ({
        user_id: userId,
        goal_id: i.id!,
        completed_date: todayStr,
        area_id: i.areaId || null,
        period_type: i.periodType,
      }));
      if (historyEntries.length > 0) {
        await supabase.from("goal_completion_history" as any).upsert(historyEntries as any, { onConflict: "goal_id,completed_date" });
        setCompletionHistory(prev => {
          const next = { ...prev };
          for (const e of historyEntries) {
            next[e.goal_id] = [todayStr, ...(next[e.goal_id] || []).filter(d => d !== todayStr)];
          }
          return next;
        });
      }
      setCelebrationLevel(periodType);
    } else {
      for (const i of filtered) {
        if (i.id) {
          await supabase.from("goal_completion_history" as any).delete().eq("goal_id", i.id).eq("completed_date", todayStr);
        }
      }
      setCompletionHistory(prev => {
        const next = { ...prev };
        for (const i of filtered) {
          if (i.id) next[i.id] = (next[i.id] || []).filter(d => d !== todayStr);
        }
        return next;
      });
    }
    toast.success(allCompleted ? "All goals uncompleted" : "All goals completed! 🎉");
  };

  // Goal Areas CRUD
  const addArea = async (name: string, icon: string) => {
    if (!name.trim()) return;
    const { data } = await supabase.from("goal_areas" as any).insert({
      user_id: userId,
      name: name.trim(),
      icon,
      color: "emerald",
      sort_order: areas.length,
    }).select("*").single();
    if (data) {
      const a = data as any;
      setAreas(prev => [...prev, { id: a.id, name: a.name, icon: a.icon, color: a.color, sortOrder: a.sort_order }]);
      toast.success(`"${name}" area created 🎯`);
    }
    setNewAreaName("");
    setNewAreaIcon("🎯");
    setShowAreaCreator(false);
  };

  const editArea = async (areaId: string, updates: { name?: string; icon?: string; color?: string }) => {
    const dbUpdates: Record<string, any> = {};
    if (updates.name !== undefined) dbUpdates.name = updates.name.trim();
    if (updates.icon !== undefined) dbUpdates.icon = updates.icon;
    if (updates.color !== undefined) dbUpdates.color = updates.color;
    if (Object.keys(dbUpdates).length === 0) return;
    await supabase.from("goal_areas" as any).update(dbUpdates).eq("id", areaId);
    setAreas(prev => prev.map(a => a.id === areaId ? { ...a, ...updates } : a));
    toast.success("Area updated ✏️");
  };

  const deleteArea = async (areaId: string) => {
    await supabase.from("goal_areas" as any).delete().eq("id", areaId);
    setAreas(prev => prev.filter(a => a.id !== areaId));
    setItems(prev => prev.map(item => {
      if (item.areaId === areaId) {
        const updated = { ...item, areaId: null };
        saveItem(updated);
        return updated;
      }
      return item;
    }));
    if (selectedAreaFilter === areaId) setSelectedAreaFilter(null);
    toast.success("Area removed");
  };

  const saveAreaStartDate = async (areaId: string, date: Date | null) => {
    const dateStr = date ? format(date, "yyyy-MM-dd") : null;
    await supabase.from("goal_areas" as any).update({ start_date: dateStr }).eq("id", areaId);
    setAreas(prev => prev.map(a => a.id === areaId ? { ...a, startDate: dateStr } : a));
    toast.success(date ? `Area start date set to ${format(date, "PPP")} 📅` : "Area start date cleared");
    setAreaStartDateOpen(null);
  };

  // Effective start date: use selected area's start date if filtering by area, else global
  const effectiveStartDate = (() => {
    if (selectedAreaFilter) {
      const area = areas.find(a => a.id === selectedAreaFilter);
      if (area?.startDate) return new Date(area.startDate + "T00:00:00");
    }
    return startDate;
  })();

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

  const renderItemList = (periodType: PlanItem["periodType"], quarter?: number, month?: number, areaId?: string | null) => {
    const key = `${selectedYear}-${periodType}-${quarter || ""}-${month || ""}-${areaId || ""}`;
    let filtered = getItems(periodType, quarter, month);
    if (areaId !== undefined) {
      filtered = filtered.filter(i => (areaId ? i.areaId === areaId : !i.areaId));
    }
    const colors = PERIOD_COLORS[periodType];
    const inputText = newItemTexts[key] || "";

    return (
      <div className="space-y-2">
        {filtered.map(item => (
          <React.Fragment key={item.id}>
          <div className={cn(
            "flex items-center gap-3 rounded-lg border p-3 transition-all",
            item.completed ? `${colors.bg} ${colors.border} opacity-70` : "bg-muted border-border"
          )}>
            <Checkbox
              checked={item.completed}
              onCheckedChange={() => item.id && toggleComplete(item.id)}
              disabled={item.locked}
              className={colors.checkbox}
            />
            {editingId === item.id ? (
              <div className="flex-1 flex items-center gap-2">
                <Input
                  value={editText}
                  onChange={e => setEditText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && editText.trim()) saveEdit(item.id!);
                    if (e.key === "Escape") cancelEdit();
                  }}
                  className="bg-background border-primary/50 text-sm h-8"
                  autoFocus
                />
                <button onClick={() => saveEdit(item.id!)} className="p-1 text-emerald-400 hover:text-emerald-300"><Save className="w-3.5 h-3.5" /></button>
                <button onClick={cancelEdit} className="p-1 text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
              </div>
            ) : (
              <span
                className={cn("flex-1 text-sm cursor-pointer hover:text-foreground transition-colors", item.completed && "line-through text-muted-foreground", item.locked && "cursor-default")}
                onDoubleClick={() => startEdit(item)}
              >
                {item.title}
                {item.periodType === "daily" && item.recurrenceType && item.recurrenceType !== "none" && (
                  <button
                    onClick={(e) => { e.stopPropagation(); startRecurrenceEdit(item); }}
                    className="ml-2 inline-flex"
                    title="Edit recurrence"
                  >
                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-rose-500/30 text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors">
                      {item.recurrenceType === "daily" ? "🔁 Daily" :
                       item.recurrenceType === "specific_days" ? `🗓️ ${(item.recurrenceDays || []).map(d => DAY_LABELS[d]).join(", ")}` :
                       item.recurrenceType === "interval" ? `🔄 Every ${item.recurrenceInterval} days` : ""}
                    </Badge>
                  </button>
                )}
                {item.periodType === "daily" && (!item.recurrenceType || item.recurrenceType === "none") && (
                  <button
                    onClick={(e) => { e.stopPropagation(); startRecurrenceEdit(item); }}
                    className="ml-2 inline-flex"
                    title="Set recurrence"
                  >
                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-border text-muted-foreground hover:border-rose-500/30 hover:text-rose-400 cursor-pointer transition-colors">
                      🔁 Set repeat
                    </Badge>
                  </button>
                )}
                {item.areaId && areas.find(a => a.id === item.areaId) && (
                  <span className="ml-2 text-[10px] text-muted-foreground">
                    {areas.find(a => a.id === item.areaId)!.icon} {areas.find(a => a.id === item.areaId)!.name}
                  </span>
                )}
              </span>
            )}
            {item.completedAt && editingId !== item.id && (
              <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                ✓ {format(new Date(item.completedAt), "dd MMM yyyy, h:mm a")}
              </span>
            )}
            {editingId !== item.id && (
              <div className="flex items-center gap-0.5">
                {!item.locked && (
                  <button onClick={() => startEdit(item)} className="p-1 text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => item.id && toggleLock(item.id)}
                  className={cn("p-1 rounded-md transition-colors", item.locked ? "text-primary hover:text-foreground" : "text-muted-foreground hover:text-foreground")}
                  title={item.locked ? "Unlock" : "Lock"}
                >
                  <Lock className="w-3.5 h-3.5" />
                </button>
                {!item.locked && (
                  <button onClick={() => item.id && deleteConfirm.requestDelete(item.id)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
          {/* Per-item recurrence editor */}
          {editingRecurrenceId === item.id && item.periodType === "daily" && (
            <div className="ml-8 rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 space-y-3 animate-fade-in">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold text-rose-400 flex items-center gap-1.5">🔁 Recurrence for "{item.title}"</p>
                <button onClick={() => setEditingRecurrenceId(null)} className="text-muted-foreground hover:text-foreground p-0.5"><X className="w-3.5 h-3.5" /></button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  { value: "none" as RecurrenceType, label: "One-off" },
                  { value: "daily" as RecurrenceType, label: "Every day" },
                  { value: "specific_days" as RecurrenceType, label: "Specific days" },
                  { value: "interval" as RecurrenceType, label: "Every X days" },
                ] as const).map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => setEditRecurrenceType(opt.value)}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all",
                      editRecurrenceType === opt.value
                        ? "bg-rose-500/20 border-rose-500/50 text-rose-400"
                        : "bg-muted border-border text-muted-foreground hover:text-foreground"
                    )}
                  >{opt.label}</button>
                ))}
              </div>
              {editRecurrenceType === "specific_days" && (
                <div className="space-y-1.5">
                  <p className="text-[10px] text-muted-foreground">Select days:</p>
                  <div className="flex gap-1.5">
                    {DAY_LABELS.map((day, i) => (
                      <button
                        key={i}
                        onClick={() => setEditRecurrenceDays(prev =>
                          prev.includes(i) ? prev.filter(d => d !== i) : [...prev, i].sort()
                        )}
                        className={cn(
                          "w-9 h-9 rounded-lg text-[11px] font-semibold border transition-all",
                          editRecurrenceDays.includes(i)
                            ? "bg-rose-500/20 border-rose-500/50 text-rose-400"
                            : "bg-muted border-border text-muted-foreground hover:text-foreground"
                        )}
                      >{day}</button>
                    ))}
                  </div>
                </div>
              )}
              {editRecurrenceType === "interval" && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">Every</span>
                  <Input
                    type="number" min={2} max={7}
                    value={editRecurrenceInterval}
                    onChange={e => setEditRecurrenceInterval(Math.max(2, Math.min(7, parseInt(e.target.value) || 2)))}
                    className="w-16 h-7 text-xs text-center bg-muted border-border"
                  />
                  <span className="text-[11px] text-muted-foreground">days</span>
                </div>
              )}
              {editRecurrenceType !== "none" && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">Starting:</span>
                  <Input
                    type="date" value={editRecurrenceStartDate}
                    onChange={e => setEditRecurrenceStartDate(e.target.value)}
                    className="h-7 text-xs bg-muted border-border w-40"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <Button size="sm" onClick={() => saveRecurrenceEdit(item.id!)} className="bg-rose-500/20 text-rose-400 border border-rose-500/30 hover:bg-rose-500/30 text-xs h-7">
                  Save Recurrence
                </Button>
                {items.filter(i => i.periodType === "daily" && i.yearNumber === selectedYear).length > 1 && (
                  <Button size="sm" onClick={saveRecurrenceToAll} variant="outline" className="text-xs h-7 gap-1.5 border-rose-500/30 text-rose-400 hover:bg-rose-500/10">
                    <CheckCheck className="w-3.5 h-3.5" /> Save to All
                  </Button>
                )}
              </div>
            </div>
          )}
          </React.Fragment>
        ))}
        <div className="flex gap-2">
          <Input
            placeholder={`Add ${periodType} goal...`}
            value={inputText}
            onChange={e => setNewItemTexts(prev => ({ ...prev, [key]: e.target.value }))}
            onKeyDown={e => e.key === "Enter" && inputText.trim() && addItem(periodType, quarter, month, areaId)}
            className="bg-muted border-border text-sm"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!inputText.trim()}
            onClick={() => addItem(periodType, quarter, month, areaId)}
            className={`${colors.border} ${colors.text} hover:${colors.bg}`}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        {/* Recurrence options for daily goals */}
        {periodType === "daily" && (
          <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-3 space-y-3">
            <p className="text-[11px] font-semibold text-rose-400 flex items-center gap-1.5">🔁 Recurrence (7-day cycle)</p>
            <div className="flex flex-wrap gap-1.5">
              {([
                { value: "none" as RecurrenceType, label: "One-off" },
                { value: "daily" as RecurrenceType, label: "Every day" },
                { value: "specific_days" as RecurrenceType, label: "Specific days" },
                { value: "interval" as RecurrenceType, label: "Every X days" },
              ]).map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setDailyRecurrenceType(opt.value)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all",
                    dailyRecurrenceType === opt.value
                      ? "bg-rose-500/20 border-rose-500/50 text-rose-400"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground"
                  )}
                >{opt.label}</button>
              ))}
            </div>

            {dailyRecurrenceType === "specific_days" && (
              <div className="space-y-1.5">
                <p className="text-[10px] text-muted-foreground">Select days of the week:</p>
                <div className="flex gap-1.5">
                  {DAY_LABELS.map((day, i) => (
                    <button
                      key={i}
                      onClick={() => setDailyRecurrenceDays(prev =>
                        prev.includes(i) ? prev.filter(d => d !== i) : [...prev, i].sort()
                      )}
                      className={cn(
                        "w-9 h-9 rounded-lg text-[11px] font-semibold border transition-all",
                        dailyRecurrenceDays.includes(i)
                          ? "bg-rose-500/20 border-rose-500/50 text-rose-400"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >{day}</button>
                  ))}
                </div>
              </div>
            )}

            {dailyRecurrenceType === "interval" && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">Every</span>
                <Input
                  type="number"
                  min={2}
                  max={7}
                  value={dailyRecurrenceInterval}
                  onChange={e => setDailyRecurrenceInterval(Math.max(2, Math.min(7, parseInt(e.target.value) || 2)))}
                  className="w-16 h-7 text-xs text-center bg-muted border-border"
                />
                <span className="text-[11px] text-muted-foreground">days</span>
              </div>
            )}

            {dailyRecurrenceType !== "none" && (
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground">Starting:</span>
                <Input
                  type="date"
                  value={dailyRecurrenceStartDate}
                  onChange={e => setDailyRecurrenceStartDate(e.target.value)}
                  className="h-7 text-xs bg-muted border-border w-40"
                />
              </div>
            )}
          </div>
        )}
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

  const renderWithAreas = (periodType: PlanItem["periodType"], quarter?: number, month?: number) => {
    const uncategorized = getItems(periodType, quarter, month).filter(i => !i.areaId);
    return (
      <div className="space-y-4">
        {/* Render by area filter or all */}
        {selectedAreaFilter ? (
          <div>{renderItemList(periodType, quarter, month, selectedAreaFilter)}</div>
        ) : (
          <div className="space-y-4">
            {/* Uncategorized goals */}
            {(uncategorized.length > 0 || areas.length === 0) && (
              <div>
                {areas.length > 0 && <p className="text-[10px] text-muted-foreground mb-1 font-medium uppercase tracking-wider">General</p>}
                {renderItemList(periodType, quarter, month, null)}
              </div>
            )}
            {/* Each area */}
            {areas.map(area => {
              const areaItems = getItems(periodType, quarter, month).filter(i => i.areaId === area.id);
              return (
                <div key={area.id}>
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider flex items-center gap-1">
                      {area.icon} {area.name}
                    </p>
                    <span className="text-[9px] text-muted-foreground">({areaItems.length})</span>
                  </div>
                  {renderItemList(periodType, quarter, month, area.id)}
                </div>
              );
            })}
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
        <button onClick={() => toggleSection(key)} className="flex items-center gap-2 w-full text-left">
          {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          <h3 className={cn("text-sm font-semibold flex items-center gap-2", colors.text)}>
            {emoji} {label}
            <span className="text-[10px] text-muted-foreground font-normal">— {subtitle}</span>
          </h3>
        </button>
        {isOpen && (
          <div className="ml-6">
            {renderWithAreas(periodType, quarter, month)}
          </div>
        )}
      </div>
    );
  };

  // Cascade flow dialog
  const renderCascadeDialog = () => {
    if (!cascadeDialog) return null;
    const { parentGoal, parentPeriod, area } = cascadeDialog;
    const nextPeriod = getNextPeriod(parentPeriod);
    if (!nextPeriod) return null;

    const remainingPeriods = PERIOD_ORDER.slice(PERIOD_ORDER.indexOf(nextPeriod));
    const periodHints: Record<string, string[]> = {
      quarterly: ["Q1 milestone", "Q2 milestone", "Q3 milestone", "Q4 milestone"],
      monthly: ["Month 1 step", "Month 2 step", "Month 3 step"],
      weekly: ["This week's action", "Next week's action", "Week 3 action"],
      daily: ["Today's habit", "Morning routine", "Evening check-in"],
    };

    return (
      <Dialog open={!!cascadeDialog} onOpenChange={(v) => { if (!v) { setCascadeDialog(null); setCascadeTexts({}); } }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-400" />
              Break It Down
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-lg bg-muted/50 border border-border p-3">
              <p className="text-xs text-muted-foreground mb-1">{PERIOD_LABELS[parentPeriod]} Goal {area ? `• ${area.icon} ${area.name}` : ""}</p>
              <p className="text-sm font-medium">{parentGoal}</p>
            </div>

            <div className="flex items-center gap-2 text-muted-foreground">
              <ArrowDown className="w-4 h-4" />
              <p className="text-xs">How will you achieve this? Break it into smaller steps:</p>
            </div>

            {remainingPeriods.map(period => {
              const colors = PERIOD_COLORS[period];
              const hints = periodHints[period] || ["Step 1", "Step 2", "Step 3"];
              const count = period === "quarterly" ? 4 : 3;
              return (
                <div key={period} className={cn("rounded-lg border p-3 space-y-2", colors.border, colors.bg)}>
                  <p className={cn("text-xs font-semibold", colors.text)}>
                    {PERIOD_LABELS[period]} Goals
                  </p>
                  {Array.from({ length: count }, (_, i) => (
                    <Input
                      key={`${period}-${i}`}
                      placeholder={hints[i] || `${PERIOD_LABELS[period]} goal ${i + 1}...`}
                      value={cascadeTexts[`cascade-${period}-${i}`] || ""}
                      onChange={e => setCascadeTexts(prev => ({ ...prev, [`cascade-${period}-${i}`]: e.target.value }))}
                      className="bg-background/50 border-border text-sm h-8"
                    />
                  ))}
                </div>
              );
            })}

            <div className="flex gap-2">
              <Button className="flex-1 gap-2" onClick={handleCascadeSave}>
                <Check className="w-4 h-4" /> Save Sub-Goals
              </Button>
              <Button variant="outline" onClick={() => { setCascadeDialog(null); setCascadeTexts({}); }}>
                Skip
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  };

  return (
    <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-green-500/10">
      <CardHeader className="cursor-pointer select-none" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-xl">
            {context === "health" ? "🌿 Amazing! — Now Let's Create Your Action Plan" : "🔥 That's Awesome — Now How Do We Get There?"}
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
                  <Button variant="outline" className={cn("w-[260px] justify-start text-left font-normal", !startDate && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : <span>Pick a start date...</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate || undefined}
                    onSelect={(d) => { if (d) { saveStartDate(d); setStartDateOpen(false); } }}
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
                <button key={n} type="button" onClick={() => { setPlanYears(n); if (selectedYear > n) setSelectedYear(1); }}
                  className={cn("w-10 h-10 rounded-lg text-sm font-bold border transition-all",
                    planYears === n ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground"
                  )}
                >{n}</button>
              ))}
            </div>
          </div>

          {/* Goal Areas - Top Level */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">🏷️ Goal Areas</label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedAreaFilter(null)}
                className={cn("px-3 py-1 rounded-full text-xs font-medium border transition-all",
                  !selectedAreaFilter ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400" : "bg-muted border-border text-muted-foreground hover:text-foreground"
                )}
              >All</button>
              {areas.map(area => (
                <div key={area.id} className="flex items-center gap-1">
                  <button onClick={() => setSelectedAreaFilter(selectedAreaFilter === area.id ? null : area.id)}
                    className={cn("px-3 py-1 rounded-full text-xs font-medium border transition-all flex items-center gap-1",
                      selectedAreaFilter === area.id ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400" : "bg-muted border-border text-muted-foreground hover:text-foreground"
                    )}
                  >{area.icon} {area.name}
                    <button onClick={(e) => { e.stopPropagation(); deleteConfirm.requestDelete(`area-${area.id}`); }}
                      className="ml-1 p-0.5 hover:text-destructive transition-colors"><X className="w-2.5 h-2.5" /></button>
                  </button>
                  <Popover open={areaStartDateOpen === area.id} onOpenChange={(open) => setAreaStartDateOpen(open ? area.id : null)}>
                    <PopoverTrigger asChild>
                      <button
                        className={cn("p-1 rounded-md border transition-all", area.startDate ? "border-emerald-500/50 text-emerald-400" : "border-border text-muted-foreground hover:text-foreground")}
                        title={area.startDate ? `Start: ${format(new Date(area.startDate + "T00:00:00"), "PPP")}` : "Set area start date"}
                      >
                        <CalendarIcon className="w-3 h-3" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <div className="p-2 border-b border-border">
                        <p className="text-xs font-medium text-foreground">{area.icon} {area.name} — Start Date</p>
                        {area.startDate && (
                          <Button variant="ghost" size="sm" className="text-xs mt-1 h-6" onClick={() => saveAreaStartDate(area.id, null)}>
                            <X className="w-3 h-3 mr-1" /> Clear
                          </Button>
                        )}
                      </div>
                      <Calendar
                        mode="single"
                        selected={area.startDate ? new Date(area.startDate + "T00:00:00") : undefined}
                        onSelect={(d) => { if (d) saveAreaStartDate(area.id, d); }}
                        captionLayout="dropdown-buttons"
                        fromYear={2020}
                        toYear={2040}
                        initialFocus
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              ))}
              <button onClick={() => setShowAreaCreator(true)}
                className="px-3 py-1 rounded-full text-xs font-medium border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all flex items-center gap-1">
                <Plus className="w-3 h-3" /> Area
              </button>
            </div>

            {showAreaCreator && (
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 space-y-3">
                <p className="text-xs font-medium text-foreground">Create Goal Area</p>
                <div className="flex flex-wrap gap-1.5">
                  {activePresets.filter(p => !areas.some(a => a.name === p.name)).map(preset => (
                    <button key={preset.name} onClick={() => addArea(preset.name, preset.icon)}
                      className="px-2 py-1 rounded-md text-[11px] border border-border bg-muted text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-all flex items-center gap-1">
                      {preset.icon} {preset.name}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2 items-center">
                  <Input placeholder="Custom area name..." value={newAreaName} onChange={e => setNewAreaName(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && newAreaName.trim() && addArea(newAreaName, newAreaIcon)}
                    className="bg-muted border-border text-sm flex-1" />
                  <Input value={newAreaIcon} onChange={e => setNewAreaIcon(e.target.value)}
                    className="bg-muted border-border text-sm w-14 text-center" maxLength={2} />
                  <Button size="sm" variant="outline" disabled={!newAreaName.trim()} onClick={() => addArea(newAreaName, newAreaIcon)}>
                    <Plus className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowAreaCreator(false)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            {selectedAreaFilter && (() => {
              const area = areas.find(a => a.id === selectedAreaFilter);
              if (!area) return null;
              return (
                <p className="text-xs text-muted-foreground">
                  {area.icon} <span className="font-medium">{area.name}</span> start date: {area.startDate
                    ? <span className="text-emerald-400 font-medium">{format(new Date(area.startDate + "T00:00:00"), "PPP")}</span>
                    : <span className="italic">Not set (using global start date)</span>
                  }
                </p>
              );
            })()}
          </div>

          {/* Year Tabs */}
          <div className="space-y-3">
            <label className="text-sm font-medium text-foreground">🎯 Select Year</label>
            <div className="flex gap-2 flex-wrap">
              {Array.from({ length: planYears }, (_, i) => i + 1).map(yr => {
                const yearItems = items.filter(i => i.yearNumber === yr);
                const completedCount = yearItems.filter(i => i.completed).length;
                const yearRange = getYearDateRange(yr - 1, effectiveStartDate);
                return (
                  <button key={yr} type="button" onClick={() => setSelectedYear(yr)}
                    className={cn("px-4 py-2 rounded-lg text-sm font-semibold border transition-all relative",
                      selectedYear === yr ? "bg-emerald-500/10 border-emerald-500 text-emerald-400" : "bg-muted border-border text-muted-foreground hover:text-foreground"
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

          {/* Goal Area Cards Dashboard */}
          {areas.length > 0 && (
            <GoalAreaCards
              areas={areas}
              items={items}
              selectedYear={selectedYear}
              onToggleComplete={toggleComplete}
              onToggleLock={toggleLock}
              onDeleteItem={(id) => deleteConfirm.requestDelete(id)}
              onAddItem={addItemDirect}
              onEditItem={editItemDirect}
              onCompleteAll={completeAllByArea}
              onDeleteArea={(id) => deleteConfirm.requestDelete(`area-${id}`)}
              onEditArea={editArea}
            />
          )}

          {/* Year Content */}
          <div className="space-y-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              📌 Year {selectedYear} Goals
              {effectiveStartDate && (
                <span className="text-xs font-normal text-muted-foreground ml-1">
                  ({getYearDateRange(selectedYear - 1, effectiveStartDate)})
                </span>
              )}
            </h2>

            {/* Yearly Goals */}
            {renderSection(`yearly-${selectedYear}`, "🏆", `Year ${selectedYear} Goals`, "yearly", "What do you want to achieve this year?")}

            {/* Quarterly Breakdown */}
            <div className="space-y-3 pt-2 border-t border-emerald-500/10">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">📊 Quarterly Breakdown</h3>
              {[1, 2, 3, 4].map(q => {
                const yearOffset = selectedYear - 1;
                const quarterOffset = yearOffset * 4 + (q - 1);
                const quarterLabel = effectiveStartDate ? getQuarterLabel(quarterOffset, effectiveStartDate) : QUARTER_LABELS_DEFAULT[q - 1];
                return (
                  <div key={q} className="space-y-2">
                    {renderSection(`q${q}-${selectedYear}`, "📆", quarterLabel, "quarterly", "3-month milestones", q)}
                    {expandedSections.has(`q${q}-${selectedYear}`) && (
                      <div className="ml-6 space-y-2 pt-1">
                        {[1, 2, 3].map(m => {
                          const actualMonth = (q - 1) * 3 + m;
                          const totalMonthOffset = (selectedYear - 1) * 12 + actualMonth - 1;
                          const monthLabel = effectiveStartDate ? getMonthLabel(totalMonthOffset, effectiveStartDate) : `${MONTH_NAMES[actualMonth - 1]} (Month ${actualMonth})`;
                          return renderSection(`m${actualMonth}-${selectedYear}`, "🗓️", monthLabel, "monthly", "What's the #1 focus?", q, actualMonth);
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

              {/* Weekly Calendar View for Recurring Daily Goals */}
              {expandedSections.has(`daily-${selectedYear}`) && (() => {
                const allDailyItems = items.filter(i => i.yearNumber === selectedYear && i.periodType === "daily");
                const recurringDailyItems = allDailyItems.filter(i => i.recurrenceType && i.recurrenceType !== "none");

                const today = startOfDay(new Date());
                const weekStart = today;
                const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

                const getGoalsForDay = (date: Date) => {
                  const dayOfWeek = date.getDay();
                  return recurringDailyItems.filter(item => {
                    if (item.recurrenceType === "daily") return true;
                    if (item.recurrenceType === "specific_days") return (item.recurrenceDays || []).includes(dayOfWeek);
                    if (item.recurrenceType === "interval") {
                      const start = item.recurrenceStartDate ? startOfDay(new Date(item.recurrenceStartDate + "T00:00:00")) : today;
                      const daysSince = differenceInDays(date, start);
                      return daysSince >= 0 && daysSince % (item.recurrenceInterval || 2) === 0;
                    }
                    return false;
                  });
                };

                // Streak calculation using completion history
                const getStreak = (item: PlanItem): number => {
                  if (!item.id || !item.recurrenceType || item.recurrenceType === "none") return 0;
                  const history = completionHistory[item.id] || [];
                  const historySet = new Set(history);
                  let streak = 0;
                  // Start from today if completed, otherwise from yesterday
                  const checkStart = item.completed ? today : addDays(today, -1);
                  
                  for (let d = 0; d < 365; d++) {
                    const checkDate = addDays(checkStart, -d);
                    const checkDateStr = format(checkDate, "yyyy-MM-dd");
                    const dayOfWeek = checkDate.getDay();
                    let isDueOnDay = false;
                    
                    if (item.recurrenceType === "daily") isDueOnDay = true;
                    else if (item.recurrenceType === "specific_days") isDueOnDay = (item.recurrenceDays || []).includes(dayOfWeek);
                    else if (item.recurrenceType === "interval") {
                      const start = item.recurrenceStartDate ? startOfDay(new Date(item.recurrenceStartDate + "T00:00:00")) : today;
                      const daysSince = differenceInDays(checkDate, start);
                      isDueOnDay = daysSince >= 0 && daysSince % (item.recurrenceInterval || 2) === 0;
                    }
                    
                    if (!isDueOnDay) continue;
                    
                    if (historySet.has(checkDateStr)) {
                      streak++;
                    } else {
                      break;
                    }
                  }
                  return streak;
                };

                return (
                  <div className="ml-6 mt-4 space-y-4">
                    {/* Weekly Calendar */}
                    {recurringDailyItems.length > 0 && (
                      <div className="rounded-lg border border-rose-500/20 bg-rose-500/5 p-4 space-y-3">
                        <p className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                          📅 7-Day Recurring Goals Calendar
                          <span className="text-muted-foreground font-normal ml-1">
                            ({format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d")})
                          </span>
                          <span className="text-[9px] text-muted-foreground font-normal ml-auto">Click a day to add a goal</span>
                        </p>
                        <div className="grid grid-cols-7 gap-1">
                          {weekDays.map((day, i) => {
                            const goals = getGoalsForDay(day);
                            const isTodayDay = isToday(day);
                            const dayOfWeek = day.getDay();
                            return (
                              <div
                                key={i}
                                className={cn(
                                  "rounded-lg border p-2 min-h-[80px] transition-all cursor-pointer hover:border-rose-500/40 hover:bg-rose-500/5",
                                  isTodayDay ? "border-rose-500/50 bg-rose-500/10" : "border-border bg-muted/30"
                                )}
                                onClick={() => {
                                  // Pre-fill recurrence for this specific day
                                  setDailyRecurrenceType("specific_days");
                                  setDailyRecurrenceDays([dayOfWeek]);
                                  setDailyRecurrenceStartDate(format(day, "yyyy-MM-dd"));
                                  // Expand daily section & scroll
                                  const dailyKey = `daily-${selectedYear}`;
                                  if (!expandedSections.has(dailyKey)) {
                                    setExpandedSections(prev => new Set([...prev, dailyKey]));
                                  }
                                  // Focus the daily input
                                  setTimeout(() => {
                                    const inputs = document.querySelectorAll('input[placeholder="Add daily goal..."]');
                                    if (inputs.length > 0) (inputs[0] as HTMLInputElement).focus();
                                  }, 100);
                                }}
                                title={`Click to add a goal for ${format(day, "EEEE")}`}
                              >
                                <p className={cn(
                                  "text-[10px] font-bold text-center mb-1",
                                  isTodayDay ? "text-rose-400" : "text-muted-foreground"
                                )}>
                                  {format(day, "EEE")}
                                  <br />
                                  <span className="text-[9px] font-normal">{format(day, "d")}</span>
                                </p>
                                <div className="space-y-0.5">
                                  {goals.map(goal => (
                                    <div
                                      key={goal.id}
                                      className={cn(
                                        "text-[8px] px-1 py-0.5 rounded truncate",
                                        goal.completed && isTodayDay
                                          ? "bg-emerald-500/20 text-emerald-400 line-through"
                                          : "bg-rose-500/10 text-rose-300"
                                      )}
                                      title={goal.title}
                                    >
                                      {goal.title}
                                    </div>
                                  ))}
                                  {goals.length === 0 && (
                                    <p className="text-[8px] text-muted-foreground/50 text-center">—</p>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Streak Tracking */}
                    {recurringDailyItems.length > 0 && (
                      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 space-y-2">
                        <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">🔥 Streak Tracker</p>
                        <div className="space-y-1.5">
                          {recurringDailyItems.map(item => {
                            const streak = getStreak(item);
                            const historyDates = item.id ? (completionHistory[item.id] || []) : [];
                            const totalCompletions = historyDates.length;
                            return (
                              <div key={item.id} className="flex items-center gap-2">
                                <span className={cn(
                                  "text-lg font-bold font-mono min-w-[2rem] text-center",
                                  streak > 0 ? "text-amber-400" : "text-muted-foreground"
                                )}>
                                  {streak}
                                </span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-[11px] truncate text-foreground">{item.title}</p>
                                  <p className="text-[9px] text-muted-foreground">
                                    {item.completed ? "✅ Done today" : "⏳ Not done yet"}
                                    {" · "}{totalCompletions} total completion{totalCompletions !== 1 ? "s" : ""}
                                    {item.recurrenceType === "daily" ? " · Every day" :
                                     item.recurrenceType === "specific_days" ? ` · ${(item.recurrenceDays || []).map(d => DAY_LABELS[d]).join(", ")}` :
                                     item.recurrenceType === "interval" ? ` · Every ${item.recurrenceInterval} days` : ""}
                                  </p>
                                </div>
                                {streak >= 7 && <span className="text-sm" title={`${streak} day streak!`}>🔥🔥</span>}
                                {streak >= 3 && streak < 7 && <span className="text-sm" title={`${streak} day streak!`}>🔥</span>}
                                {streak > 0 && streak < 3 && <span className="text-sm">✨</span>}
                              </div>
                            );
                          })}
                        </div>
                        <p className="text-[9px] text-muted-foreground italic">
                          💡 Complete goals daily to build your streak. Recurring goals auto-reset each morning.
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}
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
        onConfirm={() => deleteConfirm.confirmDelete((id) => {
          if (id.startsWith("area-")) {
            deleteArea(id.replace("area-", ""));
          } else {
            deleteItem(id);
          }
        })}
        title="Remove"
        description="Are you sure? This action cannot be undone."
      />
      <GoalCelebration level={celebrationLevel} onComplete={clearCelebration} />
      {renderCascadeDialog()}
    </Card>
  );
};

export default GoalPlanSection;
