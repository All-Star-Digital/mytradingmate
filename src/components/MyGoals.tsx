import { useState, useEffect, useRef, useCallback } from "react";
import AffirmationCard from "@/components/budget/AffirmationCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { CalendarIcon, X, Pencil, Trash2, Clock, Plus, Flame, CheckCircle2, ChevronDown, ChevronRight, Lock } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { format, isToday, startOfWeek, endOfWeek, isWithinInterval } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface ActionItem {
  id: string;
  text: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
}

interface CompletionLog {
  date: string; // ISO date string (YYYY-MM-DD)
  type: "weekly" | "daily";
}

const CURRENCIES = [
  { code: "USD", symbol: "$", flag: "🇺🇸" },
  { code: "EUR", symbol: "€", flag: "🇪🇺" },
  { code: "GBP", symbol: "£", flag: "🇬🇧" },
  { code: "AUD", symbol: "A$", flag: "🇦🇺" },
  { code: "CAD", symbol: "C$", flag: "🇨🇦" },
  { code: "JPY", symbol: "¥", flag: "🇯🇵" },
  { code: "CHF", symbol: "Fr", flag: "🇨🇭" },
  { code: "NZD", symbol: "NZ$", flag: "🇳🇿" },
  { code: "SGD", symbol: "S$", flag: "🇸🇬" },
  { code: "HKD", symbol: "HK$", flag: "🇭🇰" },
  { code: "INR", symbol: "₹", flag: "🇮🇳" },
  { code: "BRL", symbol: "R$", flag: "🇧🇷" },
  { code: "ZAR", symbol: "R", flag: "🇿🇦" },
  { code: "KRW", symbol: "₩", flag: "🇰🇷" },
  { code: "MXN", symbol: "Mex$", flag: "🇲🇽" },
  { code: "SEK", symbol: "kr", flag: "🇸🇪" },
  { code: "NOK", symbol: "kr", flag: "🇳🇴" },
  { code: "CNY", symbol: "¥", flag: "🇨🇳" },
  { code: "THB", symbol: "฿", flag: "🇹🇭" },
  { code: "PHP", symbol: "₱", flag: "🇵🇭" },
];


interface MyGoalsProps {
  defaultCurrency?: string;
}

