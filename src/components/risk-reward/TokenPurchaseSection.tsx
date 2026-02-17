import { Coins } from "lucide-react";
import { INPUT_CLASS } from "./constants";
import ResultCard from "./ResultCard";

interface TokenPurchaseSectionProps {
  riskCapital: string;
  setRiskCapital: (v: string) => void;
  tokenPrice: string;
  setTokenPrice: (v: string) => void;
}

const TokenPurchaseSection = ({
  riskCapital,
  setRiskCapital,
  tokenPrice,
  setTokenPrice,
}: TokenPurchaseSectionProps) => {
  const fields = [
    { label: "Risk Capital ($)", value: riskCapital, setter: setRiskCapital, placeholder: "100" },
    { label: "Token / Share Price ($)", value: tokenPrice, setter: setTokenPrice, placeholder: "0.50" },
  ];

  const tokenCount = parseFloat(tokenPrice) > 0
    ? (parseFloat(riskCapital || "0") / parseFloat(tokenPrice))
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-card border border-border rounded-lg p-6 space-y-5">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <Coins className="w-4 h-4 text-primary" />
          Token / Share Purchase Setup
        </h3>

        {fields.map((field) => (
          <div key={field.label}>
            <label className="text-sm text-muted-foreground block mb-1.5">{field.label}</label>
            <input
              type="number"
              value={field.value}
              onChange={(e) => field.setter(e.target.value)}
              placeholder={field.placeholder}
              className={INPUT_CLASS}
            />
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <div className="bg-card border border-primary/20 rounded-lg p-6 glow-primary">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Tokens / Shares You Can Buy</p>
          <p className="text-4xl font-bold font-mono text-primary">
            {tokenCount > 0 ? tokenCount.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}
          </p>
          <p className="text-sm text-muted-foreground mt-1">tokens / shares</p>
        </div>

        <ResultCard
          label="Cost Per Token / Share"
          value={parseFloat(tokenPrice) > 0 ? `$${parseFloat(tokenPrice).toFixed(6)}` : "—"}
        />

        <ResultCard
          label="Total Investment"
          value={`$${parseFloat(riskCapital || "0").toFixed(2)}`}
        />
      </div>
    </div>
  );
};

export default TokenPurchaseSection;
