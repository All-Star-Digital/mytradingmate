import { useState } from "react";
import { Calculator } from "lucide-react";
import TokenPurchaseSection from "./risk-reward/TokenPurchaseSection";
import ProfitRiskSetup from "./risk-reward/ProfitRiskSetup";
import ProfitRiskResults from "./risk-reward/ProfitRiskResults";

interface RiskRewardCalculatorProps {
  accountSize?: number;
}

const RiskRewardCalculator = ({ accountSize = 0 }: RiskRewardCalculatorProps) => {
  const [riskCapital, setRiskCapital] = useState("100");
  const [tokenPrice, setTokenPrice] = useState("");

  const [ptEntryPrice, setPtEntryPrice] = useState("");
  const [profitPercent, setProfitPercent] = useState("25");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [desiredRR, setDesiredRR] = useState("2");
  const [profitOption, setProfitOption] = useState<"A" | "B" | "C">("A");

  // Parameters state
  const [riskPercent, setRiskPercent] = useState("1");
  const [entryPrice, setEntryPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");

  const riskAmount = (accountSize * parseFloat(riskPercent || "0")) / 100;
  const priceDiff = Math.abs(parseFloat(entryPrice || "0") - parseFloat(stopLoss || "0"));
  const positionSize = priceDiff > 0 ? riskAmount / priceDiff : 0;

  return (
    <div className="space-y-6">
      {/* Parameters Section */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Calculators</h2>
        <p className="text-muted-foreground text-sm mt-1">Tools to calculate position sizes, profit targets and risk/reward setups</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Calculator className="w-4 h-4 text-primary" />
            Parameters
          </h3>
          {[
            { label: "Risk Per Trade (%)", value: riskPercent, setter: setRiskPercent, placeholder: "1" },
            { label: "Entry Price", value: entryPrice, setter: setEntryPrice, placeholder: "1.0850" },
            { label: "Stop Loss", value: stopLoss, setter: setStopLoss, placeholder: "1.0800" },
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
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Position Size</p>
            <p className="text-4xl font-bold font-mono text-primary">
              {positionSize > 0 ? positionSize.toFixed(2) : "—"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">units</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Risk Amount</p>
            <p className="text-2xl font-bold font-mono text-loss">
              ${riskAmount.toFixed(2)}
            </p>
            <p className="text-sm text-muted-foreground mt-1">{riskPercent}% of ${accountSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>
        </div>
      </div>

      {/* Profit & Risk Calculator */}
      <div>
        <h2 className="text-2xl font-bold text-foreground">Profit & Risk Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Calculate profit targets or evaluate risk/reward setups</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProfitRiskSetup
          ptEntryPrice={ptEntryPrice}
          setPtEntryPrice={setPtEntryPrice}
          profitOption={profitOption}
          setProfitOption={setProfitOption}
          profitPercent={profitPercent}
          setProfitPercent={setProfitPercent}
          targetExitPrice={targetExitPrice}
          setTargetExitPrice={setTargetExitPrice}
          desiredRR={desiredRR}
          setDesiredRR={setDesiredRR}
        />

        <div className="space-y-4">
          <ProfitRiskResults
            profitOption={profitOption}
            ptEntryPrice={ptEntryPrice}
            profitPercent={profitPercent}
            targetExitPrice={targetExitPrice}
            desiredRR={desiredRR}
            riskCapital={riskCapital}
            tokenPrice={tokenPrice}
          />
        </div>
      </div>

      <div className="mt-10">
        <h2 className="text-2xl font-bold text-foreground">Crypto Token Purchase</h2>
        <p className="text-muted-foreground text-sm mt-1">Know exactly how many tokens to purchase with risked capital</p>
      </div>

      <TokenPurchaseSection
        riskCapital={riskCapital}
        setRiskCapital={setRiskCapital}
        tokenPrice={tokenPrice}
        setTokenPrice={setTokenPrice}
      />
    </div>
  );
};

export default RiskRewardCalculator;
