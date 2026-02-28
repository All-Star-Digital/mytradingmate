import React, { useMemo } from "react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

export interface TakeProfitLevel {
  id?: string; // DB id when persisted
  targetValue: string;
  targetType: "percent" | "dollar" | "rr";
  capitalAmount: string;
  capitalType: "dollar" | "percent";
  exitPrice?: string;
  status: "Open" | "Closed";
}

interface TakeProfitSectionProps {
  enabled: boolean;
  onEnabledChange: (v: boolean) => void;
  tpCount: number;
  onTpCountChange: (n: number) => void;
  levels: TakeProfitLevel[];
  onLevelChange: (index: number, level: TakeProfitLevel) => void;
  entryPrice: number;
  direction: "Long" | "Short";
  stopLossValue: number;
  stopLossType: "dollar" | "percent";
  currencySymbol: string;
  currentBalance: number;
  inputClass: string;
  labelClass: string;
}

export const createDefaultLevels = (count: number): TakeProfitLevel[] =>
  Array.from({ length: count }, () => ({
    targetValue: "",
    targetType: "percent" as const,
    capitalAmount: "",
    capitalType: "percent" as const,
    status: "Open" as const,
  }));

export const calculateExitPrice = (
  entry: number,
  targetValue: number,
  targetType: "percent" | "dollar" | "rr",
  direction: "Long" | "Short",
  stopLossValue: number,
  stopLossType: "dollar" | "percent"
): number | null => {
  if (isNaN(entry) || isNaN(targetValue)) return null;

  if (targetType === "percent") {
    return direction === "Long"
      ? entry * (1 + targetValue / 100)
      : entry * (1 - targetValue / 100);
  }

  if (targetType === "dollar") {
    return direction === "Long"
      ? entry + targetValue
      : entry - targetValue;
  }

  if (targetType === "rr") {
    if (isNaN(stopLossValue) || !stopLossValue) return null;
    const riskPerUnit = stopLossType === "dollar"
      ? stopLossValue
      : entry * (stopLossValue / 100);
    return direction === "Long"
      ? entry + riskPerUnit * targetValue
      : entry - riskPerUnit * targetValue;
  }

  return null;
};

export const formatTpNotesString = (
  levels: TakeProfitLevel[],
  entryPrice: number,
  direction: "Long" | "Short",
  stopLossValue: number,
  stopLossType: "dollar" | "percent",
  currencySymbol: string
): string => {
  const lines = levels
    .filter((l) => l.targetValue)
    .map((l, i) => {
      const exit = calculateExitPrice(
        entryPrice,
        parseFloat(l.targetValue),
        l.targetType,
        direction,
        stopLossValue,
        stopLossType
      );
      const typeLabel = l.targetType === "percent" ? "%" : l.targetType === "dollar" ? currencySymbol : "R:R";
      const capLabel = l.capitalType === "percent" ? "%" : currencySymbol;
      return `TP${i + 1}: ${l.targetValue}${typeLabel} → Exit ${exit?.toFixed(4) ?? "?"} | Take ${l.capitalAmount || "?"}${capLabel} [${l.status}]`;
    });
  return lines.length > 0 ? `\n📊 Take Profit Plan:\n${lines.join("\n")}` : "";
};

