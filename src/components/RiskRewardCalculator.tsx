import { useState, useMemo } from "react";
import { Target, Coins, TrendingUp } from "lucide-react";

const RiskRewardCalculator = () => {
  const [entry, setEntry] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [desiredRR, setDesiredRR] = useState("2");

  const [riskCapital, setRiskCapital] = useState("100");
  const [tokenPrice, setTokenPrice] = useState("");

  // Profit target states
  const [ptEntryPrice, setPtEntryPrice] = useState("");
  const [profitPercent, setProfitPercent] = useState("25");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [profitOption, setProfitOption] = useState<"A" | "B">("A");

  const risk = Math.abs(parseFloat(entry || "0") - parseFloat(stopLoss || "0"));
  const reward = Math.abs(parseFloat(takeProfit || "0") - parseFloat(entry || "0"));
  const ratio = risk > 0 ? reward / risk : 0;
  const minRatio = parseFloat(desiredRR || "2");
  const isGoodRatio = ratio >= minRatio;

  const riskPercent = risk + reward > 0 ? (risk / (risk + reward)) * 100 : 50;
  const rewardPercent = risk + reward > 0 ? (reward / (risk + reward)) * 100 : 50;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Risk/Reward Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Evaluate trade quality before you enter</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            Trade Setup
          </h3>

          {[
            { label: "Entry Price", value: entry, setter: setEntry, placeholder: "1.0850" },
            { label: "Stop Loss", value: stopLoss, setter: setStopLoss, placeholder: "1.0800" },
            { label: "Take Profit", value: takeProfit, setter: setTakeProfit, placeholder: "1.0950" },
          ].map((field) => (
            <div key={field.label}>
              <label className="text-sm text-muted-foreground block mb-1.5">{field.label}</label>
              <input
                type="number"
                value={field.value}
                onChange={(e) => field.setter(e.target.value)}
                placeholder={field.placeholder}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
          ))}

          <div className="border-t border-border pt-4">
            <label className="text-sm text-muted-foreground block mb-1.5">Desired R:R (1 : ?)</label>
            <input
              type="number"
              value={desiredRR}
              onChange={(e) => setDesiredRR(e.target.value)}
              placeholder="2"
              className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className={`bg-card border rounded-lg p-6 ${isGoodRatio && ratio > 0 ? "border-profit glow-primary" : ratio > 0 ? "border-loss glow-loss" : "border-border"}`}>
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Risk : Reward Ratio</p>
            <p className={`text-4xl font-bold font-mono ${isGoodRatio ? "text-profit" : ratio > 0 ? "text-loss" : "text-foreground"}`}>
              {ratio > 0 ? `1 : ${ratio.toFixed(1)}` : "—"}
            </p>
            {ratio > 0 && (
              <p className={`text-sm mt-2 font-medium ${isGoodRatio ? "text-profit" : "text-loss"}`}>
                {isGoodRatio ? "✓ Good trade setup" : "✗ Consider a better entry"}
              </p>
            )}
          </div>

          {/* Visual bar */}
          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3">Visual Breakdown</p>
            <div className="flex rounded-lg overflow-hidden h-8">
              <div
                className="bg-loss/10 border-r border-background flex items-center justify-center transition-all duration-500"
                style={{ width: `${riskPercent}%` }}
              >
                <span className="text-xs font-mono text-loss font-medium">Risk</span>
              </div>
              <div
                className="bg-profit/10 flex items-center justify-center transition-all duration-500"
                style={{ width: `${rewardPercent}%` }}
              >
                <span className="text-xs font-mono text-profit font-medium">Reward</span>
              </div>
            </div>
            <div className="flex justify-between mt-2">
              <span className="text-xs font-mono text-loss">{risk > 0 ? risk.toFixed(4) : "—"}</span>
              <span className="text-xs font-mono text-profit">{reward > 0 ? reward.toFixed(4) : "—"}</span>
            </div>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Quick Assessment</p>
            <div className="space-y-2">
              {[
                { label: `Your Target R:R (1:${minRatio})`, met: ratio >= minRatio },
                { label: "Good R:R (1:3)", met: ratio >= 3 },
                { label: "Excellent R:R (1:4+)", met: ratio >= 4 },
              ].map((check) => (
                <div key={check.label} className="flex items-center gap-2 text-sm">
                  <span className={check.met ? "text-profit" : "text-muted-foreground"}>
                    {check.met ? "●" : "○"}
                  </span>
                  <span className={check.met ? "text-foreground" : "text-muted-foreground"}>{check.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Token Purchase Calculator */}
      <div className="mt-10">
        <h2 className="text-2xl font-bold text-foreground">Token Purchase Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">See how many tokens your risk capital can buy</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Coins className="w-4 h-4 text-primary" />
            Purchase Setup
          </h3>

          {[
            { label: "Risk Capital ($)", value: riskCapital, setter: setRiskCapital, placeholder: "100" },
            { label: "Token Price ($)", value: tokenPrice, setter: setTokenPrice, placeholder: "0.50" },
          ].map((field) => (
            <div key={field.label}>
              <label className="text-sm text-muted-foreground block mb-1.5">{field.label}</label>
              <input
                type="number"
                value={field.value}
                onChange={(e) => field.setter(e.target.value)}
                placeholder={field.placeholder}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="bg-card border border-primary/20 rounded-lg p-6 glow-primary">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Tokens You Can Buy</p>
            <p className="text-4xl font-bold font-mono text-primary">
              {parseFloat(tokenPrice) > 0 ? (parseFloat(riskCapital || "0") / parseFloat(tokenPrice)).toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">tokens</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Cost Per Token</p>
            <p className="text-2xl font-bold font-mono text-foreground">
              {parseFloat(tokenPrice) > 0 ? `$${parseFloat(tokenPrice).toFixed(6)}` : "—"}
            </p>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Total Investment</p>
            <p className="text-2xl font-bold font-mono text-foreground">
              ${parseFloat(riskCapital || "0").toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Profit Target Calculator */}
      <div className="mt-10">
        <h2 className="text-2xl font-bold text-foreground">Profit Target Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Calculate your exit price from a % target, or find the % gain from a target price</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Profit Setup
          </h3>

          <div>
            <label className="text-sm text-muted-foreground block mb-1.5">Entry Price ($)</label>
            <input
              type="number"
              value={ptEntryPrice}
              onChange={(e) => setPtEntryPrice(e.target.value)}
              placeholder="0.50"
              className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
            />
          </div>

          <div className="border-t border-border pt-5">
            <div className="flex items-center gap-2 mb-4">
              <button
                onClick={() => { setProfitOption("A"); setTargetExitPrice(""); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  profitOption === "A"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                Option A — % Gain
              </button>
              <button
                onClick={() => { setProfitOption("B"); setProfitPercent(""); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  profitOption === "B"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                Option B — Exit Price
              </button>
            </div>

            {profitOption === "A" ? (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Target Profit (%)</label>
                <input
                  type="number"
                  value={profitPercent}
                  onChange={(e) => { setProfitPercent(e.target.value); setTargetExitPrice(""); }}
                  placeholder="25"
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
            ) : (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Target Exit Price ($)</label>
                <input
                  type="number"
                  value={targetExitPrice}
                  onChange={(e) => { setTargetExitPrice(e.target.value); setProfitPercent(""); }}
                  placeholder="0.625"
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {(() => {
            const ep = parseFloat(ptEntryPrice || "0");
            const hasEntry = ep > 0;
            const pct = parseFloat(profitPercent || "0");
            const exitP = parseFloat(targetExitPrice || "0");
            const useA = profitPercent !== "" && pct > 0;
            const useB = targetExitPrice !== "" && exitP > 0;

            const displayExit = useA ? ep * (1 + pct / 100) : useB ? exitP : 0;
            const displayPct = useA ? pct : useB && hasEntry ? ((exitP - ep) / ep) * 100 : 0;
            const profitPerToken = hasEntry && displayExit > 0 ? displayExit - ep : 0;
            const isPos = displayPct >= 0;

            const tokens = parseFloat(tokenPrice) > 0 ? parseFloat(riskCapital || "0") / parseFloat(tokenPrice) : 0;
            const totalProfit = tokens > 0 ? tokens * profitPerToken : 0;

            return (
              <>
                <div className={`bg-card border rounded-lg p-6 ${hasEntry && displayExit > 0 ? "border-profit glow-primary" : "border-border"}`}>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Target Exit Price</p>
                  <p className={`text-4xl font-bold font-mono ${isPos && displayExit > 0 ? "text-profit" : displayExit > 0 ? "text-loss" : "text-foreground"}`}>
                    {displayExit > 0 ? `$${displayExit.toFixed(6)}` : "—"}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Profit Percentage</p>
                  <p className={`text-2xl font-bold font-mono ${isPos && displayPct !== 0 ? "text-profit" : displayPct !== 0 ? "text-loss" : "text-foreground"}`}>
                    {displayPct !== 0 ? `${displayPct >= 0 ? "+" : ""}${displayPct.toFixed(2)}%` : "—"}
                  </p>
                </div>

                <div className="bg-card border border-border rounded-lg p-6">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Profit Per Token</p>
                  <p className={`text-2xl font-bold font-mono ${profitPerToken > 0 ? "text-profit" : profitPerToken < 0 ? "text-loss" : "text-foreground"}`}>
                    {profitPerToken !== 0 ? `${profitPerToken >= 0 ? "+" : ""}$${profitPerToken.toFixed(6)}` : "—"}
                  </p>
                </div>

                {tokens > 0 && profitPerToken !== 0 && (
                  <div className={`bg-card border rounded-lg p-6 ${totalProfit > 0 ? "border-profit" : "border-loss"}`}>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                      Total Profit ({tokens.toLocaleString(undefined, { maximumFractionDigits: 2 })} tokens)
                    </p>
                    <p className={`text-2xl font-bold font-mono ${totalProfit > 0 ? "text-profit" : "text-loss"}`}>
                      {totalProfit >= 0 ? "+" : ""}${totalProfit.toFixed(2)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">Based on your token purchase above</p>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default RiskRewardCalculator;
