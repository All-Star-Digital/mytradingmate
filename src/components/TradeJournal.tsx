import { Plus, X, Clock, Settings, Trash2, CalendarIcon, ArrowRightLeft, Pencil, ChevronDown } from "lucide-react";
import AffirmationCard from "@/components/budget/AffirmationCard";
import TakeProfitSection, { createDefaultLevels, calculateExitPrice, formatTpNotesString, type TakeProfitLevel } from "@/components/trade-journal/TakeProfitSection";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import LiveCryptoBanner from "@/components/LiveCryptoBanner";
import LiveStockBanner from "@/components/LiveStockBanner";
import LiveForexBanner from "@/components/LiveForexBanner";
import TradeEditDialog from "@/components/TradeEditDialog";
import { MiniCurrencyConverter } from "@/components/CurrencyConverter";
import React, { useState, useMemo, useEffect } from "react";
import { format, differenceInDays, addDays } from "date-fns";
import type { Trade } from "@/pages/Index";
import type { CategoryTicker } from "@/hooks/useCategoryTickers";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type TimezoneOption = "America/New_York" | "UTC" | "America/Chicago";

const TIMEZONE_LABELS: Record<TimezoneOption, string> = {
  "America/New_York": "New York (ET)",
  "UTC": "UTC",
  "America/Chicago": "Chicago (CT / CME)",
};

const DEFAULT_CATEGORIES = ["All", "Forex", "Crypto", "ETFs", "Stocks", "Options", "Futures"];

const CATEGORY_EMOJIS: Record<string, string> = {
  All: "📋",
  Forex: "💱",
  Crypto: "🪙",
  ETFs: "📊",
  Stocks: "📈",
  Options: "🎯",
  Futures: "⏳",
  Commodities: "🛢️",
  Bonds: "🏦",
  Other: "📦",
};

