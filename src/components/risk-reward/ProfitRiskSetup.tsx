import { TrendingUp } from "lucide-react";
import { INPUT_CLASS } from "./constants";

type ProfitOption = "A" | "B" | "C";

interface ProfitRiskSetupProps {
  ptEntryPrice: string;
  setPtEntryPrice: (v: string) => void;
  profitOption: ProfitOption;
  setProfitOption: (v: ProfitOption) => void;
  profitPercent: string;
  setProfitPercent: (v: string) => void;
  targetExitPrice: string;
  setTargetExitPrice: (v: string) => void;
  desiredRR: string;
  setDesiredRR: (v: string) => void;
}

const optionButtons: { key: ProfitOption; label: string }[] = [
  { key: "A", label: "A — % Gain" },
  { key: "B", label: "B — Exit Price" },
  { key: "C", label: "C — Risk/Reward" },
];

const ProfitRiskSetup = ({
  ptEntryPrice,
  setPtEntryPrice,
  profitOption,
  setProfitOption,
  profitPercent,
  setProfitPercent,
  targetExitPrice,
  setTargetExitPrice,
  desiredRR,
  setDesiredRR,
}: ProfitRiskSetupProps) => {
  const handleOptionSwitch = (opt: ProfitOption) => {
    setProfitOption(opt);
    if (opt === "A") setTargetExitPrice("");
    if (opt === "B") setProfitPercent("");
    if (opt === "C") {
      setProfitPercent("");
      setTargetExitPrice("");
    }
  };

  const rrVal = parseFloat(desiredRR || "0");
  const hasRR = rrVal > 0;

  return (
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
          className={INPUT_CLASS}
        />
      </div>

      <div className="border-t border-border pt-5">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {optionButtons.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => handleOptionSwitch(key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                profitOption === key
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {profitOption === "A" && (
          <div>
            <label className="text-sm text-muted-foreground block mb-1.5">Target Profit (%)</label>
            <input
              type="number"
              value={profitPercent}
              onChange={(e) => {
                setProfitPercent(e.target.value);
                setTargetExitPrice("");
              }}
              placeholder="25"
              className={INPUT_CLASS}
            />
          </div>
        )}

        {profitOption === "B" && (
          <div>
            <label className="text-sm text-muted-foreground block mb-1.5">Target Exit Price ($)</label>
            <input
              type="number"
              value={targetExitPrice}
              onChange={(e) => {
                setTargetExitPrice(e.target.value);
                setProfitPercent("");
              }}
              placeholder="0.625"
              className={INPUT_CLASS}
            />
          </div>
        )}

        {profitOption === "C" && (
          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Desired R:R (1 : ?)</label>
              <input
                type="number"
                value={desiredRR}
                onChange={(e) => setDesiredRR(e.target.value)}
                placeholder="2"
                className={INPUT_CLASS}
              />
            </div>
            {hasRR && (
              <div
                className={`rounded-lg p-4 ${
                  rrVal >= 2 ? "bg-profit/10 border border-profit/30" : "bg-loss/10 border border-loss/30"
                }`}
              >
                <p className={`text-3xl font-bold font-mono ${rrVal >= 2 ? "text-profit" : "text-loss"}`}>
                  1 : {rrVal.toFixed(1)}
                </p>
                <p className={`text-sm mt-1 font-medium ${rrVal >= 2 ? "text-profit" : "text-loss"}`}>
                  {rrVal >= 2 ? "✓ Good trade setup" : "✗ Consider a better entry"}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfitRiskSetup;