const MyGoals = ({ defaultCurrency = "USD" }: MyGoalsProps) => {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState("");

  useEffect(() => {
    if (!user) return;
    const loadName = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("user_id", user.id)
        .single();
      if (data) setDisplayName((data as any).display_name || "");
    };
    loadName();
  }, [user]);
  const [currency, setCurrency] = useState(defaultCurrency);
  const [magicNumberLocked, setMagicNumberLocked] = useState(false);
  const [goalAmount, setGoalAmount] = useState("");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [yearlyIncome, setYearlyIncome] = useState("");
  const [incomeEditSource, setIncomeEditSource] = useState<"monthly" | "yearly" | null>(null);
  const [targetDate, setTargetDate] = useState<Date | undefined>();
  const [goalSettingsLoaded, setGoalSettingsLoaded] = useState(false);

  // Sync currency with defaultCurrency prop when it changes (and user hasn't overridden)
  useEffect(() => {
    if (defaultCurrency && !goalSettingsLoaded) {
      setCurrency(defaultCurrency);
    }
  }, [defaultCurrency]);

  // Load magic number data from database
  useEffect(() => {
    if (!user) return;
    const loadGoalSettings = async () => {
      const { data } = await supabase
        .from("goal_settings" as any)
        .select("*")
        .eq("user_id", user.id)
        .single();
      if (data) {
        const d = data as any;
        setCurrency(d.currency || defaultCurrency);
        setMonthlyIncome(d.monthly_income || "");
        setYearlyIncome(d.yearly_income || "");
        setTargetDate(d.target_date ? new Date(d.target_date + "T00:00:00") : undefined);
        setMagicNumberLocked(d.is_locked || false);
        if (d.is_locked) setMagicNumberOpen(false);
      } else {
        // No saved settings — use profile default currency
        setCurrency(defaultCurrency);
      }
      setGoalSettingsLoaded(true);
    };
    loadGoalSettings();
  }, [user]);

  // Save magic number data to database
  const saveGoalSettings = async (locked: boolean) => {
    if (!user) return;
    const payload = {
      user_id: user.id,
      currency,
      monthly_income: monthlyIncome,
      yearly_income: yearlyIncome,
      target_date: targetDate ? format(targetDate, "yyyy-MM-dd") : null,
      is_locked: locked,
      updated_at: new Date().toISOString(),
    };
    const { data: existing } = await supabase
      .from("goal_settings" as any)
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (existing) {
      await supabase.from("goal_settings" as any).update(payload).eq("user_id", user.id);
    } else {
      await supabase.from("goal_settings" as any).insert(payload);
    }
  };
  const [thoughts, setThoughts] = useState<{ id?: string; text: string; addedAt: string; locked: boolean }[]>([]);
  const [newThought, setNewThought] = useState("");
  const newThoughtRef = useRef("");
  const [editingThoughtIdx, setEditingThoughtIdx] = useState<number | null>(null);
  const [editingThoughtText, setEditingThoughtText] = useState("");
  const [confirmDeleteThoughtIdx, setConfirmDeleteThoughtIdx] = useState<number | null>(null);

  // Load thoughts from database
  useEffect(() => {
    if (!user) return;
    const loadThoughts = async () => {
      const { data } = await supabase
        .from("goal_thoughts" as any)
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });
      if (data && (data as any[]).length > 0) {
        setThoughts((data as any[]).map((d: any) => ({
          id: d.id,
          text: d.text,
          addedAt: d.added_at,
          locked: d.locked,
        })));
      }
    };
    loadThoughts();
  }, [user]);
  const [quarterlyGoals, setQuarterlyGoals] = useState<[string, string, string]>(["", "", ""]);
  const [weeklyItems, setWeeklyItems] = useState<ActionItem[]>([]);
  const [dailyItems, setDailyItems] = useState<ActionItem[]>([]);
  const [newWeeklyItem, setNewWeeklyItem] = useState("");
  const [newDailyItem, setNewDailyItem] = useState("");
  const [completionLog, setCompletionLog] = useState<CompletionLog[]>([]);
  const [monthlyAction, setMonthlyAction] = useState("");
  const [monthlyActionSetAt, setMonthlyActionSetAt] = useState<string | null>(null);
  const [monthlyActionLocked, setMonthlyActionLocked] = useState(false);
  const [weeklySetAt, setWeeklySetAt] = useState<string | null>(null);
  const [dailySetAt, setDailySetAt] = useState<string | null>(null);

  // Section collapse states
  const [magicNumberOpen, setMagicNumberOpen] = useState(false);
  const [actionBreakdownOpen, setActionBreakdownOpen] = useState(false);
  const [thoughtsOpen, setThoughtsOpen] = useState(false);

  const currencySymbol = CURRENCIES.find(c => c.code === currency)?.symbol || "$";

  // Sort currencies with default on top
  const sortedCurrencies = [
    CURRENCIES.find(c => c.code === defaultCurrency)!,
    ...CURRENCIES.filter(c => c.code !== defaultCurrency),
  ].filter(Boolean);




  // Action item helpers
  const addItem = async (type: "weekly" | "daily", text: string) => {
    const item: ActionItem = { id: crypto.randomUUID(), text: text.trim(), completed: false, createdAt: new Date().toISOString() };
    if (type === "weekly") {
      setWeeklyItems(prev => [...prev, item]);
      setNewWeeklyItem("");
      if (!weeklySetAt) setWeeklySetAt(new Date().toISOString());
      // Create recurring reminder every 2 days
      if (user) {
        const remindAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
        await supabase.from("goal_reminders" as any).insert({
          user_id: user.id, reminder_type: "weekly", remind_at: remindAt.toISOString(),
          message: `📋 Weekly goal reminder: "${text.trim().substring(0, 60)}"`,
          is_recurring: true, recurrence_interval_days: 2, source_id: `weekly_${item.id}`,
        });
      }
    } else {
      setDailyItems(prev => [...prev, item]);
      setNewDailyItem("");
      if (!dailySetAt) setDailySetAt(new Date().toISOString());
      // Create daily recurring reminder until completed
      if (user) {
        const remindAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await supabase.from("goal_reminders" as any).insert([
          {
            user_id: user.id, reminder_type: "daily", remind_at: remindAt.toISOString(),
            message: `⚡ Daily action not yet completed: "${text.trim().substring(0, 60)}"`,
            is_recurring: true, recurrence_interval_days: 1, source_id: `daily_${item.id}`,
          },
          {
            user_id: user.id, reminder_type: "daily_tomorrow", remind_at: remindAt.toISOString(),
            message: `🌅 Don't forget to plan and complete tomorrow's next step!`,
            is_recurring: true, recurrence_interval_days: 1, source_id: `tomorrow_${item.id}`,
          },
        ]);
      }
    }
    toast.success("Action item added ✅");
  };

  const toggleItem = (type: "weekly" | "daily", id: string) => {
    const setter = type === "weekly" ? setWeeklyItems : setDailyItems;
    setter(prev => {
      const updated = prev.map(item =>
        item.id === id ? { ...item, completed: !item.completed, completedAt: !item.completed ? new Date().toISOString() : undefined } : item
      );
      // Check if all items now complete
      const allDone = updated.length > 0 && updated.every(i => i.completed);
      if (allDone) {
        const todayStr = format(new Date(), "yyyy-MM-dd");
        setCompletionLog(prev => {
          if (!prev.some(l => l.date === todayStr && l.type === type)) {
            toast.success(type === "weekly" ? "Weekly goals smashed! 🎯🔥" : "Daily goals crushed! ⚡🔥");
            return [...prev, { date: todayStr, type }];
          }
          return prev;
        });
      }
      return updated;
    });
  };

  const checklistDeleteConfirm = useDeleteConfirm();

  const removeItem = (type: "weekly" | "daily", id: string) => {
    const setter = type === "weekly" ? setWeeklyItems : setDailyItems;
    setter(prev => prev.filter(i => i.id !== id));
  };

  // Streak calculation
  const calculateStreak = (type: "weekly" | "daily") => {
    const logs = completionLog.filter(l => l.type === type).map(l => l.date).sort().reverse();
    if (logs.length === 0) return 0;
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < 365; i++) {
      const checkDate = new Date(today);
      checkDate.setDate(today.getDate() - i);
      const dateStr = format(checkDate, "yyyy-MM-dd");
      if (logs.includes(dateStr)) { streak++; }
      else if (i > 0) break; // allow today to not yet be done
    }
    return streak;
  };

  const dailyStreak = calculateStreak("daily");
  const weeklyStreak = calculateStreak("weekly");

  // Calculate months based on target date if set
  const getTimeframeInfo = () => {
    if (targetDate) {
      const now = new Date();
      const diffMs = targetDate.getTime() - now.getTime();
      const diffMonths = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30.44)));
      const diffYears = (diffMonths / 12).toFixed(1);
      const requiredMonthly = goalAmount ? (parseFloat(goalAmount) / diffMonths) : 0;
      return { months: diffMonths, years: diffYears, requiredMonthly };
    }
    if (goalAmount && monthlyIncome) {
      const months = Math.ceil(parseFloat(goalAmount) / parseFloat(monthlyIncome));
      return { months, years: (months / 12).toFixed(1), requiredMonthly: parseFloat(monthlyIncome) };
    }
    return null;
  };

  const timeframe = getTimeframeInfo();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AffirmationCard page="goals" />
      {/* Hero Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">
          🎯 {displayName ? `${displayName}'s Goals` : "My Trading Goals"} 🚀
        </h1>
        <p className="text-muted-foreground text-lg">
          Dream big, trade smart, live free ✨
        </p>
      </div>

      {/* Goal Amount Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10">
        <CardHeader className="cursor-pointer select-none" onClick={() => setMagicNumberOpen(!magicNumberOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-xl">
              💰 What's Your Magic Number?
            </CardTitle>
            {magicNumberOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
          </div>
          <p className="text-sm text-muted-foreground">
            How much do you need to live off your trading income?
          </p>
        </CardHeader>
        {magicNumberOpen && (
        <CardContent className="space-y-4">
          {magicNumberLocked ? (
            /* Locked summary view */
            <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 text-center space-y-2 relative">
              <button
                onClick={() => setMagicNumberLocked(false)}
                className="absolute top-3 right-3 flex items-center gap-1 px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors border border-border"
                title="Unlock to Edit"
              >
                <Lock className="w-3 h-3" />
                Unlock
              </button>
              {targetDate && (
                <p className="text-xs text-muted-foreground">
                  🎯 Target: <span className="text-foreground font-medium">{format(targetDate, "PPP")}</span>
                </p>
              )}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-primary/10">
                <div>
                  <p className="text-xs text-muted-foreground">Monthly</p>
                  <p className="text-lg font-semibold text-foreground">{currencySymbol}{parseFloat(monthlyIncome || "0").toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Yearly</p>
                  <p className="text-lg font-semibold text-foreground">{currencySymbol}{parseFloat(yearlyIncome || "0").toLocaleString()}</p>
                </div>
              </div>
            </div>
          ) : (
            /* Editable form view */
            <div className="space-y-4">
              {/* Currency & Target Date side by side */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">💱 Currency</label>
                  <Select value={currency} onValueChange={setCurrency}>
                    <SelectTrigger className="w-full bg-muted border-border">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {sortedCurrencies.map(c => (
                        <SelectItem key={c.code} value={c.code}>
                          {c.flag} {c.code}{c.code === defaultCurrency ? " (default)" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">📅 Target Date</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal bg-muted border-border",
                          !targetDate && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {targetDate ? format(targetDate, "PP") : <span>Pick date...</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={targetDate}
                        onSelect={setTargetDate}
                        disabled={(date) => date < new Date()}
                        initialFocus
                        className={cn("p-3 pointer-events-auto")}
                        captionLayout="dropdown-buttons"
                        fromYear={new Date().getFullYear()}
                        toYear={new Date().getFullYear() + 30}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">
                    💵 Monthly income goal
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                      {currencySymbol}
                    </span>
                    <Input
                      type="number"
                      placeholder="e.g. 5,000"
                      value={monthlyIncome}
                      onChange={e => {
                        const val = e.target.value;
                        setMonthlyIncome(val);
                        setIncomeEditSource("monthly");
                        setYearlyIncome(val ? (parseFloat(val) * 12).toString() : "");
                      }}
                      className={cn("pl-8 bg-muted border-border", incomeEditSource === "monthly" && monthlyIncome && "ring-1 ring-primary/30")}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">
                    📅 Yearly income goal
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                      {currencySymbol}
                    </span>
                    <Input
                      type="number"
                      placeholder="e.g. 60,000"
                      value={yearlyIncome}
                      onChange={e => {
                        const val = e.target.value;
                        setYearlyIncome(val);
                        setIncomeEditSource("yearly");
                        setMonthlyIncome(val ? (parseFloat(val) / 12).toFixed(2) : "");
                      }}
                      className={cn("pl-8 bg-muted border-border", incomeEditSource === "yearly" && yearlyIncome && "ring-1 ring-primary/30")}
                    />
                  </div>
                </div>
              </div>

              {/* Next button to lock */}
              {(monthlyIncome || yearlyIncome) && (
                <Button
                  className="w-full"
                  onClick={async () => {
                    await saveGoalSettings(true);
                    setMagicNumberLocked(true);
                    setMagicNumberOpen(false);
                    setThoughtsOpen(true);
                    toast.success("Magic Number saved & locked! 🔒 Now tell us what it means to you...");
                  }}
                >
                  <Lock className="w-4 h-4 mr-2" />
                  Save & Lock 🔒
                </Button>
              )}
            </div>
          )}
        </CardContent>
        )}
      </Card>

      {/* What Would It Mean To You */}
      <Card className="border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-violet-500/10">
        <CardHeader className="cursor-pointer select-none" onClick={() => setThoughtsOpen(!thoughtsOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-xl">
              💭 What Would It Mean To You?
            </CardTitle>
            {thoughtsOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
          </div>
          <p className="text-sm text-muted-foreground">
            Close your eyes... imagine you've hit your goal. What does life look like? 🌅
          </p>
        </CardHeader>
        {thoughtsOpen && (
        <CardContent className="space-y-4">
          {thoughts.map((t, idx) => (
            <div key={idx} className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4 space-y-2">
              {editingThoughtIdx === idx ? (
                <>
                  <Textarea
                    value={editingThoughtText}
                    onChange={e => setEditingThoughtText(e.target.value)}
                    className="bg-background/50 border-border min-h-[80px] text-sm"
                    autoFocus
                  />
                  <div className="flex gap-2 justify-end">
                    <Button size="sm" variant="ghost" onClick={() => setEditingThoughtIdx(null)}>Cancel</Button>
                    <Button size="sm" onClick={async () => {
                      const thought = thoughts[idx];
                      if (thought?.id) {
                        await supabase.from("goal_thoughts" as any).update({ text: editingThoughtText, locked: true }).eq("id", thought.id);
                      }
                      setThoughts(prev => prev.map((th, i) => i === idx ? { ...th, text: editingThoughtText, locked: true } : th));
                      setEditingThoughtIdx(null);
                      toast.success("Thought saved & locked ✏️🔒");
                    }}>
                      <Lock className="w-3.5 h-3.5 mr-1" />
                      Save & Lock
                    </Button>
                  </div>
                </>
              ) : confirmDeleteThoughtIdx === idx ? (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">Are you sure you want to remove this thought? 🤔</p>
                  <div className="flex gap-2 justify-end">
                    <Button size="sm" variant="ghost" onClick={() => setConfirmDeleteThoughtIdx(null)}>Keep it</Button>
                    <Button size="sm" variant="destructive" onClick={async () => {
                      const thought = thoughts[idx];
                      if (thought?.id) {
                        await supabase.from("goal_thoughts" as any).delete().eq("id", thought.id);
                      }
                      setThoughts(prev => prev.filter((_, i) => i !== idx));
                      setConfirmDeleteThoughtIdx(null);
                      toast.success("Thought removed");
                    }}>Yes, remove</Button>
                  </div>
                </div>
              ) : t.locked ? (
                <>
                  <div className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 rounded-lg p-4 border border-primary/20">
                    <p className="text-base font-semibold text-foreground whitespace-pre-wrap leading-relaxed italic">
                      "{t.text}"
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>{format(new Date(t.addedAt), "dd MMM yyyy 'at' h:mm a")}</span>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={async () => {
                          const thought = thoughts[idx];
                          if (thought?.id) {
                            await supabase.from("goal_thoughts" as any).update({ locked: false }).eq("id", thought.id);
                          }
                          setThoughts(prev => prev.map((th, i) => i === idx ? { ...th, locked: false } : th));
                          toast("Thought unlocked for editing 🔓");
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors"
                        title="Unlock to Edit"
                      >
                        <Lock className="w-3 h-3" />
                        Unlock
                      </button>
                      <button
                        onClick={() => setConfirmDeleteThoughtIdx(idx)}
                        className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 rounded-lg p-4 border border-primary/20">
                    <p className="text-base font-semibold text-foreground whitespace-pre-wrap leading-relaxed italic">
                      "{t.text}"
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>{format(new Date(t.addedAt), "dd MMM yyyy 'at' h:mm a")}</span>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => { setEditingThoughtIdx(idx); setEditingThoughtText(t.text); }}
                        className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors"
                        title="Edit"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async () => {
                          const thought = thoughts[idx];
                          if (thought?.id) {
                            await supabase.from("goal_thoughts" as any).update({ locked: true }).eq("id", thought.id);
                          }
                          setThoughts(prev => prev.map((th, i) => i === idx ? { ...th, locked: true } : th));
                          toast.success("Thought saved & locked 🔒");
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors"
                        title="Save & Lock"
                      >
                        <Lock className="w-3 h-3" />
                        Lock
                      </button>
                      <button
                        onClick={() => setConfirmDeleteThoughtIdx(idx)}
                        className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                        title="Remove"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
          <div className="space-y-2">
            <Textarea
              placeholder="Write freely... e.g. I'd finally quit my 9-5, spend mornings with my kids, travel whenever I want, never worry about bills again... 🌟"
              value={newThought}
              onChange={e => { setNewThought(e.target.value); newThoughtRef.current = e.target.value; }}
              className="bg-muted border-border min-h-[100px] text-sm"
            />
            <Button
              size="sm"
              disabled={!newThought.trim()}
              onClick={async () => {
                const val = newThoughtRef.current.trim();
                if (!val || !user) return;
                const addedAt = new Date().toISOString();
                const { data: inserted } = await supabase
                  .from("goal_thoughts" as any)
                  .insert({ user_id: user.id, text: val, added_at: addedAt, locked: true })
                  .select("id")
                  .single();
                setThoughts(prev => [...prev, { id: (inserted as any)?.id, text: val, addedAt, locked: true }]);
                setNewThought("");
                newThoughtRef.current = "";
                toast.success("Thought saved & locked! 💭🔒");
              }}
              className="w-full"
            >
              <Lock className="w-4 h-4 mr-2" />
              Save Thought & Lock 🔒
            </Button>
          </div>
        </CardContent>
        )}
      </Card>

      {/* Action Breakdown Card */}
        <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-green-500/10">
          <CardHeader className="cursor-pointer select-none" onClick={() => setActionBreakdownOpen(!actionBreakdownOpen)}>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-xl">
                🔥 That's Awesome — Now How Do We Get There?
              </CardTitle>
              {actionBreakdownOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
            </div>
            <p className="text-sm text-muted-foreground">
              Let's break your big goal into bite-sized action steps 🧩
            </p>
          </CardHeader>
          {actionBreakdownOpen && (
          <CardContent className="space-y-6">
            {/* 3-Month Goals */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-emerald-400 flex items-center gap-2">
                📆 3-Month Goals
                <span className="text-[10px] text-muted-foreground font-normal">— What 3 milestones will move the needle?</span>
              </h3>
              {[0, 1, 2].map(i => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-xs font-bold text-emerald-400/70 w-6">#{i + 1}</span>
                  <Input
                    placeholder={
                      i === 0 ? "e.g. Build a consistent trading strategy with 60%+ win rate"
                        : i === 1 ? "e.g. Grow account by 10% through disciplined risk management"
                        : "e.g. Complete advanced options course and paper trade strategies"
                    }
                    value={quarterlyGoals[i]}
                    onChange={e => setQuarterlyGoals(prev => {
                      const next = [...prev] as [string, string, string];
                      next[i] = e.target.value;
                      return next;
                    })}
                    className="bg-muted border-border text-sm"
                  />
                </div>
              ))}
            </div>

            {/* This Month */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-cyan-400 flex items-center gap-2">
                  🗓️ This Month
                  <span className="text-[10px] text-muted-foreground font-normal">— What's the #1 thing I need to do?</span>
                </h3>
                {monthlyActionSetAt && (
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>Set {format(new Date(monthlyActionSetAt), "dd MMM yyyy")}</span>
                  </div>
                )}
              </div>
              {monthlyActionLocked ? (
                <div className="rounded-lg bg-cyan-500/5 border border-cyan-500/20 p-3 relative">
                  <button
                    onClick={() => setMonthlyActionLocked(false)}
                    className="absolute top-2 right-2 p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                    title="Edit"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <p className="text-sm text-foreground whitespace-pre-wrap pr-8">{monthlyAction}</p>
                </div>
              ) : (
                <>
                  <Textarea
                    placeholder="e.g. Backtest my strategy on 50 trades, journal every trade, stick to 1% risk per trade..."
                    value={monthlyAction}
                    onChange={e => setMonthlyAction(e.target.value)}
                    className="bg-muted border-border min-h-[80px] text-sm"
                  />
                  {monthlyAction.trim() && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
                      onClick={async () => {
                        const now = new Date().toISOString();
                        setMonthlyActionSetAt(now);
                        setMonthlyActionLocked(true);
                        toast.success("Monthly goal saved! 🗓️");
                        // Create reminders at 14 days and 7 days before 30-day expiry
                        if (user) {
                          const setDate = new Date(now);
                          const sourceId = `monthly_${Date.now()}`;
                          const remind14d = new Date(setDate.getTime() + 16 * 24 * 60 * 60 * 1000);
                          const remind7d = new Date(setDate.getTime() + 23 * 24 * 60 * 60 * 1000);
                          await supabase.from("goal_reminders" as any).insert([
                            { user_id: user.id, reminder_type: "monthly_14d", remind_at: remind14d.toISOString(), message: `Your monthly goal expires in 14 days: "${monthlyAction.substring(0, 60)}..."`, source_id: sourceId },
                            { user_id: user.id, reminder_type: "monthly_7d", remind_at: remind7d.toISOString(), message: `⚠️ Your monthly goal expires in 7 days! "${monthlyAction.substring(0, 60)}..."`, source_id: sourceId },
                          ]);
                        }
                      }}
                    >
                      Save ✅
                    </Button>
                  )}
                </>
              )}
            </div>

            {/* This Week - Checklist */}
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-semibold text-amber-400 flex items-center gap-2">
                  📋 This Week
                  <span className="text-[10px] text-muted-foreground font-normal">— Break it down further</span>
                </h3>
                <div className="flex items-center gap-2">
                  {weeklySetAt && (
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>Set {format(new Date(weeklySetAt), "dd MMM yyyy")}</span>
                    </div>
                  )}
                  {weeklyStreak > 0 && (
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-xs font-bold text-amber-400">{weeklyStreak} week streak</span>
                    </div>
                  )}
                </div>
              </div>
              {weeklyItems.map(item => (
                <div key={item.id} className={cn(
                  "flex items-center gap-3 rounded-lg border p-3 transition-all",
                  item.completed ? "bg-amber-500/5 border-amber-500/20 opacity-70" : "bg-muted border-border"
                )}>
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={() => toggleItem("weekly", item.id)}
                    className="border-amber-500/50 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500"
                  />
                  <span className={cn("flex-1 text-sm", item.completed && "line-through text-muted-foreground")}>{item.text}</span>
                  {item.completedAt && (
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-amber-400" />
                      {format(new Date(item.completedAt), "dd MMM")}
                    </span>
                  )}
                  <button onClick={() => checklistDeleteConfirm.requestDelete(`weekly:${item.id}`)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Review 10 backtested setups..."
                  value={newWeeklyItem}
                  onChange={e => setNewWeeklyItem(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && newWeeklyItem.trim() && addItem("weekly", newWeeklyItem)}
                  className="bg-muted border-border text-sm"
                />
                <Button size="sm" variant="outline" disabled={!newWeeklyItem.trim()} onClick={() => addItem("weekly", newWeeklyItem)} className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {weeklyItems.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-amber-500 transition-all duration-500" style={{ width: `${(weeklyItems.filter(i => i.completed).length / weeklyItems.length) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-muted-foreground font-medium">{weeklyItems.filter(i => i.completed).length}/{weeklyItems.length}</span>
                </div>
              )}
            </div>

            {/* Today - Checklist */}
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="text-sm font-semibold text-rose-400 flex items-center gap-2">
                  ⚡ Today
                  <span className="text-[10px] text-muted-foreground font-normal">— One step right now</span>
                </h3>
                <div className="flex items-center gap-2">
                  {dailySetAt && (
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>Set {format(new Date(dailySetAt), "dd MMM yyyy")}</span>
                    </div>
                  )}
                  {dailyStreak > 0 && (
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20">
                      <Flame className="w-3.5 h-3.5 text-rose-400" />
                      <span className="text-xs font-bold text-rose-400">{dailyStreak} day streak</span>
                    </div>
                  )}
                </div>
              </div>
              {dailyItems.map(item => (
                <div key={item.id} className={cn(
                  "flex items-center gap-3 rounded-lg border p-3 transition-all",
                  item.completed ? "bg-rose-500/5 border-rose-500/20 opacity-70" : "bg-muted border-border"
                )}>
                  <Checkbox
                    checked={item.completed}
                    onCheckedChange={() => toggleItem("daily", item.id)}
                    className="border-rose-500/50 data-[state=checked]:bg-rose-500 data-[state=checked]:border-rose-500"
                  />
                  <span className={cn("flex-1 text-sm", item.completed && "line-through text-muted-foreground")}>{item.text}</span>
                  {item.completedAt && (
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-rose-400" />
                      {format(new Date(item.completedAt), "h:mm a")}
                    </span>
                  )}
                  <button onClick={() => checklistDeleteConfirm.requestDelete(`daily:${item.id}`)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Journal yesterday's trade..."
                  value={newDailyItem}
                  onChange={e => setNewDailyItem(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && newDailyItem.trim() && addItem("daily", newDailyItem)}
                  className="bg-muted border-border text-sm"
                />
                <Button size="sm" variant="outline" disabled={!newDailyItem.trim()} onClick={() => addItem("daily", newDailyItem)} className="border-rose-500/30 text-rose-400 hover:bg-rose-500/10">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {dailyItems.length > 0 && (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full bg-rose-500 transition-all duration-500" style={{ width: `${(dailyItems.filter(i => i.completed).length / dailyItems.length) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-muted-foreground font-medium">{dailyItems.filter(i => i.completed).length}/{dailyItems.length}</span>
                </div>
              )}
            </div>

            {/* Streak Summary */}
            {(dailyStreak > 0 || weeklyStreak > 0) && (
              <div className="rounded-xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-purple-500/10 border border-amber-500/20 p-4 text-center space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <Flame className="w-5 h-5 text-amber-400" />
                  <span className="text-sm font-bold text-foreground">You're on fire!</span>
                  <Flame className="w-5 h-5 text-rose-400" />
                </div>
                <p className="text-xs text-muted-foreground">
                  {dailyStreak > 0 && <span className="text-rose-400 font-medium">{dailyStreak} day{dailyStreak !== 1 ? "s" : ""}</span>}
                  {dailyStreak > 0 && weeklyStreak > 0 && " · "}
                  {weeklyStreak > 0 && <span className="text-amber-400 font-medium">{weeklyStreak} week{weeklyStreak !== 1 ? "s" : ""}</span>}
                  {" "}of consistent action 🏆
                </p>
              </div>
            )}

            {/* Motivational nudge */}
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3 text-center">
              <p className="text-xs text-muted-foreground">
                💡 <span className="text-emerald-400 font-medium">Small daily actions compound into massive results.</span> You've got this! 🚀
              </p>
            </div>
          </CardContent>
          )}
        </Card>

      {/* Motivational Footer */}
      <div className="text-center py-6 space-y-2">
        <p className="text-2xl">🌟 Keep your eyes on the prize 🌟</p>
        <p className="text-sm text-muted-foreground">
          Every trade brings you one step closer to your dreams
        </p>
        <div className="flex justify-center gap-2 text-2xl pt-2">
          🎯 📈 💪 🔥 🚀
        </div>
      </div>
      <DeleteConfirmDialog
        open={checklistDeleteConfirm.isOpen}
        onOpenChange={() => checklistDeleteConfirm.cancelDelete()}
        onConfirm={() => checklistDeleteConfirm.confirmDelete((id) => {
          const [type, itemId] = id.split(':');
          removeItem(type as "weekly" | "daily", itemId);
        })}
        title="Remove Item"
        description="Are you sure you want to remove this item? This action cannot be undone."
      />
    </div>
  );
};

export default MyGoals;
