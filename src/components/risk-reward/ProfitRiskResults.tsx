import ResultCard from "./ResultCard";

type ProfitOption = "A" | "B" | "C";

interface ProfitRiskResultsProps {
  profitOption: ProfitOption;
  ptEntryPrice: string;
  profitPercent: string;
  targetExitPrice: string;
  desiredRR: string;
  riskCapital: string;
  tokenPrice: string;
}

const ProfitRiskResults = ({
  profitOption,
  ptEntryPrice,
  profitPercent,
  targetExitPrice,
  desiredRR,
  riskCapital,
  tokenPrice,
}: ProfitRiskResultsProps) => {
  const ep = parseFloat(ptEntryPrice || "0");
  const hasEntry = ep > 0;
  const tokens = parseFloat(tokenPrice) > 0 ? parseFloat(riskCapital || "0") / parseFloat(tokenPrice) : 0;

  if (profitOption === "C") {
    return <RiskRewardResults ep={ep} hasEntry={hasEntry} desiredRR={desiredRR} tokens={tokens} />;
  }

  return (
    <PercentExitResults
      ep={ep}
      hasEntry={hasEntry}
      profitOption={profitOption}
      profitPercent={profitPercent}
      targetExitPrice={targetExitPrice}
      tokens={tokens}
    />
  );
};

// Option C results
const RiskRewardResults = ({
  ep,
  hasEntry,
  desiredRR,
  tokens,
}: {
  ep: number;
  hasEntry: boolean;
  desiredRR: string;
  tokens: number;
}) => {
  const rrVal = parseFloat(desiredRR || "0");
  const hasRR = rrVal > 0;

  const displayPct = hasRR ? rrVal * 100 : 0;
  const displayExit = hasEntry && hasRR ? ep * (1 + rrVal) : 0;
  const profitPerToken = hasEntry && hasRR ? displayExit - ep : 0;
  const totalProfit = tokens > 0 && profitPerToken > 0 ? tokens * profitPerToken : 0;

  return (
    <>
      <ResultCard
        label="Target Exit Price"
        value={displayExit > 0 ? `$${displayExit.toFixed(6)}` : "—"}
        textClass={displayExit > 0 ? "text-profit" : "text-foreground"}
        borderClass={hasEntry && displayExit > 0 ? "border-profit" : "border-border"}
      />

      <ResultCard
        label="Profit Percentage"
        value={displayPct > 0 ? `+${displayPct.toFixed(2)}%` : "—"}
        textClass={displayPct > 0 ? "text-profit" : "text-foreground"}
      />

      <ResultCard
        label="Profit Per Token"
        value={profitPerToken > 0 ? `+$${profitPerToken.toFixed(6)}` : "—"}
        textClass={profitPerToken > 0 ? "text-profit" : "text-foreground"}
      />

      {tokens > 0 && totalProfit > 0 && (
        <ResultCard
          label={`Total Profit (${tokens.toLocaleString(undefined, { maximumFractionDigits: 2 })} tokens)`}
          value={`+$${totalProfit.toFixed(2)}`}
          textClass="text-profit"
          borderClass="border-profit"
          subtitle="Based on your token purchase above"
        />
      )}
    </>
  );
};

// Option A & B results
const PercentExitResults = ({
  ep,
  hasEntry,
  profitOption,
  profitPercent,
  targetExitPrice,
  tokens,
}: {
  ep: number;
  hasEntry: boolean;
  profitOption: "A" | "B";
  profitPercent: string;
  targetExitPrice: string;
  tokens: number;
}) => {
  const pct = parseFloat(profitPercent || "0");
  const exitP = parseFloat(targetExitPrice || "0");
  const useA = profitOption === "A" && profitPercent !== "" && pct > 0;
  const useB = profitOption === "B" && targetExitPrice !== "" && exitP > 0;

  const displayExit = useA ? ep * (1 + pct / 100) : useB ? exitP : 0;
  const displayPct = useA ? pct : useB && hasEntry ? ((exitP - ep) / ep) * 100 : 0;
  const profitPerToken = hasEntry && displayExit > 0 ? displayExit - ep : 0;
  const isPos = displayPct >= 0;
  const totalProfit = tokens > 0 ? tokens * profitPerToken : 0;

  return (
    <>
      <ResultCard
        label="Target Exit Price"
        value={displayExit > 0 ? `$${displayExit.toFixed(6)}` : "—"}
        textClass={isPos && displayExit > 0 ? "text-profit" : displayExit > 0 ? "text-loss" : "text-foreground"}
        borderClass={hasEntry && displayExit > 0 ? "border-profit glow-primary" : "border-border"}
        size="lg"
      />

      <ResultCard
        label="Profit Percentage"
        value={displayPct !== 0 ? `${displayPct >= 0 ? "+" : ""}${displayPct.toFixed(2)}%` : "—"}
        textClass={isPos && displayPct !== 0 ? "text-profit" : displayPct !== 0 ? "text-loss" : "text-foreground"}
      />

      <ResultCard
        label="Profit Per Token"
        value={profitPerToken !== 0 ? `${profitPerToken >= 0 ? "+" : ""}$${profitPerToken.toFixed(6)}` : "—"}
        textClass={profitPerToken > 0 ? "text-profit" : profitPerToken < 0 ? "text-loss" : "text-foreground"}
      />

      {tokens > 0 && profitPerToken !== 0 && (
        <ResultCard
          label={`Total Profit (${tokens.toLocaleString(undefined, { maximumFractionDigits: 2 })} tokens)`}
          value={`${totalProfit >= 0 ? "+" : ""}$${totalProfit.toFixed(2)}`}
          textClass={totalProfit > 0 ? "text-profit" : "text-loss"}
          borderClass={totalProfit > 0 ? "border-profit" : "border-loss"}
          subtitle="Based on your token purchase above"
        />
      )}
    </>
  );
};

export default ProfitRiskResults;
