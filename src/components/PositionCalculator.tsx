import { useState } from "react";
import { Calculator, TrendingUp, TrendingDown } from "lucide-react";

interface PositionCalculatorProps {
  accountSize: number;
}

const PositionCalculator = ({ accountSize }: PositionCalculatorProps) => {
  const [riskPercent, setRiskPercent] = useState("1");
  const [entryPrice, setEntryPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");

  const riskAmount = (accountSize * parseFloat(riskPercent || "0")) / 100;
  const priceDiff = Math.abs(parseFloat(entryPrice || "0") - parseFloat(stopLoss || "0"));
  const positionSize = priceDiff > 0 ? riskAmount / priceDiff : 0;

  const isProfit = accountSize >= 10000;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Position Size Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Calculate the perfect position size based on your risk tolerance</p>
      </div>

      {/* Live Account Size Banner */}
      <div className={`border rounded-lg p-4 flex items-center justify-between ${
        isProfit ? "bg-profit/5 border-profit/20" : "bg-loss/5 border-loss/20"
      }`}>
        <div className="flex items-center gap-3">
          {isProfit ? <TrendingUp className="w-5 h-5 text-profit" /> : <TrendingDown className="w-5 h-5 text-loss" />}
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Live Account Size</p>
            <p className={`text-xl font-bold font-mono ${isProfit ? "text-profit" : "text-loss"}`}>
              ${accountSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Auto-updated from Trade Journal</p>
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
            { label: "Stop Loss Price", value: stopLoss, setter: setStopLoss, placeholder: "1.0800" },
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

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Stop Distance</p>
            <p className="text-2xl font-bold font-mono text-foreground">
              {priceDiff > 0 ? priceDiff.toFixed(4) : "—"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">price distance to stop</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PositionCalculator;