const formatTimeForTz = (isoDate: string, time: string, tz: TimezoneOption): string => {
  if (!isoDate || !time) return "";
  try {
    const dt = new Date(`${isoDate}T${time}:00`);
    return dt.toLocaleTimeString("en-US", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return time;
  }
};

const getNowTime = (tz: string = "America/New_York"): string => {
  const now = new Date();
  return now.toLocaleTimeString("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const getNowDate = (tz: string = "America/New_York"): string => {
  const now = new Date();
  return now.toLocaleDateString("en-CA", { timeZone: tz });
};

interface TradeJournalProps {
  trades: Trade[];
  addTrade: (trade: Omit<Trade, "id"> & { accountId?: string }) => Promise<string | null>;
  updateTrade: (tradeId: number, fields: Partial<Trade>) => void;
  deleteTrade: (tradeId: number) => void;
  categoryTickers: CategoryTicker[];
  addTicker: (category: string, ticker: string) => Promise<void>;
  removeTicker: (tickerId: string) => Promise<void>;
  getTickersForCategory: (category: string) => CategoryTicker[];
  currentBalance?: number;
  accounts?: { id: string; name: string; currency?: string; bubbleColor?: string }[];
  activeAccountId?: string | null;
  onSelectAccount?: (id: string) => void;
  defaultCurrency?: string;
}

interface OptionStrategy {
  id: string;
  name: string;
}

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", AUD: "A$", CAD: "C$", JPY: "¥", CHF: "Fr", NZD: "NZ$", SGD: "S$", HKD: "HK$", INR: "₹", BRL: "R$", ZAR: "R", KRW: "₩", MXN: "Mex$",
};

const TradeJournal = ({ trades, addTrade, updateTrade, deleteTrade, categoryTickers, addTicker, removeTicker, getTickersForCategory, currentBalance = 0, accounts = [], activeAccountId = null, onSelectAccount, defaultCurrency }: TradeJournalProps) => {
  const { user } = useAuth();
  const [showForm, setShowForm] = useState(false);
  const [editingTrade, setEditingTrade] = useState<Trade | null>(null);
  const tradeDeleteConfirm = useDeleteConfirm();
  const tickerDeleteConfirm = useDeleteConfirm();
  const [selectedAccountId, setSelectedAccountId] = useState<string>(activeAccountId || "");

  const selectedAccount = accounts.find((a) => a.id === selectedAccountId);
  const fallbackCurrency = defaultCurrency || "USD";
  const currencySymbol = selectedAccount?.currency ? (CURRENCY_SYMBOL_MAP[selectedAccount.currency] || selectedAccount.currency) : (CURRENCY_SYMBOL_MAP[fallbackCurrency] || fallbackCurrency);
  const [form, setForm] = useState({ pair: "", direction: "Long" as "Long" | "Short", entry: "", exit: "", pnl: "", notes: "", category: "Forex", stopLoss: "" });
  const [formDate, setFormDate] = useState(getNowDate());
  const [formTime, setFormTime] = useState(getNowTime());
  const [targetPercent, setTargetPercent] = useState("");
  const [targetProfitType, setTargetProfitType] = useState<"percent" | "dollar" | "rr">("percent");
  const [commission, setCommission] = useState("");
  const [commissionType, setCommissionType] = useState<"dollar" | "percent">("dollar");
  const [riskedCapital, setRiskedCapital] = useState("");
  const [riskedCapitalType, setRiskedCapitalType] = useState<"dollar" | "percent">("dollar");
  const [stopLossType, setStopLossType] = useState<"dollar" | "percent">("dollar");
  const [timezone, setTimezone] = useState<TimezoneOption>("America/New_York");
  const [activeCategory, setActiveCategory] = useState("All");
  const [tradesStatusFilter, setTradesStatusFilter] = useState<"all" | "Open" | "Closed">("all");
  const [optionsStatusFilter, setOptionsStatusFilter] = useState<"all" | "Open" | "Closed">("all");
  const [customCategory, setCustomCategory] = useState("");
  const [showTickerManager, setShowTickerManager] = useState(false);
  const [manageCategory, setManageCategory] = useState("Forex");
  const [newTickerInput, setNewTickerInput] = useState("");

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
  // Strategies (option_strategies)
  const [strategies, setStrategies] = useState<OptionStrategy[]>([]);
  const [newStrategyInput, setNewStrategyInput] = useState("");
  const [showAddStrategy, setShowAddStrategy] = useState(false);

  // My Strategies (strategies table) for regular trades
  const [myStrategies, setMyStrategies] = useState<{ id: string; name: string }[]>([]);
  const [selectedMyStrategyId, setSelectedMyStrategyId] = useState("");
  const [strategyChecklist, setStrategyChecklist] = useState<{ id: string; label: string; notes: string; step_number: number }[]>([]);
  const [checkedChecklistItems, setCheckedChecklistItems] = useState<Set<string>>(new Set());

  // Crypto swap/buy state
  const [cryptoMode, setCryptoMode] = useState<"normal" | "buy" | "swap">("normal");
  const isSwap = cryptoMode === "swap";
  const isBuyStable = cryptoMode === "buy";
  const [swapFromToken, setSwapFromToken] = useState("USDT");
  const [swapFromAmount, setSwapFromAmount] = useState("");
  const [swapToToken, setSwapToToken] = useState("BTC");
  const [swapToAmount, setSwapToAmount] = useState("");
  const [swapRate, setSwapRate] = useState("");
  const [buyStableToken, setBuyStableToken] = useState("USDT");
  const [buyStableAmount, setBuyStableAmount] = useState("");
  const [buyStableCost, setBuyStableCost] = useState("");

  // Staking state
  const [isStaking, setIsStaking] = useState(false);
  const [stakingDate, setStakingDate] = useState("");
  const [stakingType, setStakingType] = useState<"full" | "partial">("full");
  const [stakingAmount, setStakingAmount] = useState("");
  const [stakingApr, setStakingApr] = useState("");
  const [stakingReturns, setStakingReturns] = useState("");
  const [stakingReturnsType, setStakingReturnsType] = useState<"dollar" | "token">("dollar");

  // Take Profit state
  const [tpEnabled, setTpEnabled] = useState(false);
  const [tpCount, setTpCount] = useState(1);
  const [tpLevels, setTpLevels] = useState<TakeProfitLevel[]>(createDefaultLevels(4));

  // TP data for trade table display
  const [tradeTpData, setTradeTpData] = useState<Record<string, { tp_number: number; status: string; exit_price: string; target_value: string; target_type: string; capital_amount: string; capital_type: string }[]>>({});

  // Fetch TP levels for all trades
  useEffect(() => {
    if (!user || trades.length === 0) return;
    const tradeDbIds = trades.map(t => t.dbId).filter(Boolean) as string[];
    if (tradeDbIds.length === 0) return;
    supabase.from("trade_take_profits").select("trade_id, tp_number, status, exit_price, target_value, target_type, capital_amount, capital_type")
      .in("trade_id", tradeDbIds).order("tp_number").then(({ data }) => {
        if (!data) return;
        const grouped: typeof tradeTpData = {};
        data.forEach(row => {
          if (!grouped[row.trade_id]) grouped[row.trade_id] = [];
          grouped[row.trade_id].push(row);
        });
        setTradeTpData(grouped);
      });
  }, [user, trades]);

  useEffect(() => {
    if (activeAccountId) setSelectedAccountId(activeAccountId);
  }, [activeAccountId]);

  // Load strategies
  // Load My Strategies (strategies table)
  useEffect(() => {
    if (!user) return;
    supabase.from("strategies").select("id, name").eq("user_id", user.id).order("name").then(({ data }) => {
      if (data) setMyStrategies(data);
    });
  }, [user]);

  // Load checklist items when a strategy is selected
  useEffect(() => {
    if (!selectedMyStrategyId) {
      setStrategyChecklist([]);
      setCheckedChecklistItems(new Set());
      return;
    }
    supabase.from("strategy_checklist_items").select("id, label, notes, step_number").eq("strategy_id", selectedMyStrategyId).order("step_number").then(({ data }) => {
      if (data) setStrategyChecklist(data);
    });
    setCheckedChecklistItems(new Set());
  }, [selectedMyStrategyId]);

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

  // Expiry alerts
  useEffect(() => {
    const optionTrades = trades.filter(t => t.isOption && t.expiryDate && (t.tradeStatus === "Open" || t.tradeStatus === ""));
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    optionTrades.forEach(t => {
      if (!t.expiryDate) return;
      const expiry = new Date(t.expiryDate + "T00:00:00");
      const daysLeft = differenceInDays(expiry, today);
      if (daysLeft === 0) {
        toast.warning(`⚠️ ${t.pair} option expires TODAY!`, { duration: 10000 });
      } else if (daysLeft > 0 && daysLeft <= 3) {
        toast.warning(`⚠️ ${t.pair} option expires in ${daysLeft} day${daysLeft > 1 ? "s" : ""}!`, { duration: 8000 });
      }
    });
  }, [trades]);

  // Auto-calculate stop loss price from entry + stop loss input
  useEffect(() => {
    if (isOption) return;
    const entry = parseFloat(form.entry);
    const sl = parseFloat(form.stopLoss);
    if (isNaN(entry) || isNaN(sl) || !form.stopLoss) return;

    let stopLossPrice: number;
    if (stopLossType === "dollar") {
      // $ = dollar amount risked, subtract/add from entry
      stopLossPrice = form.direction === "Long"
        ? entry - sl
        : entry + sl;
    } else {
      // % = percentage below/above entry
      stopLossPrice = form.direction === "Long"
        ? entry * (1 - sl / 100)
        : entry * (1 + sl / 100);
    }
    setForm((prev) => ({ ...prev, exit: stopLossPrice.toFixed(4) }));
  }, [form.entry, form.stopLoss, form.direction, stopLossType, isOption]);

  const entryNum = parseFloat(form.entry);
  const stopLossNum = parseFloat(form.stopLoss);
  const targetVal = parseFloat(targetPercent);

  const calculatedExitPrice = useMemo(() => {
    if (isNaN(entryNum) || !targetPercent || isNaN(targetVal)) return null;

    if (targetProfitType === "percent") {
      return form.direction === "Long"
        ? entryNum * (1 + targetVal / 100)
        : entryNum * (1 - targetVal / 100);
    }

    if (targetProfitType === "dollar") {
      return form.direction === "Long"
        ? entryNum + targetVal
        : entryNum - targetVal;
    }

    if (targetProfitType === "rr") {
      // R:R needs the risk (distance to stop loss)
      let riskPerUnit: number;
      if (isNaN(stopLossNum) || !form.stopLoss) return null;

      if (stopLossType === "dollar") {
        riskPerUnit = stopLossNum; // $ is dollar amount risked
      } else {
        riskPerUnit = entryNum * (stopLossNum / 100); // % of entry
      }

      return form.direction === "Long"
        ? entryNum + riskPerUnit * targetVal
        : entryNum - riskPerUnit * targetVal;
    }

    return null;
  }, [entryNum, targetPercent, targetVal, targetProfitType, form.direction, form.stopLoss, stopLossNum, stopLossType, isOption]);

  const allCategories = useMemo(() => {
    const fromTrades = trades.map((t) => t.category).filter(Boolean);
    const merged = new Set([...DEFAULT_CATEGORIES.slice(1), ...fromTrades]);
    return ["All", ...Array.from(merged).sort()];
  }, [trades]);

  const filteredTrades = useMemo(() => {
    if (activeCategory === "All") return trades;
    return trades.filter((t) => t.category === activeCategory);
  }, [trades, activeCategory]);

  const currentFormCategory = customCategory.trim() || form.category;
  const tickersForFormCategory = getTickersForCategory(currentFormCategory);
  const tickersForManageCategory = getTickersForCategory(manageCategory);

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
    setIsStaking(false);
    setStakingDate("");
    setStakingType("full");
    setStakingAmount("");
    setStakingApr("");
    setStakingReturns("");
    setStakingReturnsType("dollar");
    setTpEnabled(false);
    setTpCount(1);
    setTpLevels(createDefaultLevels(4));
  };

  const handleSwapFromTrade = (trade: Trade) => {
    // Pre-fill swap form from an open stablecoin purchase
    setCryptoMode("swap");
    setShowForm(true);
    setForm({ ...form, category: "Crypto", pair: "", notes: `Swapping from purchase on ${trade.date}` });
    setSwapFromToken(trade.pair);
    setSwapFromAmount(trade.entry); // entry holds the amount purchased
    setSwapToToken("BTC");
    setSwapToAmount("");
    setSwapRate("");
  };

  const handleAddTrade = async () => {
    // Buy stablecoin validation
    if (isBuyStable) {
      if (!buyStableToken || !buyStableAmount) return;
      const category = customCategory.trim() || form.category;
      const buyNotes = `💰 Stablecoin Purchase: ${buyStableAmount} ${buyStableToken}${buyStableCost ? ` for ${currencySymbol}${buyStableCost}` : ""}${form.notes ? `\n${form.notes}` : ""}`;

      addTrade({
        ...form,
        pair: buyStableToken,
        category,
        date: formDate,
        time: formTime,
        direction: "Long",
        entry: buyStableAmount,
        exit: buyStableCost || "",
        pnl: "0",
        notes: buyNotes,
        isOption: false,
        tradeStatus: "Open",
        commission,
        commissionType,
        emotionalState,
        selfReflection,
        accountId: selectedAccountId || undefined,
      });

      setBuyStableAmount("");
      setBuyStableCost("");
      setForm({ ...form, pair: "", notes: "" });
      setCommission("");
      setEmotionalState("");
      setSelfReflection("");
      setShowForm(false);
      setCryptoMode("normal");
      toast.success(`💰 ${buyStableAmount} ${buyStableToken} purchased — swap it later from the trades table`);
      return;
    }

    // Swap trade validation
    if (isSwap) {
      if (!swapFromToken || !swapToToken || !swapFromAmount) return;
      const category = customCategory.trim() || form.category;
      const rate = swapRate || (swapToAmount && swapFromAmount ? (parseFloat(swapFromAmount) / parseFloat(swapToAmount)).toFixed(8) : "");
      const swapNotes = `🔄 Swap: ${swapFromAmount} ${swapFromToken} → ${swapToAmount || "?"} ${swapToToken}${rate ? ` @ ${rate} ${swapFromToken}/${swapToToken}` : ""}${form.notes ? `\n${form.notes}` : ""}`;

      addTrade({
        ...form,
        pair: `${swapFromToken}→${swapToToken}`,
        category,
        date: formDate,
        time: formTime,
        direction: "Long",
        entry: swapRate || (swapToAmount && swapFromAmount ? (parseFloat(swapFromAmount) / parseFloat(swapToAmount)).toFixed(8) : "0"),
        exit: "",
        pnl: "0",
        notes: swapNotes,
        isOption: false,
        tradeStatus: "Closed - Win",
        commission,
        commissionType,
        emotionalState,
        selfReflection,
        accountId: selectedAccountId || undefined,
      });

      // Reset swap fields
      setSwapFromAmount("");
      setSwapToAmount("");
      setSwapRate("");
      setForm({ ...form, pair: "", notes: "" });
      setCommission("");
      setEmotionalState("");
      setSelfReflection("");
      setShowForm(false);
      setCryptoMode("normal");
      return;
    }

    if (!form.pair) return;
    if (!isOption && !form.entry) return;
    if (isOption && !strike1) return;

    const category = customCategory.trim() || form.category;
    const finalStatus = tradeStatus === "Closed" && tradeOutcome ? `Closed - ${tradeOutcome}` : tradeStatus;

    // Build TP notes string if enabled
    const tpNotesStr = tpEnabled && !isOption
      ? formatTpNotesString(
          tpLevels.slice(0, tpCount),
          parseFloat(form.entry),
          form.direction as "Long" | "Short",
          parseFloat(form.stopLoss),
          stopLossType,
          currencySymbol
        )
      : "";

    const finalNotes = form.notes + tpNotesStr;

    const tradeDbId = await addTrade({
      ...form,
      notes: finalNotes,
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
      exit: isOption ? "" : (tpEnabled && tpLevels[0]?.targetValue ? (() => {
        const exit = calculateExitPrice(
          parseFloat(form.entry),
          parseFloat(tpLevels[0].targetValue),
          tpLevels[0].targetType,
          form.direction as "Long" | "Short",
          parseFloat(form.stopLoss),
          stopLossType
        );
        return exit?.toFixed(4) || form.exit;
      })() : form.exit),
      pnl: isOption ? "0" : form.pnl,
      commission,
      commissionType,
      emotionalState,
      selfReflection,
      isStaking: currentFormCategory === "Crypto" ? isStaking : false,
      stakingDate: isStaking ? stakingDate : undefined,
      stakingType: isStaking ? stakingType : undefined,
      stakingAmount: isStaking && stakingType === "partial" ? stakingAmount : undefined,
      stakingApr: isStaking ? stakingApr : undefined,
      stakingReturns: isStaking ? stakingReturns : undefined,
      stakingReturnsType: isStaking ? stakingReturnsType : undefined,
      accountId: selectedAccountId || undefined,
    });

    // Save TP levels to database
    if (tradeDbId && tpEnabled && !isOption && user) {
      const tpRows = tpLevels.slice(0, tpCount).filter(l => l.targetValue).map((l, i) => {
        const exit = calculateExitPrice(
          parseFloat(form.entry),
          parseFloat(l.targetValue),
          l.targetType,
          form.direction as "Long" | "Short",
          parseFloat(form.stopLoss),
          stopLossType
        );
        return {
          trade_id: tradeDbId,
          user_id: user.id,
          tp_number: i + 1,
          target_value: l.targetValue,
          target_type: l.targetType,
          capital_amount: l.capitalAmount,
          capital_type: l.capitalType,
          exit_price: exit?.toFixed(4) || '',
          status: l.status,
        };
      });
      if (tpRows.length > 0) {
        await supabase.from("trade_take_profits").insert(tpRows as any);
      }
    }

    if (selectedAccountId && selectedAccountId !== activeAccountId) {
      const targetAccount = accounts.find((a) => a.id === selectedAccountId);
      if (targetAccount) {
        toast.success(`Trade logged to "${targetAccount.name}"`);
      }
    }

    // If option trade was rolled, re-open form pre-filled for the new rolled position
    if (isOption && finalStatus === "Closed - Rolled") {
      // Keep same pair, category, strategy, trade type, direction, call/put
      // Reset strikes, dates, profit/loss, and status to Open
      setFormDate(getNowDate());
      setFormTime(getNowTime());
      setStrike1("");
      setStrike2("");
      setMaxProfit("");
      setMaxLoss("");
      setExpiryDate(undefined);
      setTradeStatus("Open");
      setTradeOutcome("");
      setTargetPercent("");
      // Keep form open with a note referencing the roll
      setForm({ ...form, pair: form.pair, notes: `Rolled from previous position`, category });
      toast.info(`📋 Rolled trade — log the new position with updated details`, { duration: 5000 });
      return; // Don't close the form
    }

    setForm({ pair: "", direction: "Long", entry: "", exit: "", pnl: "", notes: "", category: form.category, stopLoss: "" });
    setCustomCategory("");
    const tz = form.category === "Crypto" ? "UTC" : "America/New_York";
    setFormDate(getNowDate(tz));
    setFormTime(getNowTime(tz));
    setTargetPercent("");
    setCommission("");
    setCommissionType("dollar");
    setRiskedCapital("");
    setRiskedCapitalType("dollar");
    setSelectedMyStrategyId("");
    setStrategyChecklist([]);
    setCheckedChecklistItems(new Set());
    resetOptionsForm();
    setCryptoMode("normal");
    setShowForm(false);
  };

  const handleAddTicker = async () => {
    if (!newTickerInput.trim()) return;
    await addTicker(manageCategory, newTickerInput);
    setNewTickerInput("");
  };

  const getDaysInTrade = (dateStr: string) => {
    const tradeDate = new Date(dateStr + "T00:00:00");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, differenceInDays(today, tradeDate));
  };

  const inputClass = "w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";
  const selectClass = `${inputClass} [&>option]:bg-card [&>option]:text-foreground`;
  const labelClass = "text-sm text-muted-foreground block mb-1.5";

  return (
    <div className="space-y-6">
      <AffirmationCard page="trade-journal" />
      {/* Account bubbles */}
      {accounts.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          {accounts.map((acc) => (
            <button
              key={acc.id}
              onClick={() => { onSelectAccount?.(acc.id); setSelectedAccountId(acc.id); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                acc.id === activeAccountId
                  ? "border-primary/30 text-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
              }`}
              style={acc.id === activeAccountId && acc.bubbleColor
                ? { backgroundColor: `hsl(${acc.bubbleColor} / 0.15)`, borderColor: `hsl(${acc.bubbleColor} / 0.5)` }
                : acc.bubbleColor
                ? { borderColor: `hsl(${acc.bubbleColor} / 0.4)`, backgroundColor: `hsl(${acc.bubbleColor} / 0.08)` }
                : undefined
              }
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: acc.bubbleColor ? `hsl(${acc.bubbleColor})` : 'hsl(var(--primary))' }}
              />
              {acc.name} <span className="text-[10px] opacity-60">({acc.currency || "USD"})</span>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground">📓 Trade Journal</h2>
          <p className="text-muted-foreground text-sm mt-1">Log and review your trades</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowTickerManager(!showTickerManager)}
            className="flex items-center gap-2 px-3 py-2.5 bg-muted text-muted-foreground rounded-lg text-xs sm:text-sm font-medium hover:text-foreground transition-colors border border-border"
            title="Manage Tickers"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Tickers</span>
          </button>
          <div className="flex items-center gap-1.5 bg-muted border border-border rounded-lg px-2 sm:px-3 py-2">
            <Clock className="w-3.5 h-3.5 text-muted-foreground hidden sm:block" />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value as TimezoneOption)}
              className="bg-muted text-xs sm:text-sm text-foreground font-bold focus:outline-none cursor-pointer [&>option]:bg-card [&>option]:text-foreground [&>option]:font-bold"
            >
              {Object.entries(TIMEZONE_LABELS).map(([val, label]) => (
                <option key={val} value={val} className="bg-card text-foreground font-bold">{label}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => { setShowForm(!showForm); setFormDate(getNowDate()); setFormTime(getNowTime()); }}
            className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-xs sm:text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Trade
          </button>
        </div>
      </div>

      {/* Ticker Manager */}
      {showTickerManager && (
        <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Manage Tickers by Category</h3>
            <button onClick={() => setShowTickerManager(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-3 mb-4">
            <label className="text-sm text-muted-foreground">Category:</label>
            <select
              value={manageCategory}
              onChange={(e) => setManageCategory(e.target.value)}
              className={selectClass}
            >
              {allCategories.filter((c) => c !== "All").map((cat) => (
                <option key={cat} value={cat}>{CATEGORY_EMOJIS[cat] ? `${CATEGORY_EMOJIS[cat]} ` : ""}{cat}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 mb-3">
            <input
              value={newTickerInput}
              onChange={(e) => setNewTickerInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddTicker()}
              placeholder="Add ticker (e.g. BTC, AAPL)"
              className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              onClick={handleAddTicker}
              className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          {tickersForManageCategory.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {tickersForManageCategory.map((t) => (
                <span key={t.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-muted border border-border rounded-lg text-sm font-mono text-foreground">
                  {t.ticker}
                  <button onClick={() => tickerDeleteConfirm.requestDelete(t.id)} className="text-muted-foreground hover:text-loss transition-colors">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No tickers added for {manageCategory} yet.</p>
          )}
        </div>
      )}

      {/* Category Tabs */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          {allCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {CATEGORY_EMOJIS[cat] ? `${CATEGORY_EMOJIS[cat]} ` : ""}{cat}
              {cat !== "All" && (() => {
                const tradeCount = trades.filter((t) => t.category === cat).length;
                const tickerCount = getTickersForCategory(cat).length;
                return (
                  <span className="ml-1.5 opacity-70">
                    ({tradeCount} {tradeCount === 1 ? "trade" : "trades"}{tickerCount > 0 ? ` · ${tickerCount} ${tickerCount === 1 ? "ticker" : "tickers"}` : ""})
                  </span>
                );
              })()}
            </button>
          ))}
        </div>

        {activeCategory !== "All" && (() => {
          const activeTickers = getTickersForCategory(activeCategory);
          return activeTickers.length > 0 ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Tickers:</span>
              {activeTickers.map((t) => (
                <span key={t.id} className="inline-flex items-center px-2.5 py-1 bg-muted border border-border rounded-full text-xs font-mono text-foreground">
                  {t.ticker}
                </span>
              ))}
            </div>
          ) : null;
        })()}
      </div>

      {/* New Trade Form */}
      {showForm && (
        <div className="bg-card border border-primary/20 rounded-lg p-4 sm:p-6 animate-slide-up glow-primary">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-3">
            <h3 className="font-semibold text-foreground">✏️ Log Trade</h3>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              {(currentFormCategory === "Crypto") && (
                <div className="flex rounded-lg overflow-hidden border border-border w-full sm:w-auto">
                  {([
                    { value: "normal" as const, label: "Trade" },
                    { value: "buy" as const, label: "💰 Buy" },
                    { value: "swap" as const, label: "🔄 Swap" },
                  ]).map(mode => (
                    <button
                      key={mode.value}
                      type="button"
                      onClick={() => { setCryptoMode(mode.value); if (mode.value !== "normal") { setIsOption(false); resetOptionsForm(); } }}
                      className={cn(
                        "flex-1 sm:flex-none px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap",
                        cryptoMode === mode.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              )}
              {cryptoMode === "normal" && (
                <div className="flex items-center gap-2">
                  <label className="text-sm text-muted-foreground whitespace-nowrap">Options Trade</label>
                  <Switch checked={isOption} onCheckedChange={(v) => { setIsOption(v); if (!v) resetOptionsForm(); if (v) setCryptoMode("normal"); }} />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {/* Account */}
            {accounts.length > 1 && (
              <div>
                <label className={labelClass}>Account</label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className={selectClass}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                  ))}
                </select>
              </div>
            )}
            {/* Category */}
            <div>
              <label className={labelClass}>Category</label>
              <select
                value={customCategory ? "__custom__" : form.category}
                onChange={(e) => {
                  if (e.target.value === "__custom__") {
                    setCustomCategory("");
                  } else {
                    setCustomCategory("");
                    const newCat = e.target.value;
                    setForm({ ...form, category: newCat, pair: "" });
                    // Auto-switch timezone based on category
                    if (newCat === "Crypto") {
                      setTimezone("UTC");
                      setFormDate(getNowDate("UTC"));
                      setFormTime(getNowTime("UTC"));
                    } else {
                      setTimezone("America/New_York");
                      setFormDate(getNowDate("America/New_York"));
                      setFormTime(getNowTime("America/New_York"));
                    }
                  }
                }}
                className={selectClass}
              >
                {DEFAULT_CATEGORIES.slice(1).map((cat) => (
                  <option key={cat} value={cat}>{CATEGORY_EMOJIS[cat] ? `${CATEGORY_EMOJIS[cat]} ` : ""}{cat}</option>
                ))}
                {allCategories.filter((c) => c !== "All" && !DEFAULT_CATEGORIES.includes(c)).map((cat) => (
                  <option key={cat} value={cat}>{CATEGORY_EMOJIS[cat] ? `${CATEGORY_EMOJIS[cat]} ` : ""}{cat}</option>
                ))}
                <option value="__custom__">+ Custom...</option>
              </select>
              {(customCategory !== "" || form.category === "__custom__") && (
                <input
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Commodities"
                  className={`${inputClass} mt-2 placeholder:text-muted-foreground`}
                  autoFocus
                />
              )}
            </div>
            {/* Strategy (from My Strategies) */}
            <div>
              <label className={labelClass}>Strategy</label>
              <select
                value={selectedMyStrategyId}
                onChange={(e) => setSelectedMyStrategyId(e.target.value)}
                className={selectClass}
              >
                <option value="">No strategy</option>
                {myStrategies.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            {/* Strategy Checklist */}
            {selectedMyStrategyId && strategyChecklist.length > 0 && (
              <div className="col-span-1 sm:col-span-2 md:col-span-3">
                <div className="bg-accent/20 border border-border rounded-lg p-3 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground mb-2">📋 Strategy Checklist</p>
                  {strategyChecklist.map((item) => {
                    const isChecked = checkedChecklistItems.has(item.id);
                    return (
                      <div key={item.id} className="space-y-1">
                        <label className="flex items-start gap-2 cursor-pointer group">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) => {
                              setCheckedChecklistItems(prev => {
                                const next = new Set(prev);
                                if (checked) next.add(item.id);
                                else next.delete(item.id);
                                return next;
                              });
                            }}
                            className="mt-0.5"
                          />
                          <span className={cn("text-sm transition-colors", isChecked ? "text-muted-foreground line-through" : "text-foreground")}>
                            Step {item.step_number}: {item.label}
                          </span>
                        </label>
                        {item.notes && (
                          <p className="text-xs text-muted-foreground ml-6">{item.notes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {/* Date */}
            <div>
              <label className={labelClass}>Date</label>
              <input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
            {/* Time */}
            <div>
              <label className={labelClass}>Time ({TIMEZONE_LABELS[timezone]})</label>
              <input type="time" value={formTime} onChange={(e) => setFormTime(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
            {/* Pair/Symbol - hidden for swap trades */}
            {!isSwap && !isBuyStable && (
            <div>
              <label className={labelClass}>Symbol</label>
              {tickersForFormCategory.length > 0 ? (
                <div className="space-y-2">
                  <select value={form.pair} onChange={(e) => setForm({ ...form, pair: e.target.value })} className={`${selectClass} font-mono`}>
                    <option value="">Select ticker...</option>
                    {tickersForFormCategory.map((t) => (
                      <option key={t.id} value={t.ticker}>{t.ticker}</option>
                    ))}
                    <option value="__manual__">Type manually...</option>
                  </select>
                  {form.pair === "__manual__" && (
                    <input
                      value=""
                      onChange={(e) => setForm({ ...form, pair: e.target.value })}
                      placeholder="EUR/USD, BTC, SPY..."
                      className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                      autoFocus
                    />
                  )}
                </div>
              ) : (
                <input
                  value={form.pair}
                  onChange={(e) => setForm({ ...form, pair: e.target.value })}
                  placeholder="EUR/USD, BTC, SPY..."
                  className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                />
              )}
            </div>
            )}

            {/* === BUY STABLECOIN FIELDS === */}
            {isBuyStable ? (
              <React.Fragment key="buy-stable">
                <div>
                  <label className={labelClass}>Stablecoin</label>
                  <select value={buyStableToken} onChange={(e) => setBuyStableToken(e.target.value)} className={`${selectClass} font-mono`}>
                    <option value="USDT">USDT (Tether)</option>
                    <option value="USDC">USDC (Circle)</option>
                    <option value="BUSD">BUSD (Binance)</option>
                    <option value="DAI">DAI (MakerDAO)</option>
                    <option value="FDUSD">FDUSD (First Digital)</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Amount ({buyStableToken})</label>
                  <input type="number" value={buyStableAmount} onChange={(e) => setBuyStableAmount(e.target.value)} placeholder="1000.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                </div>
                <div>
                  <label className={labelClass}>Cost ({currencySymbol})</label>
                  <input type="number" value={buyStableCost} onChange={(e) => setBuyStableCost(e.target.value)} placeholder="1000.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                </div>
                <div>
                  <label className={labelClass}>Commission</label>
                  <div className="flex gap-0.5">
                    <input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                    <div className="flex rounded-lg overflow-hidden border border-border">
                      <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                      <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                    </div>
                  </div>
                </div>
                {buyStableAmount && (
                   <div className="col-span-1 sm:col-span-2 md:col-span-3">
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 text-center">
                      <span className="font-mono font-bold text-foreground text-lg">💰 {parseFloat(buyStableAmount).toLocaleString()} {buyStableToken}</span>
                      {buyStableCost && <p className="text-xs text-muted-foreground mt-1">Cost: {currencySymbol}{parseFloat(buyStableCost).toLocaleString()}</p>}
                      <p className="text-xs text-primary mt-1">Will be saved as Open — swap to another token later</p>
                    </div>
                  </div>
                )}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Notes</label>
                  <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Exchange, reason for purchase..." rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none`} />
                </div>
              </React.Fragment>
            ) :
            /* === SWAP-SPECIFIC FIELDS === */
            isSwap ? (
              <React.Fragment key="swap">
                {/* Source Token */}
                <div>
                  <label className={labelClass}>From Token (Stablecoin)</label>
                  <div className="space-y-2">
                    <select value={swapFromToken} onChange={(e) => setSwapFromToken(e.target.value)} className={`${selectClass} font-mono`}>
                      <option value="USDT">USDT (Tether)</option>
                      <option value="USDC">USDC (Circle)</option>
                      <option value="BUSD">BUSD (Binance)</option>
                      <option value="DAI">DAI (MakerDAO)</option>
                      <option value="FDUSD">FDUSD (First Digital)</option>
                      <option value="__custom__">Other...</option>
                    </select>
                    {swapFromToken === "__custom__" && (
                      <input
                        value=""
                        onChange={(e) => setSwapFromToken(e.target.value)}
                        placeholder="Token symbol..."
                        className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                        autoFocus
                      />
                    )}
                  </div>
                </div>

                {/* Source Amount */}
                <div>
                  <label className={labelClass}>Amount ({swapFromToken})</label>
                  <input
                    type="number"
                    value={swapFromAmount}
                    onChange={(e) => setSwapFromAmount(e.target.value)}
                    placeholder="1000.00"
                    className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                  />
                </div>

                {/* Swap Arrow */}
                <div className="flex items-end pb-2 justify-center">
                  <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 border border-primary/20 rounded-lg">
                    <ArrowRightLeft className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-primary">Swap</span>
                  </div>
                </div>

                {/* Destination Token */}
                <div>
                  <label className={labelClass}>To Token</label>
                  <div className="space-y-2">
                    {tickersForFormCategory.length > 0 ? (
                      <>
                        <select value={swapToToken} onChange={(e) => setSwapToToken(e.target.value)} className={`${selectClass} font-mono`}>
                          <option value="">Select token...</option>
                          {tickersForFormCategory.map((t) => (
                            <option key={t.id} value={t.ticker}>{t.ticker}</option>
                          ))}
                          <option value="BTC">BTC</option>
                          <option value="ETH">ETH</option>
                          <option value="SOL">SOL</option>
                          <option value="__manual__">Type manually...</option>
                        </select>
                        {swapToToken === "__manual__" && (
                          <input
                            value=""
                            onChange={(e) => setSwapToToken(e.target.value)}
                            placeholder="Token symbol..."
                            className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                            autoFocus
                          />
                        )}
                      </>
                    ) : (
                      <input
                        value={swapToToken}
                        onChange={(e) => setSwapToToken(e.target.value)}
                        placeholder="BTC, ETH, SOL..."
                        className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                      />
                    )}
                  </div>
                </div>

                {/* Destination Amount */}
                <div>
                  <label className={labelClass}>Amount ({swapToToken})</label>
                  <input
                    type="number"
                    value={swapToAmount}
                    onChange={(e) => setSwapToAmount(e.target.value)}
                    placeholder="0.01234"
                    className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                  />
                </div>

                {/* Swap Rate */}
                <div>
                  <label className={labelClass}>Rate ({swapFromToken}/{swapToToken})</label>
                  {swapFromAmount && swapToAmount && parseFloat(swapToAmount) > 0 ? (
                    <div className={cn(inputClass, "font-mono text-profit bg-muted/50 cursor-default")}>
                      {(parseFloat(swapFromAmount) / parseFloat(swapToAmount)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 })} {swapFromToken}/{swapToToken}
                    </div>
                  ) : (
                    <input
                      type="number"
                      value={swapRate}
                      onChange={(e) => setSwapRate(e.target.value)}
                      placeholder="Enter rate manually..."
                      className={`${inputClass} font-mono placeholder:text-muted-foreground`}
                    />
                  )}
                </div>

                {/* Commission */}
                <div>
                  <label className={labelClass}>Fee / Commission</label>
                  <div className="flex gap-0.5">
                    <input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                    <div className="flex rounded-lg overflow-hidden border border-border">
                      <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                      <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                    </div>
                  </div>
                </div>

                {/* Swap Summary */}
                {swapFromAmount && swapToAmount && (
                   <div className="col-span-1 sm:col-span-2 md:col-span-3">
                    <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                      <div className="flex items-center justify-center gap-3 text-sm">
                        <span className="font-mono font-bold text-foreground">{parseFloat(swapFromAmount).toLocaleString()} {swapFromToken}</span>
                        <ArrowRightLeft className="w-4 h-4 text-primary" />
                        <span className="font-mono font-bold text-foreground">{parseFloat(swapToAmount).toLocaleString(undefined, { maximumFractionDigits: 8 })} {swapToToken}</span>
                      </div>
                      <p className="text-xs text-muted-foreground text-center mt-1">
                        Rate: 1 {swapToToken} = {(parseFloat(swapFromAmount) / parseFloat(swapToAmount)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 8 })} {swapFromToken}
                      </p>
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Trade Notes</label>
                  <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Reason for swap, exchange used, slippage notes..." rows={3} className={`${inputClass} placeholder:text-muted-foreground resize-none`} />
                </div>
              </React.Fragment>
            ) : isOption ? (
              <React.Fragment key="options">
                {/* Strategy */}
                <div>
                  <label className={labelClass}>Strategy</label>
                  <div className="space-y-2">
                    <select value={optionStrategy} onChange={(e) => {
                      if (e.target.value === "__add__") { setShowAddStrategy(true); return; }
                      setOptionStrategy(e.target.value);
                    }} className={selectClass}>
                      <option value="">Select strategy...</option>
                      {strategies.map(s => (
                        <option key={s.id} value={s.name}>{s.name}</option>
                      ))}
                      <option value="__add__">+ Add strategy...</option>
                    </select>
                    {showAddStrategy && (
                      <div className="flex gap-2">
                        <input
                          value={newStrategyInput}
                          onChange={(e) => setNewStrategyInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addStrategy()}
                          placeholder="Strategy name"
                          className={`flex-1 ${inputClass} placeholder:text-muted-foreground`}
                          autoFocus
                        />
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
                    <button
                      type="button"
                      onClick={() => setTradeType("CREDIT SPREAD")}
                      className={cn(
                        "flex-1 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all",
                        tradeType === "CREDIT SPREAD"
                          ? "bg-profit/10 border-profit text-profit"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      CREDIT SPREAD
                    </button>
                    <button
                      type="button"
                      onClick={() => setTradeType("DEBIT SPREAD")}
                      className={cn(
                        "flex-1 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all",
                        tradeType === "DEBIT SPREAD"
                          ? "bg-loss/10 border-loss text-loss"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      DEBIT SPREAD
                    </button>
                  </div>
                </div>

                {/* Trade Direction */}
                <div>
                  <label className={labelClass}>Direction</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOptionDirection("Long")}
                      className={cn(
                        "px-3 py-2 rounded-lg text-xs font-medium border transition-all",
                        optionDirection === "Long"
                          ? "bg-profit/10 border-profit text-profit"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      LONG
                    </button>
                    <button
                      type="button"
                      onClick={() => setOptionDirection("Short")}
                      className={cn(
                        "px-3 py-2 rounded-lg text-xs font-medium border transition-all",
                        optionDirection === "Short"
                          ? "bg-loss/10 border-loss text-loss"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      SHORT
                    </button>
                    <button
                      type="button"
                      onClick={() => setCallPut("CALL")}
                      className={cn(
                        "px-3 py-2 rounded-lg text-xs font-medium border transition-all",
                        callPut === "CALL"
                          ? "bg-profit/10 border-profit text-profit"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      CALL
                    </button>
                    <button
                      type="button"
                      onClick={() => setCallPut("PUT")}
                      className={cn(
                        "px-3 py-2 rounded-lg text-xs font-medium border transition-all",
                        callPut === "PUT"
                          ? "bg-loss/10 border-loss text-loss"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      PUT
                    </button>
                  </div>
                </div>

                {/* Date of Expiry */}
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
                      <Calendar
                        mode="single"
                        selected={expiryDate}
                        onSelect={setExpiryDate}
                        initialFocus
                        className="p-3 pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                {/* Days in Trade */}
                <div>
                  <label className={labelClass}>Days in Trade</label>
                  <div className={cn(inputClass, "flex items-center font-mono bg-muted/50 cursor-default")}>
                    {getDaysInTrade(formDate)} days
                  </div>
                </div>

                {/* Strike 1 */}
                <div>
                  <label className={labelClass}>Strike 1 Price</label>
                  <input value={strike1} onChange={(e) => setStrike1(e.target.value)} placeholder="100.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                </div>

                {/* Strike 2 */}
                <div>
                  <label className={labelClass}>Strike 2 Price</label>
                  <input value={strike2} onChange={(e) => setStrike2(e.target.value)} placeholder="105.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                </div>

                {/* Target Profit */}
                <div>
                  <label className={labelClass}>Target Profit (%)</label>
                  <input type="number" value={targetPercent} onChange={(e) => setTargetPercent(e.target.value)} placeholder="25" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                </div>

                {/* Max Profit */}
                <div>
                  <label className={labelClass}>Max Profit ({currencySymbol})</label>
                  <input value={maxProfit} onChange={(e) => setMaxProfit(e.target.value)} placeholder="500.00" className={`${inputClass} font-mono placeholder:text-muted-foreground text-profit`} />
                </div>

                {/* Max Loss */}
                <div>
                  <label className={labelClass}>Max Loss ({currencySymbol})</label>
                  <input value={maxLoss} onChange={(e) => setMaxLoss(e.target.value)} placeholder="-200.00" className={`${inputClass} font-mono placeholder:text-muted-foreground text-loss`} />
                </div>

                {/* Actual Profit / Loss */}
                <div>
                  <label className={labelClass}>Actual Profit / Loss ({currencySymbol})</label>
                  {(() => {
                    const maxProfitNum = parseFloat(maxProfit);
                    const targetPct = parseFloat(targetPercent);
                    const isClosed = tradeStatus === "Closed";
                    const isWin = tradeOutcome === "Win";
                    const isLoss = tradeOutcome === "Loss";
                    
                    if (isClosed && isWin && !isNaN(maxProfitNum) && !isNaN(targetPct) && targetPct > 0) {
                      const actual = maxProfitNum * (targetPct / 100);
                      return (
                        <div className={cn(inputClass, "font-mono text-profit bg-muted/50 cursor-default")}>
                          +{actual.toFixed(2)}
                        </div>
                      );
                    } else if (isClosed && isLoss && !isNaN(parseFloat(maxLoss))) {
                      return (
                        <div className={cn(inputClass, "font-mono text-loss bg-muted/50 cursor-default")}>
                          {parseFloat(maxLoss) > 0 ? `-${parseFloat(maxLoss).toFixed(2)}` : parseFloat(maxLoss).toFixed(2)}
                        </div>
                      );
                    }
                    return (
                      <div className={cn(inputClass, "font-mono text-muted-foreground bg-muted/50 cursor-default")}>
                        —
                      </div>
                    );
                  })()}
                </div>

                {/* Trade Status */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Trade Status</label>
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex gap-2">
                      {(["Open", "Closed"] as const).map(status => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => { setTradeStatus(status); if (status === "Open") setTradeOutcome(""); }}
                          className={cn(
                            "px-4 py-2 rounded-lg text-sm font-medium border transition-all",
                            tradeStatus === status
                              ? status === "Open" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss"
                              : "bg-muted border-border text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                    {tradeStatus === "Closed" && (
                      <>
                        <span className="text-muted-foreground text-sm">→</span>
                        <div className="flex gap-2">
                          {(["Win", "Loss", "Rolled"] as const).map(outcome => {
                            const colorMap: Record<string, string> = {
                              Win: "bg-profit/10 border-profit text-profit",
                              Loss: "bg-loss/10 border-loss text-loss",
                              Rolled: "bg-[hsl(var(--warning))]/10 border-[hsl(var(--warning))] text-warning",
                            };
                            return (
                              <button
                                key={outcome}
                                type="button"
                                onClick={() => setTradeOutcome(outcome)}
                                className={cn(
                                  "px-4 py-2 rounded-lg text-sm font-medium border transition-all",
                                  tradeOutcome === outcome
                                    ? colorMap[outcome]
                                    : "bg-muted border-border text-muted-foreground hover:text-foreground"
                                )}
                              >
                                {outcome}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Commission for option trades */}
                <div>
                  <label className={labelClass}>Commission</label>
                  <div className="flex gap-0.5">
                    <input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                    <div className="flex rounded-lg overflow-hidden border border-border">
                      <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                      <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Trade Notes</label>
                  <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Add trade notes, observations, reasoning..." rows={3} className={`${inputClass} placeholder:text-muted-foreground resize-none`} />
                </div>

                {/* Emotional State */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Emotional State When Executing</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { emoji: "😊", label: "Happy" },
                      { emoji: "😎", label: "Confident" },
                      { emoji: "😰", label: "Anxious" },
                      { emoji: "😤", label: "Frustrated" },
                      { emoji: "😢", label: "Sad" },
                      { emoji: "🥱", label: "Exhausted" },
                      { emoji: "😐", label: "Neutral" },
                      { emoji: "🤑", label: "Greedy" },
                      { emoji: "😨", label: "Fearful" },
                      { emoji: "🧘", label: "Calm" },
                    ].map(({ emoji, label }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setEmotionalState(emotionalState === label ? "" : label)}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all",
                          emotionalState === label
                            ? "bg-primary/10 border-primary text-primary ring-1 ring-primary/30"
                            : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                        )}
                      >
                        <span className="text-lg">{emoji}</span>
                        {label}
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
                      <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} placeholder={emotionalState === "Happy" ? "What made you happy today? What went right?" : emotionalState === "Confident" ? "What's driving your confidence? What preparation or analysis gave you this edge?" : "What helped you stay calm and focused? How can you replicate this mindset?"} rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none border-profit/40`} />
                    </div>
                  )}
                </div>
              </React.Fragment>
            ) : (
              <React.Fragment key="regular">
                {/* Regular trade fields */}
                <div>
                  <label className={labelClass}>Risked Capital</label>
                  <div className="flex gap-0.5">
                    <input value={riskedCapital} onChange={(e) => setRiskedCapital(e.target.value)} placeholder={riskedCapitalType === "dollar" ? "100.00" : "2"} className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                    <div className="flex rounded-lg overflow-hidden border border-border">
                      <button type="button" onClick={() => setRiskedCapitalType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${riskedCapitalType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                      <button type="button" onClick={() => setRiskedCapitalType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${riskedCapitalType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                    </div>
                  </div>
                  {riskedCapitalType === "percent" && riskedCapital && !isNaN(parseFloat(riskedCapital)) && (
                    <p className="text-xs text-profit font-mono mt-1">
                      = ${(currentBalance * parseFloat(riskedCapital) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  )}
                </div>
                <div>
                  <label className={labelClass}>Direction</label>
                  <select value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value as "Long" | "Short" })} className={selectClass}>
                    <option value="Long">Long</option>
                    <option value="Short">Short</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Tokens / Shares</label>
                  {(() => {
                    const rc = parseFloat(riskedCapital);
                    const ep = parseFloat(form.entry);
                    const actualRisked = riskedCapitalType === "percent" && !isNaN(rc)
                      ? (currentBalance * rc) / 100
                      : rc;
                    const units = !isNaN(actualRisked) && actualRisked > 0 && !isNaN(ep) && ep > 0
                      ? actualRisked / ep
                      : 0;
                    return (
                      <div className={`${inputClass} font-mono flex items-center justify-between`}>
                        <span className={units > 0 ? "text-foreground" : "text-muted-foreground"}>
                          {units > 0 ? units.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 }) : "—"}
                        </span>
                        {units > 0 && !isNaN(parseFloat(riskedCapital)) && (
                          <span className="text-[10px] text-muted-foreground ml-1">
                            {currencySymbol}{(riskedCapitalType === "percent" ? (currentBalance * parseFloat(riskedCapital)) / 100 : parseFloat(riskedCapital)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} @ {currencySymbol}{parseFloat(form.entry).toFixed(4)}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                {/* Entry, Stop Loss, Exit in one row */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelClass}>Entry Price</label>
                    <input value={form.entry} onChange={(e) => setForm({ ...form, entry: e.target.value })} placeholder="1.0850" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                  </div>
                  <div>
                    <label className={labelClass}>Stop Loss</label>
                    <div className="flex gap-0.5">
                      <input value={form.stopLoss} onChange={(e) => setForm({ ...form, stopLoss: e.target.value })} placeholder={stopLossType === "dollar" ? "1.0800" : "2"} className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                      <div className="flex rounded-lg overflow-hidden border border-border">
                        <button type="button" onClick={() => setStopLossType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${stopLossType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                        <button type="button" onClick={() => setStopLossType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${stopLossType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Stop Loss Price</label>
                    <input value={form.exit} onChange={(e) => setForm({ ...form, exit: e.target.value })} placeholder="1.0920" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                  </div>
                </div>
                <TakeProfitSection
                  enabled={tpEnabled}
                  onEnabledChange={setTpEnabled}
                  tpCount={tpCount}
                  onTpCountChange={setTpCount}
                  levels={tpLevels}
                  onLevelChange={(i, level) => {
                    const next = [...tpLevels];
                    next[i] = level;
                    setTpLevels(next);
                  }}
                  entryPrice={parseFloat(form.entry)}
                  direction={form.direction as "Long" | "Short"}
                  stopLossValue={parseFloat(form.stopLoss)}
                  stopLossType={stopLossType}
                  currencySymbol={currencySymbol}
                  currentBalance={currentBalance}
                  inputClass={inputClass}
                  labelClass={labelClass}
                />
                {/* Trade Status for regular trades */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Trade Status</label>
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex gap-2">
                      {(["Open", "Closed"] as const).map(status => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => { setTradeStatus(status); if (status === "Open") setTradeOutcome(""); }}
                          className={cn(
                            "px-4 py-2 rounded-lg text-sm font-medium border transition-all",
                            tradeStatus === status
                              ? status === "Open" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss"
                              : "bg-muted border-border text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {status}
                        </button>
                      ))}
                    </div>
                    {tradeStatus === "Closed" && (
                      <>
                        <span className="text-muted-foreground text-sm">→</span>
                        <div className="flex gap-2">
                          {(["Win", "Loss"] as const).map(outcome => (
                            <button
                              key={outcome}
                              type="button"
                              onClick={() => setTradeOutcome(outcome)}
                              className={cn(
                                "px-4 py-2 rounded-lg text-sm font-medium border transition-all",
                                tradeOutcome === outcome
                                  ? outcome === "Win" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss"
                                  : "bg-muted border-border text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {outcome}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Commission</label>
                  <div className="flex gap-0.5">
                    <input value={commission} onChange={(e) => setCommission(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                    <div className="flex rounded-lg overflow-hidden border border-border">
                      <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                      <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
                    </div>
                  </div>
                </div>
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Trade Notes</label>
                  <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Add trade notes, observations, reasoning..." rows={3} className={`${inputClass} placeholder:text-muted-foreground resize-none`} />
                </div>

                {/* Staking Section - Crypto only */}
                {(currentFormCategory === "Crypto" && !isOption) && (
                   <div className="col-span-1 sm:col-span-2 md:col-span-3">
                    <div className="flex items-center gap-3 mb-3">
                      <label className="text-sm font-medium text-foreground">🥩 Staking</label>
                      <Switch checked={isStaking} onCheckedChange={setIsStaking} />
                    </div>
                    {isStaking && (
                      <div className="bg-accent/30 border border-border rounded-lg p-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                          <div>
                            <label className={labelClass}>Staking Date</label>
                            <input type="date" value={stakingDate} onChange={(e) => setStakingDate(e.target.value)} className={`${inputClass} font-mono`} />
                          </div>
                          <div>
                            <label className={labelClass}>Staking Amount</label>
                            <div className="flex gap-2">
                              {(["full", "partial"] as const).map(type => (
                                <button
                                  key={type}
                                  type="button"
                                  onClick={() => setStakingType(type)}
                                  className={cn(
                                    "px-4 py-2 rounded-lg text-sm font-medium border transition-all flex-1",
                                    stakingType === type
                                      ? "bg-primary/10 border-primary text-primary"
                                      : "bg-muted border-border text-muted-foreground hover:text-foreground"
                                  )}
                                >
                                  {type === "full" ? "All Tokens" : "Partial"}
                                </button>
                              ))}
                            </div>
                          </div>
                          {stakingType === "partial" && (
                            <div>
                              <label className={labelClass}>Amount to Stake</label>
                              <input type="number" value={stakingAmount} onChange={(e) => setStakingAmount(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                            </div>
                          )}
                          <div>
                            <label className={labelClass}>APR (%)</label>
                            <input type="number" value={stakingApr} onChange={(e) => setStakingApr(e.target.value)} placeholder="5.0" className={`${inputClass} font-mono placeholder:text-muted-foreground`} />
                          </div>
                          <div>
                            <label className={labelClass}>Staking Returns</label>
                            <div className="flex gap-0.5">
                              <input type="number" value={stakingReturns} onChange={(e) => setStakingReturns(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`} />
                              <div className="flex rounded-lg overflow-hidden border border-border">
                                <button type="button" onClick={() => setStakingReturnsType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${stakingReturnsType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                                <button type="button" onClick={() => setStakingReturnsType("token")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${stakingReturnsType === "token" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>🪙</button>
                              </div>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {stakingReturnsType === "dollar" ? "Returns in dollar value" : "Returns as bonus crypto tokens"}
                            </p>
                          </div>
                        </div>
                        {stakingApr && (
                          <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 text-center">
                            <p className="text-sm text-foreground">🥩 Staking at <span className="font-bold text-primary">{stakingApr}% APR</span> — {stakingType === "full" ? "All tokens" : `${stakingAmount || "?"} tokens`}{stakingDate ? ` from ${stakingDate}` : ""}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Mini Currency Converter */}
                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <MiniCurrencyConverter fromCurrency={selectedAccount?.currency || "USD"} toCurrency={selectedAccount?.currency === "USD" ? "AUD" : "USD"} />
                </div>

                <div className="col-span-1 sm:col-span-2 md:col-span-3">
                  <label className={labelClass}>Emotional State When Executing</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { emoji: "😊", label: "Happy" },
                      { emoji: "😎", label: "Confident" },
                      { emoji: "😰", label: "Anxious" },
                      { emoji: "😤", label: "Frustrated" },
                      { emoji: "😢", label: "Sad" },
                      { emoji: "🥱", label: "Exhausted" },
                      { emoji: "😐", label: "Neutral" },
                      { emoji: "🤑", label: "Greedy" },
                      { emoji: "😨", label: "Fearful" },
                      { emoji: "🧘", label: "Calm" },
                    ].map(({ emoji, label }) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setEmotionalState(emotionalState === label ? "" : label)}
                        className={cn(
                          "flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all",
                          emotionalState === label
                            ? "bg-primary/10 border-primary text-primary ring-1 ring-primary/30"
                            : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
                        )}
                      >
                        <span className="text-lg">{emoji}</span>
                        {label}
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
                      <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} placeholder={emotionalState === "Happy" ? "What made you happy today? What went right?" : emotionalState === "Confident" ? "What's driving your confidence? What preparation or analysis gave you this edge?" : "What helped you stay calm and focused? How can you replicate this mindset?"} rows={2} className={`${inputClass} placeholder:text-muted-foreground resize-none border-profit/40`} />
                    </div>
                  )}
                </div>
              </React.Fragment>
            )}
          </div>
          <div className="flex gap-3 mt-4">
            <button onClick={handleAddTrade} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">Save Trade</button>
            <button onClick={() => { setShowForm(false); resetOptionsForm(); }} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors">Cancel</button>
          </div>
        </div>
      )}

      {/* Trade Tables - Split by type */}
      {(() => {
        const allRegular = filteredTrades.filter(t => !t.isOption);
        const allOptions = filteredTrades.filter(t => t.isOption);
        const regularTrades = tradesStatusFilter === "all" ? allRegular : allRegular.filter(t => {
          const status = (t.tradeStatus || "").split(" - ")[0];
          return status === tradesStatusFilter || (!status && tradesStatusFilter === "Open");
        });
        const optionTrades = optionsStatusFilter === "all" ? allOptions : allOptions.filter(t => {
          const status = (t.tradeStatus || "").split(" - ")[0];
          return status === optionsStatusFilter || (!status && optionsStatusFilter === "Open");
        });

        const STABLECOINS = ["USDT", "USDC", "BUSD", "DAI", "FDUSD"];
        const holdingTrades = allRegular.filter(t => t.category === "Crypto" && t.tradeStatus === "Open" && STABLECOINS.includes(t.pair));
        const holdingByToken: Record<string, number> = {};
        holdingTrades.forEach(t => {
          const amount = parseFloat(t.entry) || 0;
          holdingByToken[t.pair] = (holdingByToken[t.pair] || 0) + amount;
        });
        const totalHoldingValue = holdingTrades.reduce((sum, t) => sum + (parseFloat(t.entry) || 0), 0);

        const regularHeaders = ["Date & Time", "Category", "Symbol", "Direction", "Entry", "Exit", "Stop Loss", "P&L", "Commission", "Days", "TP", "Status", "Notes", ""];
        const optionHeaders = ["Date & Time", "Category", "Symbol", "Direction", "Type", "Strategy", "Strike 1", "Strike 2", "Max Profit", "Max Loss", "Expiry", "Days", "Status", "Notes", ""];

        return (
          <div className="space-y-6">
            {/* Live Crypto Prices */}
            <LiveCryptoBanner
              trades={allRegular}
              currencySymbol={currencySymbol}
              extraSymbols={getTickersForCategory("Crypto").map(t => t.ticker)}
              onAddSymbol={(symbol) => addTicker("Crypto", symbol)}
              onRemoveSymbol={(symbol) => {
                const ticker = getTickersForCategory("Crypto").find(t => t.ticker === symbol);
                if (ticker) removeTicker(ticker.id);
              }}
            />

            {/* Live Stock Prices */}
            <LiveStockBanner
              trades={allRegular}
              currencySymbol={currencySymbol}
              extraSymbols={getTickersForCategory("Stocks").map(t => t.ticker)}
              onAddSymbol={(symbol) => addTicker("Stocks", symbol)}
              onRemoveSymbol={(symbol) => {
                const ticker = getTickersForCategory("Stocks").find(t => t.ticker === symbol);
                if (ticker) removeTicker(ticker.id);
              }}
            />

            {/* Live Forex Prices */}
            <LiveForexBanner
              trades={allRegular}
              currencySymbol={currencySymbol}
              extraSymbols={getTickersForCategory("Forex").map(t => t.ticker)}
              onAddSymbol={(symbol) => addTicker("Forex", symbol)}
              onRemoveSymbol={(symbol) => {
                const ticker = getTickersForCategory("Forex").find(t => t.ticker === symbol);
                if (ticker) removeTicker(ticker.id);
              }}
            />

            {/* Holding Balance Bubble */}
            {totalHoldingValue > 0 && (
              <div className="flex items-center gap-3 flex-wrap">
                <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 animate-pulse-slow">
                  <span className="text-lg">💰</span>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-amber-500/80 font-medium leading-none mb-0.5">Holding Balance</p>
                    <p className="text-base font-bold font-mono text-amber-500">
                      {currencySymbol}{totalHoldingValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
                {Object.entries(holdingByToken).map(([token, amount]) => (
                  <div key={token} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/5 border border-amber-500/20 text-amber-500">
                    <span className="text-xs font-semibold">{token}</span>
                    <span className="text-xs font-mono">{amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Regular Trades Table */}
            <div className="bg-card border border-border rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">📊 TRADES</h3>
                  <p className="text-xs text-muted-foreground">{regularTrades.length} trade{regularTrades.length !== 1 ? "s" : ""}</p>
                </div>
                <div className="flex gap-1.5">
                  {(["all", "Open", "Closed"] as const).map(status => (
                    <button
                      key={status}
                      onClick={() => setTradesStatusFilter(status)}
                      className={cn(
                        "px-3 py-1 rounded-md text-xs font-medium border transition-all",
                        tradesStatusFilter === status
                          ? status === "Open" ? "bg-profit/10 border-profit text-profit"
                            : status === "Closed" ? "bg-loss/10 border-loss text-loss"
                            : "bg-primary/10 border-primary text-primary"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {status === "all" ? "All" : status.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      {regularHeaders.map((h) => (
                        <th key={h} className="text-left text-xs text-muted-foreground uppercase tracking-wider font-medium px-3 py-3 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {regularTrades.map((trade) => (
                      <tr key={trade.id} className="border-b border-border last:border-0 hover:bg-accent/50 transition-colors cursor-pointer" onClick={() => setEditingTrade(trade)}>
                        <td className="px-3 py-3">
                          <div className="text-sm text-foreground font-mono">{trade.date}</div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {formatTimeForTz(trade.date, trade.time, timezone)}
                            <span className="ml-1 text-muted-foreground/60">
                              {timezone === "UTC" ? "UTC" : timezone === "America/New_York" ? "ET" : "CT"}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-xs px-2 py-0.5 rounded bg-accent text-muted-foreground font-medium">{CATEGORY_EMOJIS[trade.category] ? `${CATEGORY_EMOJIS[trade.category]} ` : ""}{trade.category}</span>
                        </td>
                        <td className="px-3 py-3 text-sm font-mono font-medium text-foreground">{trade.pair}</td>
                        <td className="px-3 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                            trade.direction === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                          }`}>
                            {trade.direction}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-sm font-mono text-muted-foreground">{trade.entry}</td>
                        <td className="px-3 py-3 text-sm font-mono text-muted-foreground">{trade.exit || "—"}</td>
                        <td className="px-3 py-3 text-sm font-mono text-muted-foreground">{trade.stopLoss || "—"}</td>
                        <td className={`px-3 py-3 text-sm font-mono font-medium ${
                          trade.pnl.startsWith("+") ? "text-profit" : trade.pnl.startsWith("-") ? "text-loss" : "text-foreground"
                        }`}>
                          ${trade.pnl}
                        </td>
                        <td className="px-3 py-3 text-sm font-mono text-muted-foreground">
                          {trade.commission && trade.commission !== "0"
                            ? `${trade.commissionType === "percent" ? "" : "$"}${trade.commission}${trade.commissionType === "percent" ? "%" : ""}`
                            : "—"}
                        </td>
                        <td className="px-3 py-3 text-xs font-mono text-muted-foreground">
                          {`${getDaysInTrade(trade.date)}d`}
                        </td>
                        <td className="px-3 py-3">
                          {trade.dbId && tradeTpData[trade.dbId] && tradeTpData[trade.dbId].length > 0 ? (
                            <Popover>
                              <PopoverTrigger asChild>
                                <button type="button" onClick={(e) => e.stopPropagation()} className="flex flex-col gap-0.5 cursor-pointer hover:opacity-80 transition-opacity">
                                  {tradeTpData[trade.dbId].map(tp => (
                                    <span key={tp.tp_number} className={cn(
                                      "text-[10px] font-mono px-1.5 py-0.5 rounded whitespace-nowrap",
                                      tp.status === "Closed" ? "bg-loss/10 text-loss" : "bg-profit/10 text-profit"
                                    )}>
                                      TP{tp.tp_number} {tp.exit_price ? parseFloat(tp.exit_price).toFixed(2) : "—"} {tp.status === "Closed" ? "✓" : "○"}
                                    </span>
                                  ))}
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-72 p-0" align="start" onClick={(e) => e.stopPropagation()}>
                                <div className="px-3 py-2 border-b border-border">
                                  <p className="text-xs font-semibold text-foreground">🎯 Take Profit Plan</p>
                                  <p className="text-[10px] text-muted-foreground">{trade.pair} · {trade.direction}</p>
                                </div>
                                <div className="divide-y divide-border">
                                  {tradeTpData[trade.dbId].map(tp => {
                                    const typeLabel = tp.target_type === "percent" ? "%" : tp.target_type === "dollar" ? currencySymbol : "R:R";
                                    const capLabel = tp.capital_type === "percent" ? "%" : currencySymbol;
                                    return (
                                      <div key={tp.tp_number} className={cn("px-3 py-2 space-y-1", tp.status === "Closed" && "bg-muted/30")}>
                                        <div className="flex items-center justify-between">
                                          <span className="text-xs font-semibold text-primary">TP {tp.tp_number}</span>
                                          <span className={cn(
                                            "text-[10px] font-medium px-1.5 py-0.5 rounded",
                                            tp.status === "Closed" ? "bg-loss/10 text-loss" : "bg-profit/10 text-profit"
                                          )}>{tp.status}</span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 text-[10px]">
                                          <div>
                                            <p className="text-muted-foreground">Target</p>
                                            <p className="font-mono text-foreground">{tp.target_value}{typeLabel}</p>
                                          </div>
                                          <div>
                                            <p className="text-muted-foreground">Exit Price</p>
                                            <p className="font-mono text-profit">{tp.exit_price ? parseFloat(tp.exit_price).toFixed(4) : "—"}</p>
                                          </div>
                                          <div>
                                            <p className="text-muted-foreground">Capital</p>
                                            <p className="font-mono text-foreground">{tp.capital_amount || "—"}{tp.capital_amount ? capLabel : ""}</p>
                                          </div>
                                        </div>
                                        {(() => {
                                          const exitP = parseFloat(tp.exit_price);
                                          const entryP = parseFloat(trade.entry);
                                          if (isNaN(exitP) || isNaN(entryP) || entryP <= 0) return null;
                                          const profitPerUnit = trade.direction === "Long" ? exitP - entryP : entryP - exitP;
                                          const capVal = parseFloat(tp.capital_amount);
                                          const riskedCap = !isNaN(capVal) && capVal > 0
                                            ? (tp.capital_type === "percent" ? (currentBalance * capVal) / 100 : capVal)
                                            : null;
                                          const units = riskedCap ? riskedCap / entryP : null;
                                          const totalProfit = units ? units * profitPerUnit : null;
                                          return (
                                            <div className="grid grid-cols-2 gap-2 text-[10px] mt-1 pt-1 border-t border-border/50">
                                              <div>
                                                <p className="text-muted-foreground">Profit/Unit</p>
                                                <p className={cn("font-mono", profitPerUnit >= 0 ? "text-profit" : "text-loss")}>
                                                  {profitPerUnit >= 0 ? "+" : ""}{currencySymbol}{profitPerUnit.toFixed(4)}
                                                </p>
                                              </div>
                                              {totalProfit !== null && (
                                                <div>
                                                  <p className="text-muted-foreground">Total Profit</p>
                                                  <p className={cn("font-mono font-semibold", totalProfit >= 0 ? "text-profit" : "text-loss")}>
                                                    {totalProfit >= 0 ? "+" : ""}{currencySymbol}{totalProfit.toFixed(2)}
                                                  </p>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })()}
                                      </div>
                                    );
                                  })}
                                </div>
                              </PopoverContent>
                            </Popover>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {trade.category === "Crypto" && trade.tradeStatus === "Open" && ["USDT", "USDC", "BUSD", "DAI", "FDUSD"].includes(trade.pair) ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 animate-pulse">
                              💰 Holding
                            </span>
                          ) : trade.tradeStatus ? (
                            <span className={cn(
                              "text-xs px-2 py-0.5 rounded font-medium",
                              trade.tradeStatus.startsWith("Closed") ? "bg-loss/10 text-loss" : "bg-profit/10 text-profit"
                            )}>
                              {trade.tradeStatus}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                          {trade.isStaking && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20 ml-1">
                              🥩 {trade.stakingApr ? `${trade.stakingApr}%` : "Staking"}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-sm text-muted-foreground max-w-[150px] truncate">{trade.notes || "—"}</td>
                        <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => setEditingTrade(trade)} className="text-muted-foreground hover:text-primary transition-colors" title="Edit trade">
                              <Pencil className="w-4 h-4" />
                            </button>
                            {/* Show swap button for open stablecoin purchases */}
                            {trade.category === "Crypto" && trade.tradeStatus === "Open" && ["USDT", "USDC", "BUSD", "DAI", "FDUSD"].includes(trade.pair) && (
                              <button
                                onClick={() => handleSwapFromTrade(trade)}
                                className="text-primary hover:text-primary/80 transition-colors"
                                title={`Swap ${trade.pair} to another token`}
                              >
                                <ArrowRightLeft className="w-4 h-4" />
                              </button>
                            )}
                            <button onClick={() => tradeDeleteConfirm.requestDelete(String(trade.id))} className="text-muted-foreground hover:text-loss transition-colors">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {regularTrades.length === 0 && (
                      <tr>
                        <td colSpan={14} className="px-4 py-12 text-center text-muted-foreground text-sm">
                          {activeCategory === "All"
                            ? 'No regular trades logged yet. Click "New Trade" to get started.'
                            : `No ${activeCategory} trades yet.`}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Options Trades Table */}
            <div className="bg-card border border-border rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">🎯 OPTIONS TRADES</h3>
                  <p className="text-xs text-muted-foreground">{optionTrades.length} trade{optionTrades.length !== 1 ? "s" : ""}</p>
                </div>
                <div className="flex gap-1.5">
                  {(["all", "Open", "Closed"] as const).map(status => (
                    <button
                      key={status}
                      onClick={() => setOptionsStatusFilter(status)}
                      className={cn(
                        "px-3 py-1 rounded-md text-xs font-medium border transition-all",
                        optionsStatusFilter === status
                          ? status === "Open" ? "bg-profit/10 border-profit text-profit"
                            : status === "Closed" ? "bg-loss/10 border-loss text-loss"
                            : "bg-primary/10 border-primary text-primary"
                          : "bg-muted border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {status === "all" ? "All" : status.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border">
                      {optionHeaders.map((h) => (
                        <th key={h} className="text-left text-xs text-muted-foreground uppercase tracking-wider font-medium px-3 py-3 whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {optionTrades.map((trade) => (
                      <tr key={trade.id} className="border-b border-border last:border-0 hover:bg-accent/50 transition-colors cursor-pointer" onClick={() => setEditingTrade(trade)}>
                        <td className="px-3 py-3">
                          <div className="text-sm text-foreground font-mono">{trade.date}</div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {formatTimeForTz(trade.date, trade.time, timezone)}
                            <span className="ml-1 text-muted-foreground/60">
                              {timezone === "UTC" ? "UTC" : timezone === "America/New_York" ? "ET" : "CT"}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="text-xs px-2 py-0.5 rounded bg-accent text-muted-foreground font-medium">{CATEGORY_EMOJIS[trade.category] ? `${CATEGORY_EMOJIS[trade.category]} ` : ""}{trade.category}</span>
                        </td>
                        <td className="px-3 py-3 text-sm font-mono font-medium text-foreground">{trade.pair}</td>
                        <td className="px-3 py-3">
                          <div className="flex flex-col gap-1">
                            <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                              trade.direction === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                            }`}>
                              {trade.direction}
                            </span>
                            {trade.callPut && (
                              <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                                trade.callPut === "CALL" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                              }`}>
                                {trade.callPut}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          {trade.tradeType ? (
                            <span className={`text-xs px-2 py-0.5 rounded font-medium whitespace-nowrap ${
                              trade.tradeType === "CREDIT SPREAD" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                            }`}>
                              {trade.tradeType}
                            </span>
                          ) : <span className="text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="px-3 py-3 text-xs text-muted-foreground">{trade.optionStrategy || "—"}</td>
                        <td className="px-3 py-3 text-sm font-mono text-muted-foreground">{trade.strike1 || "—"}</td>
                        <td className="px-3 py-3 text-sm font-mono text-muted-foreground">{trade.strike2 || "—"}</td>
                        <td className="px-3 py-3 text-sm font-mono text-profit">{trade.maxProfit ? `$${trade.maxProfit}` : "—"}</td>
                        <td className="px-3 py-3 text-sm font-mono text-loss">{trade.maxLoss ? `$${trade.maxLoss}` : "—"}</td>
                        <td className="px-3 py-3 text-xs font-mono text-muted-foreground whitespace-nowrap">{trade.expiryDate || "—"}</td>
                        <td className="px-3 py-3 text-xs font-mono text-muted-foreground">
                          {`${getDaysInTrade(trade.date)}d`}
                        </td>
                        <td className="px-3 py-3">
                          {trade.tradeStatus ? (() => {
                            const status = trade.tradeStatus || "";
                            const parts = status.split(" - ");
                            const mainStatus = parts[0];
                            const outcome = parts[1];
                            const mainColor = mainStatus === "Open" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss";
                            const outcomeColorMap: Record<string, string> = {
                              Win: "bg-profit/10 text-profit",
                              Loss: "bg-loss/10 text-loss",
                              Rolled: "bg-[hsl(var(--warning))]/10 text-warning",
                            };
                            return (
                              <div className="flex flex-col gap-1">
                                <span className={`text-xs px-2 py-0.5 rounded font-medium ${mainColor}`}>{mainStatus}</span>
                                {outcome && (
                                  <span className={`text-xs px-2 py-0.5 rounded font-medium ${outcomeColorMap[outcome] || ""}`}>{outcome}</span>
                                )}
                              </div>
                            );
                          })() : <span className="text-xs text-muted-foreground">—</span>}
                        </td>
                        <td className="px-3 py-3 text-sm text-muted-foreground max-w-[150px] truncate">{trade.notes || "—"}</td>
                        <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1.5">
                            <button onClick={() => setEditingTrade(trade)} className="text-muted-foreground hover:text-primary transition-colors" title="Edit trade">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button onClick={() => tradeDeleteConfirm.requestDelete(String(trade.id))} className="text-muted-foreground hover:text-loss transition-colors">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {optionTrades.length === 0 && (
                      <tr>
                        <td colSpan={15} className="px-4 py-12 text-center text-muted-foreground text-sm">
                          No options trades logged yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Edit Trade Dialog */}
      {editingTrade && (
        <TradeEditDialog
          trade={editingTrade}
          onSave={(tradeId, fields) => updateTrade(tradeId, fields)}
          onClose={() => setEditingTrade(null)}
          currencySymbol={currencySymbol}
          currentBalance={currentBalance}
        />
      )}
      <DeleteConfirmDialog open={tradeDeleteConfirm.isOpen} onOpenChange={() => tradeDeleteConfirm.cancelDelete()} onConfirm={() => tradeDeleteConfirm.confirmDelete((id) => deleteTrade(Number(id)))} title="Delete Trade" description="Are you sure you want to delete this trade? This action cannot be undone." />
      <DeleteConfirmDialog open={tickerDeleteConfirm.isOpen} onOpenChange={() => tickerDeleteConfirm.cancelDelete()} onConfirm={() => tickerDeleteConfirm.confirmDelete(removeTicker)} title="Remove Ticker" description="Are you sure you want to remove this ticker? This action cannot be undone." />
    </div>
  );
};

export default TradeJournal;
