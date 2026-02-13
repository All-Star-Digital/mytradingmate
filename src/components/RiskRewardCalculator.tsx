import { useState } from "react";
import { Coins, TrendingUp } from "lucide-react";

const RiskRewardCalculator = () => {
  const [riskCapital, setRiskCapital] = useState("100");
  const [tokenPrice, setTokenPrice] = useState("");

  // Profit target / R:R states
  const [ptEntryPrice, setPtEntryPrice] = useState("");
  const [profitPercent, setProfitPercent] = useState("25");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [desiredRR, setDesiredRR] = useState("2");
  const [profitOption, setProfitOption] = useState<"A" | "B" | "C">("A");

  const inputClass = "w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Risk/Reward Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Evaluate trade quality before you enter</p>
      </div>

      {/* Token Purchase Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Coins className="w-4 h-4 text-primary" />
            Token Purchase Setup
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
                className={inputClass}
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

      {/* Profit Target & R:R Calculator — merged */}
      <div className="mt-10">
        <h2 className="text-2xl font-bold text-foreground">Profit & Risk Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Calculate profit targets or evaluate risk/reward setups</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Setup
          </h3>

          <div>
            <label className="text-sm text-muted-foreground block mb-1.5">Entry Price ($)</label>
            <input
              type="number"
              value={ptEntryPrice}
              onChange={(e) => setPtEntryPrice(e.target.value)}
              placeholder="0.50"
              className={inputClass}
            />
          </div>

          <div className="border-t border-border pt-5">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <button
                onClick={() => { setProfitOption("A"); setTargetExitPrice(""); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  profitOption === "A" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                A — % Gain
              </button>
              <button
                onClick={() => { setProfitOption("B"); setProfitPercent(""); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  profitOption === "B" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                B — Exit Price
              </button>
              <button
                onClick={() => { setProfitOption("C"); setProfitPercent(""); setTargetExitPrice(""); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  profitOption === "C" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                C — Risk/Reward
              </button>
            </div>

            {profitOption === "A" && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Target Profit (%)</label>
                <input
                  type="number"
                  value={profitPercent}
                  onChange={(e) => { setProfitPercent(e.target.value); setTargetExitPrice(""); }}
                  placeholder="25"
                  className={inputClass}
                />
              </div>
            )}

            {profitOption === "B" && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Target Exit Price ($)</label>
                <input
                  type="number"
                  value={targetExitPrice}
                  onChange={(e) => { setTargetExitPrice(e.target.value); setProfitPercent(""); }}
                  placeholder="0.625"
                  className={inputClass}
                />
              </div>
            )}

            {profitOption === "C" && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Desired R:R (1 : ?)</label>
                <input type="number" value={desiredRR} onChange={(e) => setDesiredRR(e.target.value)} placeholder="2" className={inputClass} />
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {profitOption === "C" ? (
            (() => {
              const rrVal = parseFloat(desiredRR || "0");
              const hasRR = rrVal > 0;
              const ep = parseFloat(ptEntryPrice || "0");
              const hasEntry = ep > 0;
              const tokens = parseFloat(tokenPrice) > 0 ? parseFloat(riskCapital || "0") / parseFloat(tokenPrice) : 0;

              // Derive exit price directly from R:R ratio: reward = risk * R:R
              // For simplicity, risk = entry price (100% loss), so exit = entry * (1 + R:R)
              const displayPct = hasRR ? rrVal * 100 : 0;
              const displayExit = hasEntry && hasRR ? ep * (1 + rrVal) : 0;
              const profitPerToken = hasEntry && hasRR ? displayExit - ep : 0;
              const totalProfit = tokens > 0 && profitPerToken > 0 ? tokens * profitPerToken : 0;

              const rrRiskPct = hasRR ? (1 / (1 + rrVal)) * 100 : 50;
              const rrRewardPct = hasRR ? (rrVal / (1 + rrVal)) * 100 : 50;

              return (
                <>
                  <div className={`bg-card border rounded-lg p-6 ${hasRR ? (rrVal >= 2 ? "border-profit glow-primary" : "border-loss glow-loss") : "border-border"}`}>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Risk : Reward Ratio</p>
                    <p className={`text-4xl font-bold font-mono ${hasRR ? (rrVal >= 2 ? "text-profit" : "text-loss") : "text-foreground"}`}>
                      {hasRR ? `1 : ${rrVal.toFixed(1)}` : "—"}
                    </p>
                    {hasRR && (
                      <p className={`text-sm mt-2 font-medium ${rrVal >= 2 ? "text-profit" : "text-loss"}`}>
                        {rrVal >= 2 ? "✓ Good trade setup" : "✗ Consider a better entry"}
                      </p>
                    )}
                  </div>

                  <div className={`bg-card border rounded-lg p-6 ${hasEntry && displayExit > 0 ? "border-profit" : "border-border"}`}>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Target Exit Price</p>
                    <p className={`text-2xl font-bold font-mono ${displayExit > 0 ? "text-profit" : "text-foreground"}`}>
                      {displayExit > 0 ? `$${displayExit.toFixed(6)}` : "—"}
                    </p>
                  </div>

                  <div className="bg-card border border-border rounded-lg p-6">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Profit Percentage</p>
                    <p className={`text-2xl font-bold font-mono ${displayPct > 0 ? "text-profit" : "text-foreground"}`}>
                      {displayPct > 0 ? `+${displayPct.toFixed(2)}%` : "—"}
                    </p>
                  </div>

                  <div className="bg-card border border-border rounded-lg p-6">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Profit Per Token</p>
                    <p className={`text-2xl font-bold font-mono ${profitPerToken > 0 ? "text-profit" : "text-foreground"}`}>
                      {profitPerToken > 0 ? `+$${profitPerToken.toFixed(6)}` : "—"}
                    </p>
                  </div>

                  {tokens > 0 && totalProfit > 0 && (
                    <div className="bg-card border border-profit rounded-lg p-6">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                        Total Profit ({tokens.toLocaleString(undefined, { maximumFractionDigits: 2 })} tokens)
                      </p>
                      <p className="text-2xl font-bold font-mono text-profit">
                        +${totalProfit.toFixed(2)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">Based on your token purchase above</p>
                    </div>
                  )}

                  <div className="bg-card border border-border rounded-lg p-6">
                    <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3">Visual Breakdown</p>
                    <div className="flex rounded-lg overflow-hidden h-8">
                      <div className="bg-loss/10 border-r border-background flex items-center justify-center transition-all duration-500" style={{ width: `${rrRiskPct}%` }}>
                        <span className="text-xs font-mono text-loss font-medium">Risk</span>
                      </div>
                      <div className="bg-profit/10 flex items-center justify-center transition-all duration-500" style={{ width: `${rrRewardPct}%` }}>
                        <span className="text-xs font-mono text-profit font-medium">Reward</span>
                      </div>
                    </div>
                    <div className="flex justify-between mt-2">
                      <span className="text-xs font-mono text-loss">1</span>
                      <span className="text-xs font-mono text-profit">{hasRR ? rrVal.toFixed(1) : "—"}</span>
                    </div>
                  </div>
                </>
              );
            })()
          ) : (
            (() => {
              const ep = parseFloat(ptEntryPrice || "0");
              const hasEntry = ep > 0;
              const pct = parseFloat(profitPercent || "0");
              const exitP = parseFloat(targetExitPrice || "0");
              const useA = profitOption === "A" && profitPercent !== "" && pct > 0;
              const useB = profitOption === "B" && targetExitPrice !== "" && exitP > 0;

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
            })()
          )}
        </div>
      </div>
    </div>
  );
};

export default RiskRewardCalculator;
