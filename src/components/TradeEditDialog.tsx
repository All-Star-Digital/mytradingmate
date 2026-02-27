import React, { useState, useEffect } from "react";
import { X, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import type { Trade } from "@/pages/Index";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import TakeProfitSection, { createDefaultLevels, calculateExitPrice, type TakeProfitLevel } from "@/components/trade-journal/TakeProfitSection";

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", AUD: "A$", CAD: "C$", JPY: "¥", CHF: "Fr", NZD: "NZ$", SGD: "S$", HKD: "HK$", INR: "₹", BRL: "R$", ZAR: "R", KRW: "₩", MXN: "Mex$",
};

interface TradeEditDialogProps {
  trade: Trade;
  onSave: (tradeId: number, fields: Partial<Trade>) => void;
  onClose: () => void;
  currencySymbol?: string;
  currentBalance?: number;
}

const TradeEditDialog = ({ trade, onSave, onClose, currencySymbol = "$", currentBalance = 0 }: TradeEditDialogProps) => {
  const { user } = useAuth();
  const [pair, setPair] = useState(trade.pair);
  const [direction, setDirection] = useState(trade.direction);
  const [entry, setEntry] = useState(trade.entry);
  const [exit, setExit] = useState(trade.exit);
  const [pnl, setPnl] = useState(trade.pnl);
  const [stopLoss, setStopLoss] = useState(trade.stopLoss || "");
  const [notes, setNotes] = useState(trade.notes);
  const [tradeDate, setTradeDate] = useState<Date>(trade.date ? new Date(trade.date + "T00:00:00") : new Date());
  const [tradeTime, setTradeTime] = useState(trade.time || "09:30");
  const [commission, setCommission] = useState(trade.commission || "0");
  const [commissionType, setCommissionType] = useState<"dollar" | "percent">(trade.commissionType || "dollar");
  const [tradeStatus, setTradeStatus] = useState(trade.tradeStatus?.split(" - ")[0] || "");
  const [tradeOutcome, setTradeOutcome] = useState(trade.tradeStatus?.split(" - ")[1] || "");
  const [emotionalState, setEmotionalState] = useState(trade.emotionalState || "");
  const [selfReflection, setSelfReflection] = useState(trade.selfReflection || "");

  // Option fields
  const [isOption] = useState(trade.isOption || false);
  const [optionStrategy, setOptionStrategy] = useState(trade.optionStrategy || "");
  const [tradeType, setTradeType] = useState(trade.tradeType || "");
  const [callPut, setCallPut] = useState(trade.callPut || "CALL");
  const [expiryDate, setExpiryDate] = useState<Date | undefined>(trade.expiryDate ? new Date(trade.expiryDate + "T00:00:00") : undefined);
  const [strike1, setStrike1] = useState(trade.strike1 || "");
  const [strike2, setStrike2] = useState(trade.strike2 || "");
  const [maxProfit, setMaxProfit] = useState(trade.maxProfit || "");
  const [maxLoss, setMaxLoss] = useState(trade.maxLoss || "");

  // Staking fields
  const [isStaking, setIsStaking] = useState(trade.isStaking || false);
  const [stakingApr, setStakingApr] = useState(trade.stakingApr || "");
  const [stakingReturns, setStakingReturns] = useState(trade.stakingReturns || "");
  const [stakingReturnsType, setStakingReturnsType] = useState(trade.stakingReturnsType || "dollar");

  // Take Profit fields
  const [tpEnabled, setTpEnabled] = useState(false);
  const [tpCount, setTpCount] = useState(1);
  const [tpLevels, setTpLevels] = useState<TakeProfitLevel[]>(createDefaultLevels(4));
  const [stopLossType] = useState<"dollar" | "percent">("dollar");

  // Load TP levels from DB
  useEffect(() => {
    if (!trade.dbId) return;
    const loadTpLevels = async () => {
      const { data } = await supabase
        .from("trade_take_profits")
        .select("*")
        .eq("trade_id", trade.dbId!)
        .order("tp_number");
      if (data && data.length > 0) {
        setTpEnabled(true);
        setTpCount(data.length);
        const loaded: TakeProfitLevel[] = createDefaultLevels(4);
        (data as any[]).forEach((row, i) => {
          if (i < 4) {
            loaded[i] = {
              id: row.id,
              targetValue: row.target_value || "",
              targetType: (row.target_type || "percent") as any,
              capitalAmount: row.capital_amount || "",
              capitalType: (row.capital_type || "percent") as any,
              exitPrice: row.exit_price || "",
              status: (row.status || "Open") as "Open" | "Closed",
            };
          }
        });
        setTpLevels(loaded);
      }
    };
    loadTpLevels();
  }, [trade.dbId]);

  const inputClass = "w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";
  const labelClass = "text-sm text-muted-foreground block mb-1.5";

  const handleSave = async () => {
    if (!pair) return;

    const finalStatus = tradeStatus === "Closed" && tradeOutcome ? `Closed - ${tradeOutcome}` : tradeStatus;

    onSave(trade.id, {
      pair,
      direction,
      entry: isOption ? strike1 : entry,
      exit: isOption ? exit : exit,
      pnl,
      stopLoss,
      notes,
      date: format(tradeDate, "yyyy-MM-dd"),
      time: tradeTime,
      commission,
      commissionType,
      tradeStatus: finalStatus,
      emotionalState,
      selfReflection,
      optionStrategy: isOption ? optionStrategy : undefined,
      tradeType: isOption ? tradeType : undefined,
      callPut: isOption ? callPut : undefined,
      expiryDate: isOption && expiryDate ? format(expiryDate, "yyyy-MM-dd") : undefined,
      strike1: isOption ? strike1 : undefined,
      strike2: isOption ? strike2 : undefined,
      maxProfit: isOption ? maxProfit : undefined,
      maxLoss: isOption ? maxLoss : undefined,
      isStaking,
      stakingApr: isStaking ? stakingApr : undefined,
      stakingReturns: isStaking ? stakingReturns : undefined,
      stakingReturnsType: isStaking ? stakingReturnsType : undefined,
    });

    // Save TP levels to DB
    if (trade.dbId && user) {
      // Delete existing TP levels for this trade
      await supabase.from("trade_take_profits").delete().eq("trade_id", trade.dbId);

      if (tpEnabled && !isOption) {
        const entryNum = parseFloat(isOption ? strike1 : entry);
        const slNum = parseFloat(stopLoss);
        const tpRows = tpLevels.slice(0, tpCount).filter(l => l.targetValue).map((l, i) => {
          const exitCalc = calculateExitPrice(entryNum, parseFloat(l.targetValue), l.targetType, direction, slNum, stopLossType);
          return {
            trade_id: trade.dbId!,
            user_id: user.id,
            tp_number: i + 1,
            target_value: l.targetValue,
            target_type: l.targetType,
            capital_amount: l.capitalAmount,
            capital_type: l.capitalType,
            exit_price: exitCalc?.toFixed(4) || '',
            status: l.status,
          };
        });
        if (tpRows.length > 0) {
          await supabase.from("trade_take_profits").insert(tpRows as any);
        }
      }
    }

    toast.success("Trade updated successfully");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto m-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-foreground">✏️ Edit Trade</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Symbol */}
          <div>
            <label className={labelClass}>Symbol</label>
            <input value={pair} onChange={(e) => setPair(e.target.value)} className={`${inputClass} font-mono`} />
          </div>

          {/* Direction */}
          <div>
            <label className={labelClass}>Direction</label>
            <div className="flex gap-2">
              {(["Long", "Short"] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDirection(d)}
                  className={cn(
                    "flex-1 px-3 py-2.5 rounded-lg text-sm font-medium border transition-all",
                    direction === d
                      ? d === "Long" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {d.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Date */}
          <div>
            <label className={labelClass}>Date</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start text-left font-normal bg-muted border-border">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(tradeDate, "PPP")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={tradeDate} onSelect={(d) => d && setTradeDate(d)} initialFocus className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>
          </div>

          {/* Time */}
          <div>
            <label className={labelClass}>Time</label>
            <input type="time" value={tradeTime} onChange={(e) => setTradeTime(e.target.value)} className={`${inputClass} font-mono`} />
          </div>

          {isOption ? (
            <>
              {/* Option-specific fields */}
              <div>
                <label className={labelClass}>Strategy</label>
                <input value={optionStrategy} onChange={(e) => setOptionStrategy(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Type</label>
                <div className="flex gap-2">
                  {(["CREDIT SPREAD", "DEBIT SPREAD"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTradeType(t)} className={cn("flex-1 px-2 py-2 rounded-lg text-xs font-medium border transition-all", tradeType === t ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{t}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass}>Call / Put</label>
                <div className="flex gap-2">
                  {(["CALL", "PUT"] as const).map((cp) => (
                    <button key={cp} type="button" onClick={() => setCallPut(cp)} className={cn("flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition-all", callPut === cp ? cp === "CALL" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss" : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{cp}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className={labelClass}>Strike 1</label>
                <input value={strike1} onChange={(e) => setStrike1(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Strike 2</label>
                <input value={strike2} onChange={(e) => setStrike2(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Max Profit ({currencySymbol})</label>
                <input value={maxProfit} onChange={(e) => setMaxProfit(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Max Loss ({currencySymbol})</label>
                <input value={maxLoss} onChange={(e) => setMaxLoss(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Expiry Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start text-left font-normal bg-muted border-border">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {expiryDate ? format(expiryDate, "PPP") : <span className="text-muted-foreground">Pick date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={expiryDate} onSelect={setExpiryDate} initialFocus className={cn("p-3 pointer-events-auto")} />
                  </PopoverContent>
                </Popover>
              </div>
            </>
          ) : (
            <>
              {/* Regular trade fields */}
              <div>
                <label className={labelClass}>Entry Price</label>
                <input value={entry} onChange={(e) => setEntry(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Stop Loss</label>
                <input value={stopLoss} onChange={(e) => setStopLoss(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>Exit Price</label>
                <input value={exit} onChange={(e) => setExit(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
              <div>
                <label className={labelClass}>P&L ({currencySymbol})</label>
                <input value={pnl} onChange={(e) => setPnl(e.target.value)} className={`${inputClass} font-mono`} />
              </div>
            </>
          )}

          {/* Commission */}
          <div>
            <label className={labelClass}>Commission</label>
            <div className="flex gap-0.5">
              <input value={commission} onChange={(e) => setCommission(e.target.value)} className={`${inputClass} font-mono flex-1`} />
              <div className="flex rounded-lg overflow-hidden border border-border">
                <button type="button" onClick={() => setCommissionType("dollar")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "dollar" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>{currencySymbol}</button>
                <button type="button" onClick={() => setCommissionType("percent")} className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${commissionType === "percent" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"}`}>%</button>
              </div>
            </div>
          </div>

          {/* Trade Status */}
          <div className="col-span-1 sm:col-span-2">
            <label className={labelClass}>Trade Status</label>
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex gap-2">
                {(["Open", "Closed"] as const).map((status) => (
                  <button key={status} type="button" onClick={() => { setTradeStatus(status); if (status === "Open") setTradeOutcome(""); }} className={cn("px-4 py-2 rounded-lg text-sm font-medium border transition-all", tradeStatus === status ? status === "Open" ? "bg-profit/10 border-profit text-profit" : "bg-loss/10 border-loss text-loss" : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{status}</button>
                ))}
              </div>
              {tradeStatus === "Closed" && (
                <>
                  <span className="text-muted-foreground text-sm">→</span>
                  <div className="flex gap-2">
                    {(isOption ? ["Win", "Loss", "Rolled"] : ["Win", "Loss"]).map((outcome) => (
                      <button key={outcome} type="button" onClick={() => setTradeOutcome(outcome)} className={cn("px-4 py-2 rounded-lg text-sm font-medium border transition-all", tradeOutcome === outcome ? outcome === "Win" ? "bg-profit/10 border-profit text-profit" : outcome === "Loss" ? "bg-loss/10 border-loss text-loss" : "bg-[hsl(var(--warning))]/10 border-[hsl(var(--warning))] text-warning" : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{outcome}</button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Take Profit Section - Regular trades only */}
          {!isOption && (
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
              entryPrice={parseFloat(entry)}
              direction={direction}
              stopLossValue={parseFloat(stopLoss)}
              stopLossType={stopLossType}
              currencySymbol={currencySymbol}
              currentBalance={currentBalance}
              inputClass={inputClass}
              labelClass={labelClass}
            />
          )}

          {/* Staking toggle for crypto */}
          {trade.category === "Crypto" && !isOption && (
            <div className="col-span-1 sm:col-span-2">
              <div className="flex items-center gap-3 mb-2">
                <label className="text-sm font-medium text-foreground">🥩 Staking</label>
                <Switch checked={isStaking} onCheckedChange={setIsStaking} />
              </div>
              {isStaking && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelClass}>APR (%)</label>
                    <input value={stakingApr} onChange={(e) => setStakingApr(e.target.value)} className={`${inputClass} font-mono`} />
                  </div>
                  <div>
                    <label className={labelClass}>Returns</label>
                    <input value={stakingReturns} onChange={(e) => setStakingReturns(e.target.value)} className={`${inputClass} font-mono`} />
                  </div>
                  <div>
                    <label className={labelClass}>Returns Type</label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setStakingReturnsType("dollar")} className={cn("flex-1 px-2 py-2 rounded-lg text-xs font-medium border transition-all", stakingReturnsType === "dollar" ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground")}>{currencySymbol}</button>
                      <button type="button" onClick={() => setStakingReturnsType("token")} className={cn("flex-1 px-2 py-2 rounded-lg text-xs font-medium border transition-all", stakingReturnsType === "token" ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground")}>Token</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notes */}
          <div className="col-span-1 sm:col-span-2">
            <label className={labelClass}>Trade Notes</label>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className={`${inputClass} resize-none`} />
          </div>

          {/* Emotional State */}
          <div className="col-span-1 sm:col-span-2">
            <label className={labelClass}>Emotional State</label>
            <div className="flex flex-wrap gap-2">
              {[
                { emoji: "😊", label: "Happy" }, { emoji: "😎", label: "Confident" },
                { emoji: "😰", label: "Anxious" }, { emoji: "😤", label: "Frustrated" },
                { emoji: "😢", label: "Sad" }, { emoji: "🥱", label: "Exhausted" },
                { emoji: "😐", label: "Neutral" }, { emoji: "🤑", label: "Greedy" },
                { emoji: "😨", label: "Fearful" }, { emoji: "🧘", label: "Calm" },
              ].map(({ emoji, label }) => (
                <button key={label} type="button" onClick={() => setEmotionalState(emotionalState === label ? "" : label)} className={cn("flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all", emotionalState === label ? "bg-primary/10 border-primary text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground")}>
                  <span>{emoji}</span> {label}
                </button>
              ))}
            </div>
            {emotionalState && (
              <div className="mt-3">
                <label className={labelClass}>Self Reflection</label>
                <textarea value={selfReflection} onChange={(e) => setSelfReflection(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={handleSave} className="px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">Save Changes</button>
          <button onClick={onClose} className="px-5 py-2.5 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors">Cancel</button>
        </div>
      </div>
    </div>
  );
};

export default TradeEditDialog;
