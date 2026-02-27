import { useState, useEffect } from "react";
import AffirmationCard from "@/components/budget/AffirmationCard";
import { useAutoLockSingle } from "@/hooks/useAutoLock";
import { getCurrencySymbol } from "@/lib/currencyUtils";
import { format } from "date-fns";
import { Lock, Unlock, CalendarClock, CalendarIcon, Bell, BellRing, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { subscribeToPush, isPushSubscribed } from "@/lib/pushNotifications";
import { toast } from "sonner";
import DCATradeForm from "@/components/dca/DCATradeForm";
import type { Trade } from "@/pages/Index";
import type { CategoryTicker } from "@/hooks/useCategoryTickers";

type Frequency = "weekly" | "biweekly" | "monthly";

const frequencyLabels: Record<Frequency, string> = {
  weekly: "Weekly",
  biweekly: "Bi-Weekly",
  monthly: "Monthly",
};

interface DCACalculatorProps {
  addTrade?: (trade: Omit<Trade, "id">) => void;
  categoryTickers?: CategoryTicker[];
  getTickersForCategory?: (category: string) => CategoryTicker[];
  currentBalance?: number;
  addTicker?: (category: string, ticker: string) => Promise<void>;
  defaultCurrency?: string;
}

const DCACalculator = ({ addTrade, categoryTickers = [], getTickersForCategory = () => [], currentBalance = 0, addTicker, defaultCurrency = "USD" }: DCACalculatorProps) => {
  const { user } = useAuth();
  const currSym = getCurrencySymbol(defaultCurrency);
  const [initialInput, setInitialInput] = useState("");
  const [initialBalance, setInitialBalance] = useState(0);
  const [hasSet, setHasSet] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const step1AutoLock = useAutoLockSingle(isLocked, setIsLocked);

  const [contributionAmount, setContributionAmount] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [startDate, setStartDate] = useState<Date>();
  const [contributionLocked, setContributionLocked] = useState(false);
  const contribAutoLock = useAutoLockSingle(contributionLocked, setContributionLocked);
  const [contributionExpanded, setContributionExpanded] = useState(false);
  const [alertDaysBefore, setAlertDaysBefore] = useState<number>(3);
  const [alertOnDay, setAlertOnDay] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);
  const [assetsExpanded, setAssetsExpanded] = useState(false);
  const [step1Expanded, setStep1Expanded] = useState(false);

  // Load existing DCA settings
  useEffect(() => {
    if (!user) return;
    const loadSettings = async () => {
      const { data } = await supabase
        .from("dca_settings")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (data) {
        setSettingsId(data.id);
        setInitialBalance(Number(data.initial_balance));
        setInitialInput(String(data.initial_balance));
        setHasSet(Number(data.initial_balance) > 0);
        setIsLocked(Number(data.initial_balance) > 0);
        if (Number(data.initial_balance) > 0) setStep1Expanded(false);
        setContributionAmount(String(data.contribution_amount));
        setFrequency(data.frequency as Frequency);
        setStartDate(data.start_date ? new Date(data.start_date + "T00:00:00") : undefined);
        setAlertDaysBefore(data.alert_days_before);
        setAlertOnDay(data.alert_on_day);
        setContributionLocked(data.is_locked);
        // Auto-collapse if already locked
        if (data.is_locked) setContributionExpanded(false);
      }

      const subscribed = await isPushSubscribed();
      setPushEnabled(subscribed);
    };
    loadSettings();
  }, [user]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const saveSettings = async (overrides: Record<string, any> = {}) => {
    if (!user) return;
    const payload = {
      user_id: user.id,
      initial_balance: initialBalance,
      contribution_amount: parseFloat(contributionAmount) || 0,
      frequency,
      start_date: startDate ? format(startDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"),
      alert_days_before: alertDaysBefore,
      alert_on_day: alertOnDay,
      is_locked: false,
      ...overrides,
    };

    if (settingsId) {
      await supabase.from("dca_settings").update(payload).eq("id", settingsId);
    } else {
      const { data } = await supabase.from("dca_settings").insert(payload).select().single();
      if (data) setSettingsId(data.id);
    }
  };

  const handleSetInitial = async () => {
    const val = parseFloat(initialInput);
    if (!isNaN(val) && val > 0) {
      setInitialBalance(val);
      setHasSet(true);
      setIsLocked(true);
      await saveSettings({ initial_balance: val });
    }
  };

  const handleLockContribution = async () => {
    const val = parseFloat(contributionAmount);
    if (!isNaN(val) && val > 0 && startDate && user) {
      setContributionLocked(true);
      setContributionExpanded(false); // Collapse after locking
      await saveSettings({ contribution_amount: val, is_locked: true });

      // Subscribe to push notifications
      const success = await subscribeToPush(user.id);
      if (success) {
        setPushEnabled(true);
        toast.success("Push notifications enabled! You'll receive DCA reminders.");
      } else {
        toast.error("Could not enable push notifications. Please allow notifications in your browser settings.");
      }
    }
  };

  const handleEnablePush = async () => {
    if (!user) return;
    const success = await subscribeToPush(user.id);
    if (success) {
      setPushEnabled(true);
      toast.success("Push notifications enabled!");
    } else {
      toast.error("Could not enable notifications. Check your browser settings.");
    }
  };

  return (
    <div className="space-y-6">
      <AffirmationCard page="dca" />
      <div>
        <h2 className="text-2xl font-bold text-foreground">Dollar Cost Average</h2>
        <p className="text-muted-foreground text-sm mt-1">Plan and track your DCA strategy</p>
      </div>

      {/* Step 1: Set Initial Account Balance - Collapsible */}
      <div className={`bg-card border-2 rounded-lg overflow-hidden ${isLocked ? "border-profit/30" : "border-primary/30 glow-primary"}`}>
        <button
          onClick={() => setStep1Expanded(!step1Expanded)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
            <h3 className="font-semibold text-foreground">Set Initial Account Balance</h3>
          </div>
          <div className="flex items-center gap-2">
            {isLocked && (
              <span className="flex items-center gap-1 text-xs text-profit bg-profit/10 border border-profit/20 px-2 py-0.5 rounded-full">
                <Lock className="w-3 h-3" />
                Locked
              </span>
            )}
            {step1Expanded
              ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
              : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          </div>
        </button>

        {/* Collapsed summary */}
        {isLocked && !step1Expanded && (
          <div className="px-6 pb-4">
            <p className="text-xs font-mono text-profit">
              🔒 Initial balance set to {currSym}{initialBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
          </div>
        )}

        {step1Expanded && (
          <div className="px-6 pb-6 space-y-4">
            {isLocked && (
              <div className="flex justify-end">
                <button
                  onClick={() => step1AutoLock.unlock()}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded border border-border hover:border-primary/50"
                >
                  <Unlock className="w-3 h-3" />
                  Unlock to Edit
                </button>
              </div>
            )}
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="text-sm text-muted-foreground block mb-1.5">Starting Account Balance ({currSym})</label>
                <input
                  type="number"
                  value={initialInput}
                  onChange={(e) => setInitialInput(e.target.value)}
                  placeholder="10000"
                  disabled={isLocked}
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
              {!isLocked ? (
                <button
                  onClick={() => { handleSetInitial(); setStep1Expanded(false); }}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" />
                  {hasSet ? "Update & Lock" : "Set & Lock"}
                </button>
              ) : (
                <div className="flex items-center gap-1.5 px-5 py-2.5 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium whitespace-nowrap">
                  <Lock className="w-3.5 h-3.5" />
                  Locked
                </div>
              )}
            </div>
            {hasSet && (
              <p className={`text-xs mt-2 font-mono ${isLocked ? "text-profit" : "text-muted-foreground"}`}>
                {isLocked ? "🔒" : "🔓"} Initial balance set to {currSym}{initialBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Step 2: Set Up Recurring Contributions - Collapsible */}
      <div className={`bg-card border-2 rounded-lg overflow-hidden ${contributionLocked ? "border-profit/30" : "border-border"}`}>
        {/* Header - always visible, clickable to expand/collapse when locked */}
        <button
          onClick={() => setContributionExpanded(!contributionExpanded)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
            <h3 className="font-semibold text-foreground">Set Up Recurring Contributions</h3>
          </div>
          <div className="flex items-center gap-2">
            {contributionLocked && (
              <span className="flex items-center gap-1 text-xs text-profit bg-profit/10 border border-profit/20 px-2 py-0.5 rounded-full">
                <Lock className="w-3 h-3" />
                Active
              </span>
            )}
            {contributionExpanded
              ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
              : <ChevronRight className="w-4 h-4 text-muted-foreground" />
            }
          </div>
        </button>

        {/* Collapsed summary when locked */}
        {contributionLocked && !contributionExpanded && startDate && (
          <div className="px-6 pb-4 space-y-2">
            <div className="text-xs font-mono text-profit space-y-0.5">
              <p>🔒 Contributing {currSym}{parseFloat(contributionAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })} {frequencyLabels[frequency].toLowerCase()} starting {format(startDate, "PPP")}</p>
              <p>🔔 Alert {alertDaysBefore} day{alertDaysBefore > 1 ? "s" : ""} before{alertOnDay ? " + morning of due date" : ""}</p>
            </div>
            <p className="text-[10px] text-muted-foreground">
              ⚠️ All contributions require your manual confirmation before updating your balance.
            </p>
          </div>
        )}

        {/* Expanded form content */}
        {contributionExpanded && (
          <div className="px-6 pb-6 space-y-4">
            {contributionLocked && (
              <div className="flex justify-end">
                <button
                  onClick={() => contribAutoLock.unlock()}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded border border-border hover:border-primary/50"
                >
                  <Unlock className="w-3 h-3" />
                  Unlock to Edit
                </button>
              </div>
            )}

            {/* Frequency Selection */}
            <div>
              <label className="text-sm text-muted-foreground block mb-2">Frequency</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(["weekly", "biweekly", "monthly"] as Frequency[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => !contributionLocked && setFrequency(f)}
                    disabled={contributionLocked}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all border ${
                      frequency === f
                        ? "bg-primary/10 text-primary border-primary/30"
                        : "bg-muted text-muted-foreground border-border hover:border-primary/20 hover:text-foreground"
                    } disabled:opacity-60 disabled:cursor-not-allowed`}
                  >
                    <CalendarClock className="w-3.5 h-3.5" />
                    {frequencyLabels[f]}
                  </button>
                ))}
              </div>
            </div>

            {/* Start Date Picker */}
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Start Date</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    disabled={contributionLocked}
                    className={cn(
                      "w-full justify-start text-left font-normal bg-muted border-border",
                      !startDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "PPP") : <span>Pick a start date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={setStartDate}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Alerts */}
            <div>
              <label className="text-sm text-muted-foreground block mb-2">
                <Bell className="w-3.5 h-3.5 inline mr-1.5" />
                Contribution Alerts
              </label>
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
                  <span className="text-sm text-foreground whitespace-nowrap">Remind me</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {[1, 2, 3, 5, 7].map((d) => (
                      <button
                        key={d}
                        onClick={() => !contributionLocked && setAlertDaysBefore(d)}
                        disabled={contributionLocked}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-all border ${
                          alertDaysBefore === d
                            ? "bg-primary/10 text-primary border-primary/30"
                            : "bg-muted text-muted-foreground border-border hover:border-primary/20"
                        } disabled:opacity-60 disabled:cursor-not-allowed`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                  <span className="text-sm text-foreground whitespace-nowrap">day(s) before</span>
                </div>

                <button
                  onClick={() => !contributionLocked && setAlertOnDay(!alertOnDay)}
                  disabled={contributionLocked}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all border w-full ${
                    alertOnDay
                      ? "bg-primary/10 text-primary border-primary/30"
                      : "bg-muted text-muted-foreground border-border hover:border-primary/20"
                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${alertOnDay ? "border-primary bg-primary" : "border-muted-foreground"}`}>
                    {alertOnDay && <span className="text-primary-foreground text-[10px]">✓</span>}
                  </div>
                  Alert on the morning contribution is due
                </button>
              </div>
            </div>

            {/* Contribution Amount */}
            <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
              <div className="flex-1">
                <label className="text-sm text-muted-foreground block mb-1.5">Contribution Amount ({currSym})</label>
                <input
                  type="number"
                  value={contributionAmount}
                  onChange={(e) => setContributionAmount(e.target.value)}
                  placeholder="500"
                  disabled={contributionLocked}
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
              {!contributionLocked ? (
                <button
                  onClick={handleLockContribution}
                  className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Set & Lock
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 px-5 py-2.5 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium whitespace-nowrap">
                  <Lock className="w-3.5 h-3.5" />
                  Locked
                </div>
              )}
            </div>

            {/* Confirmation notice */}
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-muted/50 border border-border">
              <span className="text-sm">⚠️</span>
              <p className="text-xs text-muted-foreground leading-relaxed">
                <span className="font-medium text-foreground">Manual confirmation required.</span>{" "}
                Recurring contributions will send you a reminder notification. You must manually confirm each contribution to ensure your capital balance stays accurate.
              </p>
            </div>

            {contributionLocked && startDate && (
              <div className="space-y-2">
                <div className="text-xs font-mono text-profit space-y-0.5">
                  <p>🔒 Contributing {currSym}{parseFloat(contributionAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })} {frequencyLabels[frequency].toLowerCase()} starting {format(startDate, "PPP")}</p>
                  <p>🔔 Alert {alertDaysBefore} day{alertDaysBefore > 1 ? "s" : ""} before{alertOnDay ? " + morning of due date" : ""}</p>
                </div>

                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border ${
                  pushEnabled
                    ? "bg-profit/5 border-profit/20 text-profit"
                    : "bg-muted border-border text-muted-foreground"
                }`}>
                  <BellRing className="w-3.5 h-3.5" />
                  {pushEnabled ? (
                    <span>Push notifications active</span>
                  ) : (
                    <>
                      <span>Push notifications not enabled</span>
                      <button
                        onClick={handleEnablePush}
                        className="ml-auto text-primary hover:underline font-medium"
                      >
                        Enable
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {/* Step 3: Assets Purchased */}
      <div className="bg-card border-2 rounded-lg overflow-hidden border-border">
        <button
          onClick={() => setAssetsExpanded(!assetsExpanded)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">3</span>
            <h3 className="font-semibold text-foreground">Select Asset Type You Would Like To Add To Your DCA Account Today</h3>
          </div>
          <div className="flex items-center gap-2">
            {selectedAsset && (
              <span className="text-xs text-muted-foreground">{selectedAsset}</span>
            )}
            {assetsExpanded
              ? <ChevronDown className="w-4 h-4 text-muted-foreground" />
              : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          </div>
        </button>

        {assetsExpanded && (
          <div className="px-6 pb-6 space-y-4">
            <p className="text-sm text-muted-foreground">Select an asset type to open the trade log</p>
            <div className="flex flex-wrap gap-2">
              {[
                { name: "Crypto", emoji: "🪙" },
                { name: "Shares", emoji: "📈" },
                { name: "ETFs", emoji: "📊" },
                { name: "Options", emoji: "🎯" },
                { name: "Forex", emoji: "💱" },
                { name: "Commodities", emoji: "🛢️" },
                { name: "Bonds", emoji: "🏦" },
                { name: "Other", emoji: "📦" },
              ].map(({ name: asset, emoji }) => (
                <button
                  key={asset}
                  onClick={() => setSelectedAsset(selectedAsset === asset ? null : asset)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                    selectedAsset === asset
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                  }`}
                >
                  {emoji} {asset}
                </button>
              ))}
            </div>

            {/* Inline Trade Form */}
            {selectedAsset && addTrade && (
              <DCATradeForm
                category={selectedAsset}
                addTrade={addTrade}
                categoryTickers={categoryTickers}
                getTickersForCategory={getTickersForCategory}
                currentBalance={currentBalance}
                onClose={() => setSelectedAsset(null)}
                addTicker={addTicker}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DCACalculator;
