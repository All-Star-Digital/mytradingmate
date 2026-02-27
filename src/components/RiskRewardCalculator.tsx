import { useState, ReactNode } from "react";
import AffirmationCard from "./budget/AffirmationCard";
import { ChevronDown, ChevronRight } from "lucide-react";
import TokenPurchaseSection from "./risk-reward/TokenPurchaseSection";
import ProfitRiskSetup from "./risk-reward/ProfitRiskSetup";
import ProfitRiskResults from "./risk-reward/ProfitRiskResults";
import AssetValueCalculator from "./AssetValueCalculator";
import StakingCalculator from "./StakingCalculator";
import CurrencyConverter from "./CurrencyConverter";
import { useWidgetOrder } from "@/hooks/useWidgetOrder";
import { WidgetReorderControls, ReorderToggle } from "./WidgetReorderControls";

import calcProfitRiskImg from "@/assets/calc-profit-risk.jpg";
import calcTokenPurchaseImg from "@/assets/calc-token-purchase.jpg";
import calcCurrencyImg from "@/assets/calc-currency.jpg";

const DEFAULT_ORDER = ["my-quote", "profitRisk", "tokenPurchase", "staking", "assetValue", "currencyConverter"];

interface RiskRewardCalculatorProps {
  accountSize?: number;
  activeAccountCurrency?: string;
}

const RiskRewardCalculator = ({ accountSize = 0, activeAccountCurrency = "USD" }: RiskRewardCalculatorProps) => {
  const [riskCapital, setRiskCapital] = useState("100");
  const [tokenPrice, setTokenPrice] = useState("");

  const [ptEntryPrice, setPtEntryPrice] = useState("");
  const [profitPercent, setProfitPercent] = useState("25");
  const [targetExitPrice, setTargetExitPrice] = useState("");
  const [desiredRR, setDesiredRR] = useState("2");
  const [profitOption, setProfitOption] = useState<"A" | "B" | "C">("A");

  const [showProfitRisk, setShowProfitRisk] = useState(false);
  const [showTokenPurchase, setShowTokenPurchase] = useState(false);
  const [showCurrencyConverter, setShowCurrencyConverter] = useState(false);

  const { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder } = useWidgetOrder("calc-widget-order", DEFAULT_ORDER);

  const widgets: Record<string, ReactNode> = {
    "my-quote": (
      <div key="my-quote" className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
        {isReordering && <div className="flex items-center mb-2"><WidgetReorderControls id="my-quote" isFirst={order[0] === "my-quote"} isLast={order[order.length - 1] === "my-quote"} onMoveUp={moveUp} onMoveDown={moveDown} /><span className="text-xs text-muted-foreground">My Quote</span></div>}
        <AffirmationCard page="calculators" />
      </div>
    ),
    profitRisk: (
      <div key="profitRisk">
        <div className="flex items-center">
          {isReordering && <WidgetReorderControls id="profitRisk" isFirst={order[0] === "profitRisk"} isLast={order[order.length - 1] === "profitRisk"} onMoveUp={moveUp} onMoveDown={moveDown} />}
          <button onClick={() => setShowProfitRisk(!showProfitRisk)} className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group overflow-hidden">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <img src={calcProfitRiskImg} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
              <div className="text-left">
                <h3 className="font-semibold text-foreground">📊 Profit & Risk Calculator</h3>
                <p className="text-muted-foreground text-xs mt-0.5">Calculate profit targets or evaluate risk/reward setups</p>
              </div>
            </div>
            {showProfitRisk ? <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />}
          </button>
        </div>
        {showProfitRisk && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pl-1 mt-4">
            <ProfitRiskSetup ptEntryPrice={ptEntryPrice} setPtEntryPrice={setPtEntryPrice} profitOption={profitOption} setProfitOption={setProfitOption} profitPercent={profitPercent} setProfitPercent={setProfitPercent} targetExitPrice={targetExitPrice} setTargetExitPrice={setTargetExitPrice} desiredRR={desiredRR} setDesiredRR={setDesiredRR} />
            <div className="space-y-4">
              <ProfitRiskResults profitOption={profitOption} ptEntryPrice={ptEntryPrice} profitPercent={profitPercent} targetExitPrice={targetExitPrice} desiredRR={desiredRR} riskCapital={riskCapital} tokenPrice={tokenPrice} />
            </div>
          </div>
        )}
      </div>
    ),
    tokenPurchase: (
      <div key="tokenPurchase">
        <div className="flex items-center">
          {isReordering && <WidgetReorderControls id="tokenPurchase" isFirst={order[0] === "tokenPurchase"} isLast={order[order.length - 1] === "tokenPurchase"} onMoveUp={moveUp} onMoveDown={moveDown} />}
          <button onClick={() => setShowTokenPurchase(!showTokenPurchase)} className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group overflow-hidden">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <img src={calcTokenPurchaseImg} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
              <div className="text-left">
                <h3 className="font-semibold text-foreground">🪙 Crypto / Share Purchase</h3>
                <p className="text-muted-foreground text-xs mt-0.5">Know exactly how many tokens / shares to purchase with risked capital</p>
              </div>
            </div>
            {showTokenPurchase ? <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />}
          </button>
        </div>
        {showTokenPurchase && (
          <div className="pl-1 mt-4">
            <TokenPurchaseSection riskCapital={riskCapital} setRiskCapital={setRiskCapital} tokenPrice={tokenPrice} setTokenPrice={setTokenPrice} defaultCurrency={activeAccountCurrency} />
          </div>
        )}
      </div>
    ),
    staking: (
      <div key="staking">
        <div className="flex items-center">
          {isReordering && <WidgetReorderControls id="staking" isFirst={order[0] === "staking"} isLast={order[order.length - 1] === "staking"} onMoveUp={moveUp} onMoveDown={moveDown} />}
          <div className="flex-1"><StakingCalculator /></div>
        </div>
      </div>
    ),
    assetValue: (
      <div key="assetValue">
        <div className="flex items-center">
          {isReordering && <WidgetReorderControls id="assetValue" isFirst={order[0] === "assetValue"} isLast={order[order.length - 1] === "assetValue"} onMoveUp={moveUp} onMoveDown={moveDown} />}
          <div className="flex-1"><AssetValueCalculator /></div>
        </div>
      </div>
    ),
    currencyConverter: (
      <div key="currencyConverter">
        <div className="flex items-center">
          {isReordering && <WidgetReorderControls id="currencyConverter" isFirst={order[0] === "currencyConverter"} isLast={order[order.length - 1] === "currencyConverter"} onMoveUp={moveUp} onMoveDown={moveDown} />}
          <button onClick={() => setShowCurrencyConverter(!showCurrencyConverter)} className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group overflow-hidden">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <img src={calcCurrencyImg} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
              <div className="text-left">
                <h3 className="font-semibold text-foreground">💱 Currency Converter</h3>
                <p className="text-muted-foreground text-xs mt-0.5">Convert between currencies with live and historical exchange rates</p>
              </div>
            </div>
            {showCurrencyConverter ? <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />}
          </button>
        </div>
        {showCurrencyConverter && (
          <div className="pl-1 mt-4">
            <CurrencyConverter defaultFrom={activeAccountCurrency} defaultTo={activeAccountCurrency === "USD" ? "AUD" : "USD"} />
          </div>
        )}
      </div>
    ),
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ReorderToggle isReordering={isReordering} onToggle={() => setIsReordering(!isReordering)} onReset={resetOrder} />
      </div>
      {order.map(id => widgets[id])}
    </div>
  );
};

export default RiskRewardCalculator;
