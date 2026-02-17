import { useState } from "react";
import { ChevronDown, ChevronRight, TrendingUp, Coins } from "lucide-react";
import TokenPurchaseSection from "./risk-reward/TokenPurchaseSection";
import ProfitRiskSetup from "./risk-reward/ProfitRiskSetup";
import ProfitRiskResults from "./risk-reward/ProfitRiskResults";
import AssetValueCalculator from "./AssetValueCalculator";
import StakingCalculator from "./StakingCalculator";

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

  const [showProfitRisk, setShowProfitRisk] = useState(false);
  const [showTokenPurchase, setShowTokenPurchase] = useState(false);

  return (
    <div className="space-y-4">
      {/* Profit & Risk Calculator - Collapsible */}
      <button
        onClick={() => setShowProfitRisk(!showProfitRisk)}
        className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group"
      >
        <div className="flex items-center gap-3">
          <TrendingUp className="w-5 h-5 text-primary" />
          <div className="text-left">
            <h3 className="font-semibold text-foreground">Profit & Risk Calculator</h3>
            <p className="text-muted-foreground text-xs mt-0.5">Calculate profit targets or evaluate risk/reward setups</p>
          </div>
        </div>
        {showProfitRisk ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
      </button>

      {showProfitRisk && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pl-1">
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
      )}

      {/* Crypto / Share Purchase - Collapsible */}
      <button
        onClick={() => setShowTokenPurchase(!showTokenPurchase)}
        className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group"
      >
        <div className="flex items-center gap-3">
          <Coins className="w-5 h-5 text-primary" />
          <div className="text-left">
            <h3 className="font-semibold text-foreground">Crypto / Share Purchase</h3>
            <p className="text-muted-foreground text-xs mt-0.5">Know exactly how many tokens / shares to purchase with risked capital</p>
          </div>
        </div>
        {showTokenPurchase ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
      </button>

      {showTokenPurchase && (
        <div className="pl-1">
          <TokenPurchaseSection
            riskCapital={riskCapital}
            setRiskCapital={setRiskCapital}
            tokenPrice={tokenPrice}
            setTokenPrice={setTokenPrice}
          />
        </div>
      )}

      {/* Staking Calculator */}
      <StakingCalculator />

      {/* Current Value of Assets */}
      <AssetValueCalculator />
    </div>
  );
};

export default RiskRewardCalculator;
