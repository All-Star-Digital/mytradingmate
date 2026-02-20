import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { CalendarIcon, ImagePlus, X, Pencil, Trash2, Clock, Plus, Flame, CheckCircle2, ChevronDown, ChevronRight, Lock } from "lucide-react";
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

const DREAM_PROMPTS: { emoji: string; label: string; color: string; textColor: string; question: string; placeholder: string }[] = [
  { emoji: "🏖️", label: "Dream Holiday", color: "from-cyan-500/20 to-blue-500/20 border-cyan-500/30", textColor: "text-cyan-400", question: "🌴 Where will you go and why?", placeholder: "e.g. Maldives — crystal clear water, overwater bungalow, total peace..." },
  { emoji: "🏡", label: "Dream Home", color: "from-green-500/20 to-emerald-500/20 border-green-500/30", textColor: "text-green-400", question: "🏠 Describe your dream home. Where is it? What does it look like?", placeholder: "e.g. A modern farmhouse on acreage with mountain views, huge kitchen, wrap-around porch..." },
  { emoji: "🚗", label: "Dream Car", color: "from-orange-500/20 to-amber-500/20 border-orange-500/30", textColor: "text-orange-400", question: "🏎️ What car would you drive? How would it feel behind the wheel?", placeholder: "e.g. Porsche 911 GT3 — the sound of that engine, weekend drives on the coast..." },
  { emoji: "💼", label: "Quit My Job", color: "from-purple-500/20 to-violet-500/20 border-purple-500/30", textColor: "text-purple-400", question: "🎉 What would it feel like to hand in your resignation? What would that day look like?", placeholder: "e.g. Walking out with a smile, no alarm the next morning, finally free to build my own future..." },
  { emoji: "🧘", label: "No More Stress", color: "from-pink-500/20 to-rose-500/20 border-pink-500/30", textColor: "text-pink-400", question: "😌 What does a stress-free life look like for you? What would change?", placeholder: "e.g. Sleeping through the night, no Sunday scaries, choosing peace over pressure..." },
  { emoji: "👨‍👩‍👧‍👦", label: "Family Security", color: "from-yellow-500/20 to-amber-500/20 border-yellow-500/30", textColor: "text-yellow-400", question: "❤️ What does financial security mean for your family? How would their lives change?", placeholder: "e.g. Kids never worry about money, family holidays every year, parents fully taken care of..." },
  { emoji: "🌍", label: "Travel The World", color: "from-teal-500/20 to-cyan-500/20 border-teal-500/30", textColor: "text-teal-400", question: "✈️ Where would you go first? What experiences are on your bucket list?", placeholder: "e.g. Start in Japan during cherry blossom season, then Europe by train, then South America..." },
  { emoji: "📚", label: "Financial Education", color: "from-indigo-500/20 to-blue-500/20 border-indigo-500/30", textColor: "text-indigo-400", question: "🧠 What would you learn? How would better knowledge change your trading?", placeholder: "e.g. Master options strategies, attend trading bootcamps, learn from the best mentors..." },
  { emoji: "🎓", label: "Kids' Education", color: "from-sky-500/20 to-blue-500/20 border-sky-500/30", textColor: "text-sky-400", question: "👩‍🎓 What kind of education do you dream of for your kids?", placeholder: "e.g. Best private school, university fund fully covered, study abroad if they want..." },
  { emoji: "🏄", label: "Live By The Beach", color: "from-blue-500/20 to-sky-500/20 border-blue-500/30", textColor: "text-blue-400", question: "🌊 Where is your dream beach? What would your daily life look like there?", placeholder: "e.g. Byron Bay — morning surf, coffee by the ocean, trading with the waves in the background..." },
  { emoji: "🎸", label: "Follow My Passion", color: "from-red-500/20 to-rose-500/20 border-red-500/30", textColor: "text-red-400", question: "🔥 What passion would you finally pursue full-time?", placeholder: "e.g. Start a music studio, paint every day, build that app I've been dreaming of..." },
  { emoji: "🤲", label: "Give Back / Charity", color: "from-lime-500/20 to-green-500/20 border-lime-500/30", textColor: "text-lime-400", question: "💚 How would you give back? What cause is close to your heart?", placeholder: "e.g. Build a school in my hometown, fund scholarships, support animal rescue shelters..." },
];

