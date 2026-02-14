import { useState } from "react";
import TokenPurchaseSection from "./risk-reward/TokenPurchaseSection";
import ProfitRiskSetup from "./risk-reward/ProfitRiskSetup";
import ProfitRiskResults from "./risk-reward/ProfitRiskResults";

const RiskRewardCalculator = () => {
  const [riskCapital, setRiskCapital] = useState("100");
  const [tokenPrice, setTokenPrice] = useState("");

  const [ptEntryPrice, setPtEntryPrice] = useState("");
  const [profitPercent, setProfitPercent] = useState("25");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [desiredRR, setDesiredRR] = useState("2");
  const [profitOption, setProfitOption] = useState<"A" | "B" | "C">("A");

  return (
    <div className="space-y-6">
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
