import { useState, useMemo, useEffect } from "react";
import { format } from "date-fns";
import { X, CalendarIcon, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { Trade } from "@/pages/Index";
import type { CategoryTicker } from "@/hooks/useCategoryTickers";
import { toast } from "sonner";

type TimezoneOption = "America/New_York" | "UTC" | "America/Chicago";

const TIMEZONE_LABELS: Record<TimezoneOption, string> = {
  "America/New_York": "New York (ET)",
  "UTC": "UTC",
  "America/Chicago": "Chicago (CT / CME)",
};

const getNowTime = (tz: string = "America/New_York"): string => {
  const now = new Date();
  return now.toLocaleTimeString("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
};

const getNowDate = (tz: string = "America/New_York"): string => {
  const now = new Date();
  return now.toLocaleDateString("en-CA", { timeZone: tz });
};

interface OptionStrategy {
  id: string;
  name: string;
}

interface DCATradeFormProps {
  category: string;
  addTrade: (trade: Omit<Trade, "id">) => void;
  categoryTickers: CategoryTicker[];
  getTickersForCategory: (category: string) => CategoryTicker[];
  currentBalance?: number;
  onClose: () => void;
  addTicker?: (category: string, ticker: string) => Promise<void>;
}

const DCATradeForm = ({ category, addTrade, categoryTickers, getTickersForCategory, currentBalance = 0, onClose, addTicker }: DCATradeFormProps) => {
  const { user } = useAuth();
  const defaultTz = category === "Crypto" ? "UTC" : "America/New_York";

  const [form, setForm] = useState({ pair: "", direction: "Long" as "Long" | "Short", entry: "", exit: "", pnl: "", notes: "", category, stopLoss: "" });
  const [formDate, setFormDate] = useState(getNowDate(defaultTz));
  const [formTime, setFormTime] = useState(getNowTime(defaultTz));
  const [targetPercent, setTargetPercent] = useState("");
  const [targetProfitType, setTargetProfitType] = useState<"percent" | "dollar" | "rr">("percent");
  const [commission, setCommission] = useState("");
  const [commissionType, setCommissionType] = useState<"dollar" | "percent">("dollar");
  const [riskedCapital, setRiskedCapital] = useState("");
  const [riskedCapitalType, setRiskedCapitalType] = useState<"dollar" | "percent">("dollar");
  const [stopLossType, setStopLossType] = useState<"dollar" | "percent">("dollar");
  const [timezone, setTimezone] = useState<TimezoneOption>(defaultTz);

  // Options state
  const [isOption, setIsOption] = useState(false);
  const [optionStrategy, setOptionStrategy] = useState("");
  const [tradeType, setTradeType] = useState<"" | "CREDIT SPREAD" | "DEBIT SPREAD">("");
  const [optionDirection, setOptionDirection] = useState<"Long" | "Short">("Long");
  const [callPut, setCallPut] = useState<"CALL" | "PUT">("CALL");
  const [expiryDate, setExpiryDate] = useState<Date | undefined>(undefined);
  const [strike1, setStrike1] = useState("");
  const [strike2, setStrike2] = useState("");
  const [maxProfit, setMaxProfit] = useState("");
  const [maxLoss, setMaxLoss] = useState("");
  const [tradeStatus, setTradeStatus] = useState<"" | "Open" | "Closed">("");
  const [tradeOutcome, setTradeOutcome] = useState<"" | "Win" | "Loss" | "Rolled">("");
  const [emotionalState, setEmotionalState] = useState("");
  const [selfReflection, setSelfReflection] = useState("");
  const [strategies, setStrategies] = useState<OptionStrategy[]>([]);
  const [newStrategyInput, setNewStrategyInput] = useState("");
  const [showAddStrategy, setShowAddStrategy] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("option_strategies").select("*").eq("user_id", user.id).order("name").then(({ data }) => {
      if (data) setStrategies(data.map(s => ({ id: s.id, name: s.name })));
    });
  }, [user]);

  const addStrategy = async () => {
    if (!user || !newStrategyInput.trim()) return;
    const { data } = await supabase.from("option_strategies").insert({ user_id: user.id, name: newStrategyInput.trim() }).select().single();
    if (data) {
      setStrategies(prev => [...prev, { id: data.id, name: data.name }].sort((a, b) => a.name.localeCompare(b.name)));
      setOptionStrategy(data.name);
      setNewStrategyInput("");
      setShowAddStrategy(false);
    }
  };

  const deleteStrategy = async (id: string) => {
    await supabase.from("option_strategies").delete().eq("id", id);
    setStrategies(prev => prev.filter(s => s.id !== id));
  };

  // Auto-calculate stop loss price
  useEffect(() => {
    if (isOption) return;
    const entry = parseFloat(form.entry);
    const sl = parseFloat(form.stopLoss);
    if (isNaN(entry) || isNaN(sl) || !form.stopLoss) return;
    let stopLossPrice: number;
    if (stopLossType === "dollar") {
      stopLossPrice = form.direction === "Long" ? entry - sl : entry + sl;
    } else {
      stopLossPrice = form.direction === "Long" ? entry * (1 - sl / 100) : entry * (1 + sl / 100);
    }
    setForm((prev) => ({ ...prev, exit: stopLossPrice.toFixed(4) }));
  }, [form.entry, form.stopLoss, form.direction, stopLossType, isOption]);

  const entryNum = parseFloat(form.entry);
  const stopLossNum = parseFloat(form.stopLoss);
  const targetVal = parseFloat(targetPercent);

  const calculatedExitPrice = useMemo(() => {
    if (isNaN(entryNum) || !targetPercent || isNaN(targetVal)) return null;
    if (targetProfitType === "percent") {
      return form.direction === "Long" ? entryNum * (1 + targetVal / 100) : entryNum * (1 - targetVal / 100);
    }
    if (targetProfitType === "dollar") {
      return form.direction === "Long" ? entryNum + targetVal : entryNum - targetVal;
    }
    if (targetProfitType === "rr") {
      if (isNaN(stopLossNum) || !form.stopLoss) return null;
      const riskPerUnit = stopLossType === "dollar" ? stopLossNum : entryNum * (stopLossNum / 100);
      return form.direction === "Long" ? entryNum + riskPerUnit * targetVal : entryNum - riskPerUnit * targetVal;
    }
    return null;
  }, [entryNum, targetPercent, targetVal, targetProfitType, form.direction, form.stopLoss, stopLossNum, stopLossType]);

  const [newTickerInput, setNewTickerInput] = useState("");
  const [showAddTicker, setShowAddTicker] = useState(false);

  const handleAddNewTicker = async () => {
    if (!newTickerInput.trim() || !addTicker) return;
    await addTicker(category, newTickerInput.trim().toUpperCase());
    setForm({ ...form, pair: newTickerInput.trim().toUpperCase() });
    setNewTickerInput("");
    setShowAddTicker(false);
    toast.success(`${newTickerInput.trim().toUpperCase()} added to ${category} tickers`);
  };

  const tickersForCategory = getTickersForCategory(category);
  const getDaysInTrade = (dateStr: string) => {
    const tradeDate = new Date(dateStr + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((today.getTime() - tradeDate.getTime()) / (1000 * 60 * 60 * 24)));
  };

  const resetOptionsForm = () => {
    setIsOption(false);
    setOptionStrategy("");
    setTradeType("");
    setOptionDirection("Long");
    setCallPut("CALL");
    setExpiryDate(undefined);
    setStrike1("");
    setStrike2("");
    setMaxProfit("");
    setMaxLoss("");
    setTradeStatus("");
    setTradeOutcome("");
    setEmotionalState("");
    setSelfReflection("");
  };

  const handleAddTrade = () => {
    if (!form.pair) return;
    if (!isOption && !form.entry) return;
    if (isOption && !strike1) return;

    const finalStatus = tradeStatus === "Closed" && tradeOutcome ? `Closed - ${tradeOutcome}` : tradeStatus;

    addTrade({
      ...form,
      category,
      date: formDate,
      time: formTime,
      isOption,
      optionStrategy: isOption ? optionStrategy : undefined,
      tradeType: isOption ? tradeType : undefined,
      callPut: isOption ? callPut : undefined,
      direction: isOption ? optionDirection : form.direction,
      expiryDate: isOption && expiryDate ? format(expiryDate, "yyyy-MM-dd") : undefined,
      strike1: isOption ? strike1 : undefined,
      strike2: isOption ? strike2 : undefined,
      maxProfit: isOption ? maxProfit : undefined,
      maxLoss: isOption ? maxLoss : undefined,
      tradeStatus: finalStatus,
      entry: isOption ? strike1 : form.entry,
      exit: isOption ? "" : form.exit,
      pnl: isOption ? "0" : form.pnl,
      commission,
      commissionType,
      emotionalState,
      selfReflection,
    });

    if (isOption && finalStatus === "Closed - Rolled") {
      setFormDate(getNowDate());
      setFormTime(getNowTime());
      setStrike1(""); setStrike2(""); setMaxProfit(""); setMaxLoss("");
      setExpiryDate(undefined);
      setTradeStatus("Open"); setTradeOutcome("");
      setTargetPercent("");
      setForm({ ...form, pair: form.pair, notes: "Rolled from previous position", category });
      toast.info("📋 Rolled trade — log the new position with updated details", { duration: 5000 });
      return;
    }

    toast.success("Trade logged to DCA account!");
    setForm({ pair: "", direction: "Long", entry: "", exit: "", pnl: "", notes: "", category, stopLoss: "" });
    setTargetPercent(""); setCommission(""); setCommissionType("dollar");
    setRiskedCapital(""); setRiskedCapitalType("dollar");
    resetOptionsForm();
  };

  const inputClass = "w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";
  const selectClass = `${inputClass} [&>option]:bg-card [&>option]:text-foreground`;
  const labelClass = "text-sm text-muted-foreground block mb-1.5";

  return (
    <div className="bg-card border border-primary/20 rounded-lg p-6 animate-slide-up glow-primary">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-foreground">Log {category} Trade</h3>
        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground">Options Trade</label>
          <Switch checked={isOption} onCheckedChange={(v) => { setIsOption(v); if (!v) resetOptionsForm(); }} />
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {/* Date & Time */}
        <div>
          <label className={labelClass}>Date</label>
          <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className={`${inputClass} font-mono`} />
        </div>
        <div>
          <label className={labelClass}>Time ({TIMEZONE_LABELS[timezone]})</label>
          <input type="time" value={formTime} onChange={(e) => setFormTime(e.target.value)} className={`${inputClass} font-mono`} />
        </div>
        <div>
          <label className={labelClass}>Timezone</label>
          <select value={timezone} onChange={(e) => setTimezone(e.target.value as TimezoneOption)} className={selectClass}>
            {Object.entries(TIMEZONE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>{label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Symbol</label>
          <div className="space-y-2">
            {tickersForCategory.length > 0 ? (
              <>
                <select value={form.pair} onChange={(e) => {
                  if (e.target.value === "__manual__") {
                    setForm({ ...form, pair: "" });
                    setShowAddTicker(true);
                  } else {
                    setForm({ ...form, pair: e.target.value });
                    setShowAddTicker(false);
                  }
                }} className={`${selectClass} font-mono`}>
                  <option value="">Select ticker...</option>
                  {tickersForCategory.map((t) => (
                    <option key={t.id} value={t.ticker}>{t.ticker}</option>
                  ))}
                  <option value="__manual__">+ Add new ticker...</option>
                </select>
                {showAddTicker && (
                  <div className="flex gap-2">
                    <input
                      value={newTickerInput}
                      onChange={(e) => setNewTickerInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAddNewTicker()}
                      placeholder="e.g. BTC, AAPL..."
                      className={`flex-1 ${inputClass} font-mono placeholder:text-muted-foreground`}
                      autoFocus
                    />
                    {addTicker ? (
                      <button onClick={handleAddNewTicker} className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 transition-opacity whitespace-nowrap">
                        <Plus className="w-3.5 h-3.5 inline mr-1" />Save
                      </button>
                    ) : (
                      <button onClick={() => { setForm({ ...form, pair: newTickerInput.trim().toUpperCase() }); setNewTickerInput(""); setShowAddTicker(false); }} className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 transition-opacity">Use</button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2">
                <input value={form.pair} onChange={(e) => setForm({ ...form, pair: e.target.value })} placeholder="BTC, AAPL, EUR/USD..." className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                {addTicker && form.pair && !tickersForCategory.find(t => t.ticker === form.pair.toUpperCase()) && (
                  <button
                    onClick={() => addTicker(category, form.pair.toUpperCase()).then(() => toast.success(`${form.pair.toUpperCase()} saved to ${category} tickers`))}
                    className="text-xs text-primary hover:underline"
                  >
                    <Plus className="w-3 h-3 inline mr-0.5" />Save "{form.pair.toUpperCase()}" to {category} ticker list
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* === OPTIONS-SPECIFIC FIELDS === */}
        {isOption ? (
          <>
            {/* Strategy */}
            <div>
              <label className={labelClass}>Strategy</label>
              <div className="space-y-2">
                <select value={optionStrategy} onChange={(e) => {
                  if (e.target.value === "__add__") { setShowAddStrategy(true); return; }
                  setOptionStrategy(e.target.value);
                }} className={selectClass}>
                  <option value="">Select strategy...</option>
                  {strategies.map(s => (<option key={s.id} value={s.name}>{s.name}</option>))}
                  <option value="__add__">+ Add strategy...</option>
                </select>
                {showAddStrategy && (
                  <div className="flex gap-2">
                    <input value={newStrategyInput} onChange={(e) => setNewStrategyInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addStrategy()} placeholder="Strategy name" className={`flex-1 ${inputClass} placeholder:text-muted-foreground`} autoFocus />
                    <button onClick={addStrategy} className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90">Add</button>
                    <button onClick={() => setShowAddStrategy(false)} className="px-2 py-2 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
                  </div>
                )}
                {strategies.length > 0 && !showAddStrategy && (
                  <div className="flex flex-wrap gap-1">
                    {strategies.map(s => (
                      <span key={s.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-muted border border-border rounded text-xs text-muted-foreground">
                        {s.name}
                        <button onClick={() => deleteStrategy(s.id)} className="hover:text-loss"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Trade Type */}
            <div>
              <label className={labelClass}>Trade Type</label>
              <div className="flex gap-2">
                {(["CREDIT SPREAD", "DEBIT SPREAD"] as const).map(t => (
                  <button key={t} type="button" onClick={() => setTradeType(t)} className={cn("flex-1 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all", tradeType === t ? (t === "CREDIT SPREAD" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss") : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{t}</button>
                ))}
              </div>
            </div>

            {/* Direction + Call/Put */}
            <div>
              <label className={labelClass}>Direction</label>
              <div className="grid grid-cols-2 gap-2">
                {(["Long", "Short"] as const).map(d => (
                  <button key={d} type="button" onClick={() => setOptionDirection(d)} className={cn("px-3 py-2 rounded-lg text-xs font-medium border transition-all", optionDirection === d ? (d === "Long" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss") : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{d.toUpperCase()}</button>
                ))}
                {(["CALL", "PUT"] as const).map(cp => (
                  <button key={cp} type="button" onClick={() => setCallPut(cp)} className={cn("px-3 py-2 rounded-lg text-xs font-medium border transition-all", callPut === cp ? (cp === "CALL" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss") : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{cp}</button>
                ))}
              </div>
            </div>

            {/* Expiry */}
            <div>
              <label className={labelClass}>Date of Expiry</label>
              <Popover>
                <PopoverTrigger asChild>
                  <button className={cn(inputClass, "flex items-center justify-between", !expiryDate && "text-muted-foreground")}>
                    {expiryDate ? format(expiryDate, "PPP") : "Pick expiry date"}
                    <CalendarIcon className="w-4 h-4 opacity-50" />
                  </button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={expiryDate} onSelect={setExpiryDate} initialFocus className="p-3 pointer-events-auto" />
                </PopoverContent>
              </Popover>
            </div>

            {/* Days in Trade */}
            <div>
              <label className={labelClass}>Days in Trade</label>
              <div className={cn(inputClass, "flex items-center font-mono bg-muted/50 cursor-default")}>{getDaysInTrade(formDate)} days</div>
            </div>

            {/* Strikes */}
            <div>
              <label className={labelClass}>Strike 1 Price</label>
              <input value={strike1} onChange={(e) => setStrike1(e.target.value)} placeholder="100.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
            </div>
            <div>
              <label className={labelClass}>Strike 2 Price</label>
              <input value={strike2} onChange={(e) => setStrike2(e.target.value)} placeholder="105.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
            </div>

            {/* Target Profit */}
            <div>
              <label className={labelClass}>Target Profit (%)</label>
              <input type="number" value={targetPercent} onChange={(e) => setTargetPercent(e.target.value)} placeholder="25" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
            </div>

            {/* Max Profit / Loss */}
            <div>
              <label className={labelClass}>Max Profit ($)</label>
              <input value={maxProfit} onChange={(e) => setMaxProfit(e.target.value)} placeholder="500.00" className={`${inputClass} font-mono placeholder:text-muted-foreground text-profit`} />
            </div>
            <div>
              <label className={labelClass}>Max Loss ($)</label>
              <input value={maxLoss} onChange={(e) => setMaxLoss(e.target.value)} placeholder="-200.00" className={`${inputClass} font-mono placeholder:text-muted-foreground text-loss`} />
            </div>

            {/* Actual P/L */}
            <div>
              <label className={labelClass}>Actual Profit / Loss ($)</label>
              {(() => {
                const maxProfitNum = parseFloat(maxProfit);
                const targetPct = parseFloat(targetPercent);
                const isClosed = tradeStatus === "Closed";
                const isWin = tradeOutcome === "Win";
                const isLoss = tradeOutcome === "Loss";
                if (isClosed && isWin && !isNaN(maxProfitNum) && !isNaN(targetPct) && targetPct > 0) {
                  const actual = maxProfitNum * (targetPct / 100);
                  return <div className={cn(inputClass, "font-mono text-profit bg-muted/50 cursor-default")}>+{actual.toFixed(2)}</div>;
                } else if (isClosed && isLoss && !isNaN(parseFloat(maxLoss))) {
                  return <div className={cn(inputClass, "font-mono text-loss bg-muted/50 cursor-default")}>{parseFloat(maxLoss) > 0 ? `-${parseFloat(maxLoss).toFixed(2)}` : parseFloat(maxLoss).toFixed(2)}</div>;
                }
                return <div className={cn(inputClass, "font-mono text-muted-foreground bg-muted/50 cursor-default")}>—</div>;
              })()}
            </div>

            {/* Trade Status */}
            <div className="col-span-2 md:col-span-3">
              <label className={labelClass}>Trade Status</label>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex gap-2">
                  {(["Open", "Closed"] as const).map(status => (
                    <button key={status} type="button" onClick={() => { setTradeStatus(status); if (status === "Open") setTradeOutcome(""); }} className={cn("px-4 py-2 rounded-lg text-sm font-medium border transition-all", tradeStatus === status ? (status === "Open" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss") : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{status}</button>
                  ))}
                </div>
                {tradeStatus === "Closed" && (
                  <>
                    <span className="text-muted-foreground text-sm">→</span>
                    <div className="flex gap-2">
                      {(["Win", "Loss", "Rolled"] as const).map(outcome => {
                        const colorMap: Record<string, string> = { Win: "bg-profit/10 border-profit text-profit", Loss: "bg-loss/10 border-loss text-loss", Rolled: "bg-[hsl(var(--warning))]/10 border-[hsl(var(--warning))] text-warning" };
                        return <button key={outcome} type="button" onClick={() => setTradeOutcome(outcome)} className={cn("px-4 py-2 rounded-lg text-sm font-medium border transition-all", tradeOutcome === outcome ? colorMap[outcome] : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{outcome}</button>;
                      })}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Commission */}
            <div>
              <label className={labelClass}>Commission</label>
              <div className="flex gap-0.5">
                <input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                <div className="flex rounded-lg overflow-hidden border border-border">
                  <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>$</button>
                  <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="col-span-2 md:col-span-3">
              <label className={labelClass}>Trade Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Add trade notes, observations, reasoning..." rows={3} className={`${inputClass} placeholder:text-muted-foreground resize-none`} />
            </div>

            {/* Emotional State */}
            <div className="col-span-2 md:col-span-3">
              <label className={labelClass}>Emotional State When Executing</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { emoji: "😊", label: "Happy" }, { emoji: "😎", label: "Confident" }, { emoji: "😰", label: "Anxious" },
                  { emoji: "😤", label: "Frustrated" }, { emoji: "😢", label: "Sad" }, { emoji: "🥱", label: "Exhausted" },
                  { emoji: "😐", label: "Neutral" }, { emoji: "🤑", label: "Greedy" }, { emoji: "😨", label: "Fearful" }, { emoji: "🧘", label: "Calm" },
                ].map(({ emoji, label }) => (
                  <button key={label} type="button" onClick={() => setEmotionalState(emotionalState === label ? "" : label)} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all", emotionalState === label ? "bg-primary/10 border-primary text-primary ring-1 ring-primary/30" : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-foreground/30")}>
                    <span className="text-lg">{emoji}</span>{label}
                  </button>
                ))}
              </div>
              {["Anxious", "Frustrated", "Sad", "Exhausted", "Fearful", "Greedy"].includes(emotionalState) && (
                <div className="mt-3">
                  <label className={labelClass}>Self Reflection Notes</label>
                  <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} placeholder="What triggered this emotion? How might it affect your trading decisions?" rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none border-warning/40`} />
                </div>
              )}
              {["Happy", "Confident", "Calm"].includes(emotionalState) && (
                <div className="mt-3">
                  <label className={labelClass}>Self Reflection Notes</label>
                  <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} placeholder={emotionalState === "Happy" ? "What made you happy today?" : emotionalState === "Confident" ? "What's driving your confidence?" : "What helped you stay calm?"} rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none border-profit/40`} />
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Regular trade fields */}
            <div>
              <label className={labelClass}>Direction</label>
              <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as "Long" | "Short" })} className={selectClass}>
                <option value="Long">Long</option>
                <option value="Short">Short</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Risked Capital</label>
              <div className="flex gap-0.5">
                <input value={riskedCapital} onChange={(e) => setRiskedCapital(e.target.value)} placeholder={riskedCapitalType === "dollar" ? "100.00" : "2"} className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                <div className="flex rounded-lg overflow-hidden border border-border">
                  <button type="button" onClick={() => setRiskedCapitalType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${riskedCapitalType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>$</button>
                  <button type="button" onClick={() => setRiskedCapitalType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${riskedCapitalType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                </div>
              </div>
              {riskedCapitalType === "percent" && riskedCapital && !isNaN(parseFloat(riskedCapital)) && (
                <p className="text-xs text-profit font-mono mt-1">= ${(currentBalance * parseFloat(riskedCapital) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
              )}
            </div>

            {/* Entry, Stop Loss, Exit */}
            <div className="col-span-2 md:col-span-3 grid grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Entry Price</label>
                <input value={form.entry} onChange={(e) => setForm({ ...form, entry: e.target.value })} placeholder="1.0850" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
              </div>
              <div>
                <label className={labelClass}>Stop Loss</label>
                <div className="flex gap-0.5">
                  <input value={form.stopLoss} onChange={(e) => setForm({ ...form, stopLoss: e.target.value })} placeholder={stopLossType === "dollar" ? "1.0800" : "2"} className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                  <div className="flex rounded-lg overflow-hidden border border-border">
                    <button type="button" onClick={() => setStopLossType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${stopLossType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>$</button>
                    <button type="button" onClick={() => setStopLossType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${stopLossType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                  </div>
                </div>
              </div>
              <div>
                <label className={labelClass}>Stop Loss Price</label>
                <input value={form.exit} onChange={(e) => setForm({ ...form, exit: e.target.value })} placeholder="1.0920" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
              </div>
            </div>

            {/* Target Profit */}
            <div className="col-span-2 md:col-span-2">
              <label className={labelClass}>Target Profit</label>
              <div className="flex gap-0.5">
                <input type="number" value={targetPercent} onChange={(e) => setTargetPercent(e.target.value)} placeholder={targetProfitType === "percent" ? "25" : targetProfitType === "dollar" ? "0.0050" : "2"} disabled={!form.entry} className={`${inputClass} font-mono placeholder:text-muted-foreground disabled:opacity-40 flex-1`} />
                <div className="flex rounded-lg overflow-hidden border border-border">
                  <button type="button" onClick={() => setTargetProfitType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${targetProfitType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                  <button type="button" onClick={() => setTargetProfitType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${targetProfitType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>$</button>
                  <button type="button" onClick={() => setTargetProfitType("rr")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${targetProfitType === "rr" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>R:R</button>
                </div>
              </div>
            </div>
            <div>
              <label className={labelClass}>Exit Price</label>
              <div className={cn(inputClass, "font-mono flex items-center", calculatedExitPrice !== null && !isNaN(calculatedExitPrice) ? "text-profit" : "text-muted-foreground")}>
                {calculatedExitPrice !== null && !isNaN(calculatedExitPrice) ? calculatedExitPrice.toFixed(4) : "—"}
              </div>
            </div>

            {/* Trade Status */}
            <div className="col-span-2 md:col-span-3">
              <label className={labelClass}>Trade Status</label>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex gap-2">
                  {(["Open", "Closed"] as const).map(status => (
                    <button key={status} type="button" onClick={() => { setTradeStatus(status); if (status === "Open") setTradeOutcome(""); }} className={cn("px-4 py-2 rounded-lg text-sm font-medium border transition-all", tradeStatus === status ? (status === "Open" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss") : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{status}</button>
                  ))}
                </div>
                {tradeStatus === "Closed" && (
                  <>
                    <span className="text-muted-foreground text-sm">→</span>
                    <div className="flex gap-2">
                      {(["Win", "Loss"] as const).map(outcome => (
                        <button key={outcome} type="button" onClick={() => setTradeOutcome(outcome)} className={cn("px-4 py-2 rounded-lg text-sm font-medium border transition-all", tradeOutcome === outcome ? (outcome === "Win" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss") : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{outcome}</button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Commission */}
            <div>
              <label className={labelClass}>Commission</label>
              <div className="flex gap-0.5">
                <input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                <div className="flex rounded-lg overflow-hidden border border-border">
                  <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>$</button>
                  <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div className="col-span-2 md:col-span-3">
              <label className={labelClass}>Trade Notes</label>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Add trade notes, observations, reasoning..." rows={3} className={`${inputClass} placeholder:text-muted-foreground resize-none`} />
            </div>

            {/* Emotional State */}
            <div className="col-span-2 md:col-span-3">
              <label className={labelClass}>Emotional State When Executing</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { emoji: "😊", label: "Happy" }, { emoji: "😎", label: "Confident" }, { emoji: "😰", label: "Anxious" },
                  { emoji: "😤", label: "Frustrated" }, { emoji: "😢", label: "Sad" }, { emoji: "🥱", label: "Exhausted" },
                  { emoji: "😐", label: "Neutral" }, { emoji: "🤑", label: "Greedy" }, { emoji: "😨", label: "Fearful" }, { emoji: "🧘", label: "Calm" },
                ].map(({ emoji, label }) => (
                  <button key={label} type="button" onClick={() => setEmotionalState(emotionalState === label ? "" : label)} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all", emotionalState === label ? "bg-primary/10 border-primary text-primary ring-1 ring-primary/30" : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-foreground/30")}>
                    <span className="text-lg">{emoji}</span>{label}
                  </button>
                ))}
              </div>
              {["Anxious", "Frustrated", "Sad", "Exhausted", "Fearful", "Greedy"].includes(emotionalState) && (
                <div className="mt-3">
                  <label className={labelClass}>Self Reflection Notes</label>
                  <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} placeholder="What triggered this emotion?" rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none border-warning/40`} />
                </div>
              )}
              {["Happy", "Confident", "Calm"].includes(emotionalState) && (
                <div className="mt-3">
                  <label className={labelClass}>Self Reflection Notes</label>
                  <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} placeholder={emotionalState === "Happy" ? "What made you happy today?" : emotionalState === "Confident" ? "What's driving your confidence?" : "What helped you stay calm?"} rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none border-profit/40`} />
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="flex gap-3 mt-4">
        <button onClick={handleAddTrade} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">Save Trade</button>
        <button onClick={onClose} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors">Cancel</button>
      </div>
    </div>
  );
};

export default DCATradeForm;
