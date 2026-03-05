import { useState, useEffect, useRef, useCallback } from "react";
import AffirmationCard from "@/components/budget/AffirmationCard";
import GoalPlanSection from "@/components/goals/GoalPlanSection";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { CalendarIcon, X, Pencil, Trash2, Clock, Plus, Flame, CheckCircle2, ChevronDown, ChevronRight, Lock, Quote } from "lucide-react";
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
  context?: "trading" | "health";
}

const MyGoals = ({ defaultCurrency = "USD", context = "trading" }: MyGoalsProps) => {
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
  const [reminderFrequencyHours, setReminderFrequencyHours] = useState(4);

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
        setReminderFrequencyHours(d.reminder_frequency_hours ?? 4);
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
      reminder_frequency_hours: reminderFrequencyHours,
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
      // Create recurring reminder using custom frequency
      if (user) {
        const freqHours = reminderFrequencyHours * 2; // weekly = 2x the daily frequency
        const remindAt = new Date(Date.now() + freqHours * 60 * 60 * 1000);
        await supabase.from("goal_reminders" as any).insert({
          user_id: user.id, reminder_type: "weekly", remind_at: remindAt.toISOString(),
          message: `📋 Weekly goal reminder: "${text.trim().substring(0, 60)}"`,
          is_recurring: true, recurrence_interval_hours: freqHours, source_id: `weekly_${item.id}`,
        });
      }
    } else {
      setDailyItems(prev => [...prev, item]);
      setNewDailyItem("");
      if (!dailySetAt) setDailySetAt(new Date().toISOString());
      // Create multi-daily recurring reminder using custom frequency
      if (user) {
        const remindAt = new Date(Date.now() + reminderFrequencyHours * 60 * 60 * 1000);
        await supabase.from("goal_reminders" as any).insert([
          {
            user_id: user.id, reminder_type: "daily", remind_at: remindAt.toISOString(),
            message: `⚡ Daily action not yet completed: "${text.trim().substring(0, 60)}"`,
            is_recurring: true, recurrence_interval_hours: reminderFrequencyHours, source_id: `daily_${item.id}`,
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

  const toggleItem = async (type: "weekly" | "daily", id: string) => {
    const setter = type === "weekly" ? setWeeklyItems : setDailyItems;
    let wasCompleting = false;
    setter(prev => {
      const item = prev.find(i => i.id === id);
      wasCompleting = item ? !item.completed : false;
      const updated = prev.map(item =>
        item.id === id ? { ...item, completed: !item.completed, completedAt: !item.completed ? new Date().toISOString() : undefined } : item
      );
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
    // Cancel recurring reminders when confirmed complete
    if (wasCompleting && user) {
      const sourcePatterns = type === "daily" 
        ? [`daily_${id}`, `tomorrow_${id}`] 
        : [`weekly_${id}`];
      for (const src of sourcePatterns) {
        await supabase.from("goal_reminders" as any)
          .update({ is_sent: true, is_recurring: false } as any)
          .eq("user_id", user.id)
          .eq("source_id", src)
          .eq("is_sent", false);
      }
    }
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

  const isHealth = context === "health";

  const thoughtsSection = (
    <Card className="border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-violet-500/10">
      <CardHeader className="cursor-pointer select-none" onClick={() => setThoughtsOpen(!thoughtsOpen)}>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-xl">
            {isHealth ? "🌿 What Does Ultimate Health Look Like For You?" : "💭 What Would It Mean To You?"}
          </CardTitle>
          {thoughtsOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
        </div>
        <p className="text-sm text-muted-foreground">
          {isHealth
            ? "Close your eyes... imagine your healthiest self. What does that life look like? 🌅"
            : "Close your eyes... imagine you've hit your goal. What does life look like? 🌅"}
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
                    <button onClick={async () => { const thought = thoughts[idx]; if (thought?.id) { await supabase.from("goal_thoughts" as any).update({ locked: false }).eq("id", thought.id); } setThoughts(prev => prev.map((th, i) => i === idx ? { ...th, locked: false } : th)); toast("Thought unlocked for editing 🔓"); }} className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors" title="Unlock to Edit"><Lock className="w-3 h-3" />Unlock</button>
                    <button onClick={async () => { if (!user) return; await supabase.from("quote_catalogue" as any).insert({ user_id: user.id, quote: t.text, is_active: false, locked: true, color: "primary" }); toast.success("Added to My Quotes catalogue! 📜✨"); }} className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors" title="Add to My Quotes"><Quote className="w-3 h-3" />Add to Quotes</button>
                    <button onClick={() => setConfirmDeleteThoughtIdx(idx)} className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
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
                    <button onClick={() => { setEditingThoughtIdx(idx); setEditingThoughtText(t.text); }} className="p-1 rounded-md text-muted-foreground hover:text-foreground transition-colors" title="Edit"><Pencil className="w-3.5 h-3.5" /></button>
                    <button onClick={async () => { const thought = thoughts[idx]; if (thought?.id) { await supabase.from("goal_thoughts" as any).update({ locked: true }).eq("id", thought.id); } setThoughts(prev => prev.map((th, i) => i === idx ? { ...th, locked: true } : th)); toast.success("Thought saved & locked 🔒"); }} className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors" title="Save & Lock"><Lock className="w-3 h-3" />Lock</button>
                    <button onClick={async () => { if (!user) return; await supabase.from("quote_catalogue" as any).insert({ user_id: user.id, quote: t.text, is_active: false, locked: true, color: "primary" }); toast.success("Added to My Quotes catalogue! 📜✨"); }} className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors" title="Add to My Quotes"><Quote className="w-3 h-3" />Add to Quotes</button>
                    <button onClick={() => setConfirmDeleteThoughtIdx(idx)} className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors" title="Remove"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
        <div className="space-y-2">
          <Textarea
            placeholder={isHealth
              ? "Write freely... e.g. I'd have boundless energy, sleep deeply every night, feel strong and confident in my body... 🌟"
              : "Write freely... e.g. I'd finally quit my 9-5, spend mornings with my kids, travel whenever I want, never worry about bills again... 🌟"}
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
              const { data: inserted } = await supabase.from("goal_thoughts" as any).insert({ user_id: user.id, text: val, added_at: addedAt, locked: true }).select("id").single();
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
  );

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AffirmationCard page="goals" />
      {/* Hero Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">
          {isHealth
            ? `🌿 ${displayName ? `${displayName}'s Health Goals` : "My Health Goals"} 💪`
            : `🎯 ${displayName ? `${displayName}'s Goals` : "My Trading Goals"} 🚀`}
        </h1>
        <p className="text-muted-foreground text-lg">
          {isHealth ? "Nourish your body, strengthen your mind, live your best life ✨" : "Dream big, trade smart, live free ✨"}
        </p>
      </div>

      {/* For health: thoughts first, no magic number. For trading: magic number first, then thoughts */}
      {isHealth ? (
        <>
          {thoughtsSection}
        </>
      ) : (
        <>
          {/* Magic Number Card */}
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
                <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 text-center space-y-2 relative">
                  <button onClick={() => setMagicNumberLocked(false)} className="absolute top-3 right-3 flex items-center gap-1 px-2 py-1 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-accent transition-colors border border-border" title="Unlock to Edit"><Lock className="w-3 h-3" />Unlock</button>
                  {targetDate && (<p className="text-xs text-muted-foreground">🎯 Target: <span className="text-foreground font-medium">{format(targetDate, "PPP")}</span></p>)}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-primary/10">
                    <div><p className="text-xs text-muted-foreground">Monthly</p><p className="text-lg font-semibold text-foreground">{currencySymbol}{parseFloat(monthlyIncome || "0").toLocaleString()}</p></div>
                    <div><p className="text-xs text-muted-foreground">Yearly</p><p className="text-lg font-semibold text-foreground">{currencySymbol}{parseFloat(yearlyIncome || "0").toLocaleString()}</p></div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium text-foreground mb-1.5 block">💱 Currency</label>
                      <Select value={currency} onValueChange={setCurrency}><SelectTrigger className="w-full bg-muted border-border"><SelectValue /></SelectTrigger><SelectContent>{sortedCurrencies.map(c => (<SelectItem key={c.code} value={c.code}>{c.flag} {c.code}{c.code === defaultCurrency ? " (default)" : ""}</SelectItem>))}</SelectContent></Select>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground mb-1.5 block">📅 Target Date <span className="text-muted-foreground text-xs">(optional)</span></label>
                      <div className="flex gap-1">
                        <Popover><PopoverTrigger asChild><Button variant="outline" className={cn("flex-1 justify-start text-left font-normal bg-muted border-border", !targetDate && "text-muted-foreground")}><CalendarIcon className="mr-2 h-4 w-4" />{targetDate ? format(targetDate, "PP") : <span>Pick date...</span>}</Button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={targetDate} onSelect={setTargetDate} disabled={(date) => date < new Date()} initialFocus className={cn("p-3 pointer-events-auto")} captionLayout="dropdown-buttons" fromYear={new Date().getFullYear()} toYear={new Date().getFullYear() + 30} /></PopoverContent></Popover>
                        {targetDate && (<Button variant="ghost" size="icon" className="h-10 w-10 text-muted-foreground hover:text-destructive" onClick={() => setTargetDate(undefined)} title="Clear date"><X className="w-4 h-4" /></Button>)}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-1.5 block">🔔 Reminder Frequency</label>
                    <Select value={String(reminderFrequencyHours)} onValueChange={(v) => { setReminderFrequencyHours(Number(v)); setTimeout(() => saveGoalSettings(magicNumberLocked), 100); }}><SelectTrigger className="w-full bg-muted border-border"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="1">Every 1 hour</SelectItem><SelectItem value="2">Every 2 hours</SelectItem><SelectItem value="4">Every 4 hours</SelectItem><SelectItem value="6">Every 6 hours</SelectItem><SelectItem value="8">Every 8 hours</SelectItem><SelectItem value="12">Every 12 hours</SelectItem><SelectItem value="24">Once a day</SelectItem></SelectContent></Select>
                    <p className="text-[10px] text-muted-foreground mt-1">How often you'll be reminded about incomplete goals</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-sm font-medium text-foreground mb-1.5 block">💵 Monthly income goal</label>
                      <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">{currencySymbol}</span><Input type="number" placeholder="e.g. 5,000" value={monthlyIncome} onChange={e => { const val = e.target.value; setMonthlyIncome(val); setIncomeEditSource("monthly"); setYearlyIncome(val ? (parseFloat(val) * 12).toString() : ""); }} className={cn("pl-8 bg-muted border-border", incomeEditSource === "monthly" && monthlyIncome && "ring-1 ring-primary/30")} /></div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-foreground mb-1.5 block">📅 Yearly income goal</label>
                      <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">{currencySymbol}</span><Input type="number" placeholder="e.g. 60,000" value={yearlyIncome} onChange={e => { const val = e.target.value; setYearlyIncome(val); setIncomeEditSource("yearly"); setMonthlyIncome(val ? (parseFloat(val) / 12).toFixed(2) : ""); }} className={cn("pl-8 bg-muted border-border", incomeEditSource === "yearly" && yearlyIncome && "ring-1 ring-primary/30")} /></div>
                    </div>
                  </div>
                  {(monthlyIncome || yearlyIncome) && (
                    <Button className="w-full" onClick={async () => { await saveGoalSettings(true); setMagicNumberLocked(true); setMagicNumberOpen(false); setThoughtsOpen(true); toast.success("Magic Number saved & locked! 🔒 Now tell us what it means to you..."); }}><Lock className="w-4 h-4 mr-2" />Save & Lock 🔒</Button>
                  )}
                </div>
              )}
            </CardContent>
            )}
          </Card>

          {thoughtsSection}
        </>
      )}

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
                  <label className="text-sm font-medium text-foreground mb-1.5 block">📅 Target Date <span className="text-muted-foreground text-xs">(optional)</span></label>
                  <div className="flex gap-1">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "flex-1 justify-start text-left font-normal bg-muted border-border",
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
                    {targetDate && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 text-muted-foreground hover:text-destructive"
                        onClick={() => setTargetDate(undefined)}
                        title="Clear date"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Reminder Frequency */}
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🔔 Reminder Frequency</label>
                <Select value={String(reminderFrequencyHours)} onValueChange={(v) => { setReminderFrequencyHours(Number(v)); setTimeout(() => saveGoalSettings(magicNumberLocked), 100); }}>
                  <SelectTrigger className="w-full bg-muted border-border">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Every 1 hour</SelectItem>
                    <SelectItem value="2">Every 2 hours</SelectItem>
                    <SelectItem value="4">Every 4 hours</SelectItem>
                    <SelectItem value="6">Every 6 hours</SelectItem>
                    <SelectItem value="8">Every 8 hours</SelectItem>
                    <SelectItem value="12">Every 12 hours</SelectItem>
                    <SelectItem value="24">Once a day</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-[10px] text-muted-foreground mt-1">How often you'll be reminded about incomplete goals</p>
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
                        onClick={async () => {
                          if (!user) return;
                          await supabase.from("quote_catalogue" as any).insert({
                            user_id: user.id, quote: t.text, is_active: false, locked: true, color: "primary",
                          });
                          toast.success("Added to My Quotes catalogue! 📜✨");
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors"
                        title="Add to My Quotes"
                      >
                        <Quote className="w-3 h-3" />
                        Add to Quotes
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
                        onClick={async () => {
                          if (!user) return;
                          await supabase.from("quote_catalogue" as any).insert({
                            user_id: user.id, quote: t.text, is_active: false, locked: true, color: "primary",
                          });
                          toast.success("Added to My Quotes catalogue! 📜✨");
                        }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors"
                        title="Add to My Quotes"
                      >
                        <Quote className="w-3 h-3" />
                        Add to Quotes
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

      {/* Goal Plan Section */}
      {user && (
        <GoalPlanSection
          userId={user.id}
          open={actionBreakdownOpen}
          onToggle={() => setActionBreakdownOpen(!actionBreakdownOpen)}
        />
      )}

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
    </div>
  );
};

export default MyGoals;