const FREEDOM_PROMPTS = [
  { emoji: "☀️", label: "Wake up without an alarm", question: "🌅 Imagine no alarm, no rush. What does your perfect morning look like?", placeholder: "e.g. Slow coffee on the balcony, sunrise yoga, breakfast with the family..." },
  { emoji: "🛫", label: "Book a flight on a whim", question: "✈️ You see a cheap fare — you just book it. Where are you going and who with?", placeholder: "e.g. Surprise weekend in Bali with my partner, or a solo trip to Tokyo..." },
  { emoji: "🍽️", label: "Never check a menu price", question: "🥂 You sit down at a nice restaurant and just order what you want. How does that feel?", placeholder: "e.g. Pure freedom — ordering the wagyu, the wine, the dessert without a second thought..." },
  { emoji: "🎁", label: "Spoil the people I love", question: "💝 Who would you spoil first and how? What would their face look like?", placeholder: "e.g. Pay off mum's mortgage, surprise my best friend with concert tickets, treat my kids..." },
  { emoji: "🕐", label: "Own my time completely", question: "⏰ Your calendar is empty. You decide every hour. What does your ideal day look like?", placeholder: "e.g. Morning surf, lunch with friends, afternoon trading, evening with family..." },
  { emoji: "🏋️", label: "Focus on my health", question: "💪 With unlimited time and resources, how would you transform your health?", placeholder: "e.g. Personal trainer, meal prep chef, daily meditation, run a marathon..." },
  { emoji: "🌱", label: "Invest in my growth", question: "🧠 What would you learn or master if money and time weren't barriers?", placeholder: "e.g. Learn a new language, get a pilot's license, study psychology, write a book..." },
  { emoji: "🐕", label: "Rescue animals", question: "🐾 How would you help animals? What would your rescue dream look like?", placeholder: "e.g. Buy land for a sanctuary, foster dogs, fund local shelters, adopt a dozen cats..." },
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
  const [thoughts, setThoughts] = useState<{ text: string; addedAt: string; locked: boolean }[]>([]);
  const [newThought, setNewThought] = useState("");
  const [editingThoughtIdx, setEditingThoughtIdx] = useState<number | null>(null);
  const [editingThoughtText, setEditingThoughtText] = useState("");
  const [confirmDeleteThoughtIdx, setConfirmDeleteThoughtIdx] = useState<number | null>(null);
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
  const [selectedDreams, setSelectedDreams] = useState<Record<string, string>>({}); // label -> ISO timestamp
  const [dreamAnswers, setDreamAnswers] = useState<Record<string, string>>({});
  const [dreamImages, setDreamImages] = useState<Record<string, string>>({});
  const [uploadingFor, setUploadingFor] = useState<string | null>(null);
  const [selectedFreedoms, setSelectedFreedoms] = useState<Record<string, string>>({}); // label -> ISO timestamp
  const [lockedDreams, setLockedDreams] = useState<Record<string, boolean>>({});
  const [lockedFreedoms, setLockedFreedoms] = useState<Record<string, boolean>>({});
  const [freedomAnswers, setFreedomAnswers] = useState<Record<string, string>>({});
  const [customDreams, setCustomDreams] = useState<{ label: string; answer: string; image?: string; addedAt: string }[]>([]);
  const [customDreamInput, setCustomDreamInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const customFileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingCustomIdx, setUploadingCustomIdx] = useState<number | null>(null);

  // Section collapse states
  const [magicNumberOpen, setMagicNumberOpen] = useState(false);
  const [actionBreakdownOpen, setActionBreakdownOpen] = useState(false);
  const [thoughtsOpen, setThoughtsOpen] = useState(false);
  const [dreamsOpen, setDreamsOpen] = useState(false);
  const [freedomOpen, setFreedomOpen] = useState(false);

  const currencySymbol = CURRENCIES.find(c => c.code === currency)?.symbol || "$";

  // Sort currencies with default on top
  const sortedCurrencies = [
    CURRENCIES.find(c => c.code === defaultCurrency)!,
    ...CURRENCIES.filter(c => c.code !== defaultCurrency),
  ].filter(Boolean);

  const handleImageUpload = async (file: File, dreamLabel: string) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    setUploadingFor(dreamLabel);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}-${dreamLabel.replace(/[^a-zA-Z0-9]/g, "_")}.${ext}`;
    const { error } = await supabase.storage.from("goal-images").upload(path, file);
    if (error) {
      toast.error("Upload failed");
      setUploadingFor(null);
      return;
    }
    const { data: signedData } = await supabase.storage.from("goal-images").createSignedUrl(path, 3600);
    setDreamImages(prev => ({ ...prev, [dreamLabel]: signedData?.signedUrl || path }));
    setUploadingFor(null);
    toast.success("Photo uploaded! 📸");
  };

  const handleCustomImageUpload = async (file: File, idx: number) => {
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    setUploadingCustomIdx(idx);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}-custom-${idx}.${ext}`;
    const { error } = await supabase.storage.from("goal-images").upload(path, file);
    if (error) {
      toast.error("Upload failed");
      setUploadingCustomIdx(null);
      return;
    }
    const { data: signedData } = await supabase.storage.from("goal-images").createSignedUrl(path, 3600);
    setCustomDreams(prev => prev.map((d, i) => i === idx ? { ...d, image: signedData?.signedUrl || path } : d));
    setUploadingCustomIdx(null);
    toast.success("Photo uploaded! 📸");
  };


  const toggleDream = (label: string) => {
    setSelectedDreams(prev => {
      if (prev[label]) {
        const next = { ...prev };
        delete next[label];
        return next;
      }
      return { ...prev, [label]: new Date().toISOString() };
    });
  };

  const removeDream = (label: string) => {
    setSelectedDreams(prev => { const n = { ...prev }; delete n[label]; return n; });
    setDreamAnswers(prev => { const n = { ...prev }; delete n[label]; return n; });
    setDreamImages(prev => { const n = { ...prev }; delete n[label]; return n; });
  };

  const toggleFreedom = (label: string) => {
    setSelectedFreedoms(prev => {
      if (prev[label]) {
        const next = { ...prev };
        delete next[label];
        return next;
      }
      return { ...prev, [label]: new Date().toISOString() };
    });
  };

  const removeFreedom = (label: string) => {
    setSelectedFreedoms(prev => { const n = { ...prev }; delete n[label]; return n; });
    setFreedomAnswers(prev => { const n = { ...prev }; delete n[label]; return n; });
  };

  const updateDreamAnswer = (label: string, answer: string) => {
    setDreamAnswers(prev => ({ ...prev, [label]: answer }));
  };

  const updateFreedomAnswer = (label: string, answer: string) => {
    setFreedomAnswers(prev => ({ ...prev, [label]: answer }));
  };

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
                    <Button size="sm" onClick={() => {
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
                    <Button size="sm" variant="destructive" onClick={() => {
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
                        onClick={() => {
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
                        onClick={() => {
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
              onChange={e => setNewThought(e.target.value)}
              className="bg-muted border-border min-h-[100px] text-sm"
            />
            <Button
              size="sm"
              disabled={!newThought.trim()}
              onClick={() => {
                setThoughts(prev => [...prev, { text: newThought.trim(), addedAt: new Date().toISOString(), locked: true }]);
                setNewThought("");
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
      {thoughts.length > 0 && (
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
                  <button onClick={() => removeItem("weekly", item.id)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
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
                  <button onClick={() => removeItem("daily", item.id)} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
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
      )}

      {/* Dream Bubbles */}
      <Card className="border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-teal-500/10">
        <CardHeader className="cursor-pointer select-none" onClick={() => setDreamsOpen(!dreamsOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-xl">
              ✨ What Are You Dreaming Of?
            </CardTitle>
            {dreamsOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
          </div>
          <p className="text-sm text-muted-foreground">
            Tap the dreams that fire you up! Select as many as you want 🔥
          </p>
        </CardHeader>
        {dreamsOpen && (
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            {DREAM_PROMPTS.map(dream => {
              const isSelected = !!selectedDreams[dream.label];
              return (
                <button
                  key={dream.label}
                  onClick={() => toggleDream(dream.label)}
                  className={`px-4 py-2.5 rounded-2xl text-sm font-medium border transition-all duration-200 ${
                    isSelected
                      ? `bg-gradient-to-r ${dream.color} ${dream.textColor} border-current scale-105 shadow-lg`
                      : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:border-muted-foreground/50 hover:scale-102"
                  }`}
                >
                  <span className="text-lg mr-1.5">{dream.emoji}</span>
                  {dream.label}
                </button>
              );
            })}
          </div>

          {/* Follow-up questions for selected dreams */}
          {Object.keys(selectedDreams).length > 0 && (
            <div className="space-y-3 pt-2">
              {Object.entries(selectedDreams).map(([dreamLabel, timestamp]) => {
                const dream = DREAM_PROMPTS.find(d => d.label === dreamLabel);
                if (!dream) return null;
                const imageUrl = dreamImages[dreamLabel];
                return (
                  <div
                    key={dreamLabel}
                    className={`rounded-xl border p-4 space-y-3 bg-gradient-to-r ${dream.color}`}
                  >
                    <div className="flex items-center justify-between">
                      <p className={`text-sm font-semibold ${dream.textColor}`}>
                        {dream.question}
                      </p>
                      <div className="flex gap-1">
                        {lockedDreams[dreamLabel] && (
                          <button
                            onClick={() => {
                              setLockedDreams(prev => ({ ...prev, [dreamLabel]: false }));
                              toast("Dream unlocked for editing 🔓");
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors"
                            title="Unlock to Edit"
                          >
                            <Lock className="w-3 h-3" />
                            Unlock
                          </button>
                        )}
                        <button
                          onClick={() => removeDream(dreamLabel)}
                          className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                          title="Remove dream"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>Added {format(new Date(timestamp), "dd MMM yyyy 'at' h:mm a")}</span>
                    </div>
                    {lockedDreams[dreamLabel] ? (
                      <div className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 rounded-lg p-4 border border-primary/20">
                        <p className="text-base font-semibold text-foreground whitespace-pre-wrap leading-relaxed italic">
                          "{dreamAnswers[dreamLabel]}"
                        </p>
                      </div>
                    ) : (
                      <>
                        <Textarea
                          placeholder={dream.placeholder}
                          value={dreamAnswers[dreamLabel] || ""}
                          onChange={e => updateDreamAnswer(dreamLabel, e.target.value)}
                          className="bg-background/50 border-border min-h-[80px] text-sm"
                        />
                        {(dreamAnswers[dreamLabel] || "").trim() && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setLockedDreams(prev => ({ ...prev, [dreamLabel]: true }));
                              toast.success("Dream saved & locked! ✨🔒");
                            }}
                            className="w-full"
                          >
                            <Lock className="w-4 h-4 mr-2" />
                            Save & Lock 🔒
                          </Button>
                        )}
                      </>
                    )}
                    {/* Photo upload */}
                    {imageUrl ? (
                      <div className="relative group">
                        <img src={imageUrl} alt={dreamLabel} className="w-full max-h-48 object-cover rounded-lg border border-border" />
                        <button
                          onClick={() => setDreamImages(prev => { const n = { ...prev }; delete n[dreamLabel]; return n; })}
                          className="absolute top-2 right-2 p-1 rounded-full bg-background/80 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          if (fileInputRef.current) {
                            fileInputRef.current.setAttribute("data-dream", dreamLabel);
                            fileInputRef.current.click();
                          }
                        }}
                        disabled={uploadingFor === dreamLabel}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-dashed transition-all ${dream.textColor} border-current/30 hover:bg-background/30`}
                      >
                        <ImagePlus className="w-4 h-4" />
                        {uploadingFor === dreamLabel ? "Uploading..." : "📸 Add a photo of your dream"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Hidden file input for preset dreams */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              const dreamLabel = fileInputRef.current?.getAttribute("data-dream");
              if (file && dreamLabel) handleImageUpload(file, dreamLabel);
              e.target.value = "";
            }}
          />

          {/* Custom dreams with follow-ups */}
          {customDreams.length > 0 && (
            <div className="space-y-3 pt-2">
              {customDreams.map((cd, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-primary">
                      ✨ {cd.label}
                    </p>
                    <button
                      onClick={() => setCustomDreams(prev => prev.filter((_, i) => i !== idx))}
                      className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                      title="Remove dream"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>Added {format(new Date(cd.addedAt), "dd MMM yyyy 'at' h:mm a")}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Tell us more — what does this dream look like and how would it feel? 💭</p>
                  <Textarea
                    placeholder="Describe your dream in detail... what does it look like, feel like, mean to you?"
                    value={cd.answer}
                    onChange={e => {
                      setCustomDreams(prev => prev.map((d, i) => i === idx ? { ...d, answer: e.target.value } : d));
                    }}
                    className="bg-background/50 border-border min-h-[80px] text-sm"
                  />
                  {/* Photo upload for custom dreams */}
                  {cd.image ? (
                    <div className="relative group">
                      <img src={cd.image} alt={cd.label} className="w-full max-h-48 object-cover rounded-lg border border-border" />
                      <button
                        onClick={() => setCustomDreams(prev => prev.map((d, i) => i === idx ? { ...d, image: undefined } : d))}
                        className="absolute top-2 right-2 p-1 rounded-full bg-background/80 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (customFileInputRef.current) {
                          customFileInputRef.current.setAttribute("data-idx", String(idx));
                          customFileInputRef.current.click();
                        }
                      }}
                      disabled={uploadingCustomIdx === idx}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border border-dashed border-primary/30 text-primary hover:bg-primary/10 transition-all"
                    >
                      <ImagePlus className="w-4 h-4" />
                      {uploadingCustomIdx === idx ? "Uploading..." : "📸 Add a photo of your dream"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Hidden file input for custom dreams */}
          <input
            ref={customFileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              const idx = customFileInputRef.current?.getAttribute("data-idx");
              if (file && idx != null) handleCustomImageUpload(file, parseInt(idx));
              e.target.value = "";
            }}
          />

          {/* Add custom dream input */}
          <div className="flex gap-2">
            <Input
              placeholder="✍️ Add your own dream..."
              value={customDreamInput}
              onChange={e => setCustomDreamInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === "Enter" && customDreamInput.trim()) {
                  setCustomDreams(prev => [...prev, { label: customDreamInput.trim(), answer: "", addedAt: new Date().toISOString() }]);
                  setCustomDreamInput("");
                }
              }}
              className="bg-muted border-border flex-1"
            />
            <button
              onClick={() => {
                if (customDreamInput.trim()) {
                  setCustomDreams(prev => [...prev, { label: customDreamInput.trim(), answer: "", addedAt: new Date().toISOString() }]);
                  setCustomDreamInput("");
                }
              }}
              className="px-3 py-2 rounded-lg bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors font-medium text-lg"
              title="Add dream"
            >
              +
            </button>
          </div>
          {customDreamInput && (
            <p className="text-xs text-muted-foreground">Press Enter or + to add</p>
          )}
        </CardContent>
        )}
      </Card>

      {/* Financial Freedom Prompts */}
      <Card className="border-amber-500/20 bg-gradient-to-br from-amber-500/5 to-yellow-500/10">
        <CardHeader className="cursor-pointer select-none" onClick={() => setFreedomOpen(!freedomOpen)}>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-xl">
              🦋 What Does Financial Freedom Look Like?
            </CardTitle>
            {freedomOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
          </div>
          <p className="text-sm text-muted-foreground">
            Pick the ones that make your heart sing 💛
          </p>
        </CardHeader>
        {freedomOpen && (
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {FREEDOM_PROMPTS.map(item => {
              const isSelected = !!selectedFreedoms[item.label];
              return (
                <button
                  key={item.label}
                  onClick={() => toggleFreedom(item.label)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm font-medium transition-all duration-200 ${
                    isSelected
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-400 shadow-md"
                      : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <span className="text-2xl">{item.emoji}</span>
                  <span>{item.label}</span>
                  {isSelected && <span className="ml-auto text-lg">✅</span>}
                </button>
              );
            })}
          </div>

          {/* Follow-up questions for selected freedoms */}
          {Object.keys(selectedFreedoms).length > 0 && (
            <div className="space-y-3 pt-2">
              {Object.entries(selectedFreedoms).map(([freedomLabel, timestamp]) => {
                const freedom = FREEDOM_PROMPTS.find(f => f.label === freedomLabel);
                if (!freedom) return null;
                return (
                  <div
                    key={freedomLabel}
                    className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-amber-400">
                        {freedom.question}
                      </p>
                      <div className="flex gap-1">
                        {lockedFreedoms[freedomLabel] && (
                          <button
                            onClick={() => {
                              setLockedFreedoms(prev => ({ ...prev, [freedomLabel]: false }));
                              toast("Freedom unlocked for editing 🔓");
                            }}
                            className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-muted-foreground hover:text-foreground border border-border hover:bg-accent transition-colors"
                            title="Unlock to Edit"
                          >
                            <Lock className="w-3 h-3" />
                            Unlock
                          </button>
                        )}
                        <button
                          onClick={() => removeFreedom(freedomLabel)}
                          className="p-1 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                          title="Remove"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>Added {format(new Date(timestamp), "dd MMM yyyy 'at' h:mm a")}</span>
                    </div>
                    {lockedFreedoms[freedomLabel] ? (
                      <div className="bg-gradient-to-r from-primary/10 via-secondary/10 to-primary/10 rounded-lg p-4 border border-primary/20">
                        <p className="text-base font-semibold text-foreground whitespace-pre-wrap leading-relaxed italic">
                          "{freedomAnswers[freedomLabel]}"
                        </p>
                      </div>
                    ) : (
                      <>
                        <Textarea
                          placeholder={freedom.placeholder}
                          value={freedomAnswers[freedomLabel] || ""}
                          onChange={e => updateFreedomAnswer(freedomLabel, e.target.value)}
                          className="bg-background/50 border-border min-h-[80px] text-sm"
                        />
                        {(freedomAnswers[freedomLabel] || "").trim() && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setLockedFreedoms(prev => ({ ...prev, [freedomLabel]: true }));
                              toast.success("Freedom saved & locked! 🦋🔒");
                            }}
                            className="w-full"
                          >
                            <Lock className="w-4 h-4 mr-2" />
                            Save & Lock 🔒
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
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
    </div>
  );
};

export default MyGoals;