const TakeProfitSection: React.FC<TakeProfitSectionProps> = ({
  enabled,
  onEnabledChange,
  tpCount,
  onTpCountChange,
  levels,
  onLevelChange,
  entryPrice,
  direction,
  stopLossValue,
  stopLossType,
  currencySymbol,
  currentBalance,
  inputClass,
  labelClass,
}) => {
  const totalAllocation = useMemo(() => {
    return levels.slice(0, tpCount).reduce((sum, l) => {
      const val = parseFloat(l.capitalAmount) || 0;
      if (l.capitalType === "percent") return sum + val;
      if (currentBalance > 0) return sum + (val / currentBalance) * 100;
      return sum;
    }, 0);
  }, [levels, tpCount, currentBalance]);

  const allocationWarning = totalAllocation > 100;

  return (
    <div className="col-span-1 sm:col-span-2 md:col-span-3">
      <div className="flex items-center gap-3 mb-3">
        <label className="text-sm font-medium text-foreground">🎯 Take Profit</label>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} />
      </div>

      {enabled && (
        <div className="bg-accent/30 border border-border rounded-lg p-4 space-y-4">
          {/* TP Count Selector */}
          <div>
            <label className={labelClass}>Number of Take Profit Positions</label>
            <div className="flex gap-2">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onTpCountChange(n)}
                  className={cn(
                    "w-10 h-10 rounded-lg text-sm font-bold border transition-all",
                    tpCount === n
                      ? "bg-primary/10 border-primary text-primary"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground"
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* TP Levels */}
          <div className="space-y-3">
            {levels.slice(0, tpCount).map((level, i) => {
              const targetVal = parseFloat(level.targetValue);
              const exitPrice = calculateExitPrice(
                entryPrice,
                targetVal,
                level.targetType,
                direction,
                stopLossValue,
                stopLossType
              );

              const capVal = parseFloat(level.capitalAmount);
              const capitalDisplay =
                level.capitalType === "percent" && !isNaN(capVal) && currentBalance > 0
                  ? `= ${currencySymbol}${((currentBalance * capVal) / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : null;

              return (
                <div
                  key={i}
                  className={cn(
                    "border rounded-lg p-3 space-y-3",
                    level.status === "Closed"
                      ? "bg-muted/50 border-profit/30"
                      : "bg-card border-border"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-primary">
                      🎯 TP {i + 1}
                    </p>
                    {/* Status toggle */}
                    <div className="flex gap-1.5">
                      {(["Open", "Closed"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => onLevelChange(i, { ...level, status: s })}
                          className={cn(
                            "px-3 py-1 rounded-md text-xs font-medium border transition-all",
                            level.status === s
                              ? s === "Open"
                                ? "bg-profit/10 border-profit text-profit"
                                : "bg-loss/10 border-loss text-loss"
                              : "bg-muted border-border text-muted-foreground hover:text-foreground"
                          )}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Target Profit */}
                    <div>
                      <label className={labelClass}>Target Profit</label>
                      <div className="flex gap-0.5">
                        <input
                          type="number"
                          value={level.targetValue}
                          onChange={(e) =>
                            onLevelChange(i, { ...level, targetValue: e.target.value })
                          }
                          placeholder={
                            level.targetType === "percent"
                              ? "25"
                              : level.targetType === "dollar"
                              ? "0.0050"
                              : "2"
                          }
                          disabled={!entryPrice}
                          className={`${inputClass} font-mono placeholder:text-muted-foreground disabled:opacity-40 flex-1`}
                        />
                        <div className="flex rounded-lg overflow-hidden border border-border">
                          {(["percent", "dollar", "rr"] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => onLevelChange(i, { ...level, targetType: t })}
                              className={`px-2 py-1.5 text-xs font-bold transition-colors ${
                                level.targetType === t
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {t === "percent" ? "%" : t === "dollar" ? currencySymbol : "R:R"}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Exit Price */}
                    <div>
                      <label className={labelClass}>Exit Price</label>
                      <div
                        className={cn(
                          inputClass,
                          "font-mono flex items-center",
                          exitPrice !== null && !isNaN(exitPrice)
                            ? "text-profit"
                            : "text-muted-foreground"
                        )}
                      >
                        {exitPrice !== null && !isNaN(exitPrice)
                          ? exitPrice.toFixed(4)
                          : "—"}
                      </div>
                    </div>

                    {/* Capital to take out */}
                    <div>
                      <label className={labelClass}>Capital to Take Out</label>
                      <div className="flex gap-0.5">
                        <input
                          type="number"
                          value={level.capitalAmount}
                          onChange={(e) =>
                            onLevelChange(i, { ...level, capitalAmount: e.target.value })
                          }
                          placeholder={level.capitalType === "percent" ? "50" : "500"}
                          className={`${inputClass} font-mono placeholder:text-muted-foreground flex-1`}
                        />
                        <div className="flex rounded-lg overflow-hidden border border-border">
                          {(["dollar", "percent"] as const).map((ct) => (
                            <button
                              key={ct}
                              type="button"
                              onClick={() => onLevelChange(i, { ...level, capitalType: ct })}
                              className={`px-2.5 py-1.5 text-xs font-bold transition-colors ${
                                level.capitalType === ct
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted text-muted-foreground hover:text-foreground"
                              }`}
                            >
                              {ct === "dollar" ? currencySymbol : "%"}
                            </button>
                          ))}
                        </div>
                      </div>
                      {capitalDisplay && (
                        <p className="text-xs text-profit font-mono mt-1">
                          {capitalDisplay}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          {tpCount > 0 && levels.slice(0, tpCount).some((l) => l.targetValue) && (
            <div
              className={cn(
                "border rounded-lg p-3",
                allocationWarning
                  ? "bg-loss/5 border-loss/30"
                  : "bg-primary/5 border-primary/20"
              )}
            >
              <p className="text-xs font-medium text-muted-foreground mb-2">
                📊 Take Profit Summary
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {levels.slice(0, tpCount).map((l, i) => {
                  const exit = calculateExitPrice(
                    entryPrice,
                    parseFloat(l.targetValue),
                    l.targetType,
                    direction,
                    stopLossValue,
                    stopLossType
                  );
                  const profitPerUnit = exit !== null && !isNaN(exit) ? (direction === "Long" ? exit - entryPrice : entryPrice - exit) : null;
                  return (
                    <div key={i} className="text-center">
                      <p className="font-semibold text-primary">TP {i + 1}</p>
                      <p className="font-mono text-foreground">
                        {exit !== null && !isNaN(exit) ? exit.toFixed(4) : "—"}
                      </p>
                      {profitPerUnit !== null && (
                        <p className={cn("font-mono", profitPerUnit >= 0 ? "text-profit" : "text-loss")}>
                          {profitPerUnit >= 0 ? "+" : ""}{currencySymbol}{profitPerUnit.toFixed(4)}/u
                        </p>
                      )}
                      {profitPerUnit !== null && (() => {
                        const capVal = parseFloat(l.capitalAmount);
                        if (isNaN(capVal) || capVal <= 0 || entryPrice <= 0) return null;
                        const riskedCapital = l.capitalType === "percent" ? (currentBalance * capVal) / 100 : capVal;
                        const units = riskedCapital / entryPrice;
                        const totalProfit = units * profitPerUnit;
                        return (
                          <p className={cn("font-mono font-semibold", totalProfit >= 0 ? "text-profit" : "text-loss")}>
                            {totalProfit >= 0 ? "+" : ""}{currencySymbol}{totalProfit.toFixed(2)}
                          </p>
                        );
                      })()}
                      <p className="text-muted-foreground">
                        {l.capitalAmount || "?"}
                        {l.capitalType === "percent" ? "%" : currencySymbol}
                      </p>
                      <p className={cn(
                        "text-xs font-medium mt-0.5",
                        l.status === "Closed" ? "text-loss" : "text-profit"
                      )}>
                        {l.status}
                      </p>
                    </div>
                  );
                })}
              </div>
              {allocationWarning && (
                <p className="text-xs text-loss mt-2 font-medium">
                  ⚠️ Total capital allocation exceeds 100%
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TakeProfitSection;
