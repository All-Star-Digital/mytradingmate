import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import DashboardView from "@/components/DashboardView";
import PositionCalculator from "@/components/PositionCalculator";
import RiskRewardCalculator from "@/components/RiskRewardCalculator";
import TradeJournal from "@/components/TradeJournal";

export interface Trade {
  id: number;
  pair: string;
  direction: "Long" | "Short";
  entry: string;
  exit: string;
  pnl: string;
  notes: string;
  date: string;
  time: string;
}

export interface CapitalAdjustment {
  id: number;
  type: "deposit" | "withdrawal";
  amount: number;
  date: string;
}

const Index = () => {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [initialCapital, setInitialCapital] = useState(10000);
  const [capitalAdjustments, setCapitalAdjustments] = useState<CapitalAdjustment[]>([]);
  const [trades, setTrades] = useState<Trade[]>([
    { id: 1, pair: "EUR/USD", direction: "Long", entry: "1.0850", exit: "1.0920", pnl: "+85.00", notes: "Clean breakout above resistance", date: "2026-02-13", time: "09:30" },
    { id: 2, pair: "GBP/JPY", direction: "Short", entry: "188.50", exit: "189.10", pnl: "-42.50", notes: "Stopped out — news event", date: "2026-02-12", time: "14:15" },
  ]);

  const totalPnl = trades.reduce((sum, t) => {
    const val = parseFloat(t.pnl.replace("+", "")) || 0;
    return sum + val;
  }, 0);

  const totalAdjustments = capitalAdjustments.reduce((sum, a) => {
    return sum + (a.type === "deposit" ? a.amount : -a.amount);
  }, 0);

  const currentAccountSize = initialCapital + totalAdjustments + totalPnl;

  const renderView = () => {
    switch (activeTab) {
      case "dashboard": return <DashboardView />;
      case "position":
        return (
          <PositionCalculator
            accountSize={currentAccountSize}
            initialCapital={initialCapital}
            setInitialCapital={setInitialCapital}
            capitalAdjustments={capitalAdjustments}
            setCapitalAdjustments={setCapitalAdjustments}
            totalPnl={totalPnl}
            totalAdjustments={totalAdjustments}
          />
        );
      case "riskreward": return <RiskRewardCalculator />;
      case "journal": return <TradeJournal trades={trades} setTrades={setTrades} />;
      default: return <DashboardView />;
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      <main className="flex-1 p-4 pt-18 lg:p-8 overflow-auto">
        {renderView()}
      </main>
    </div>
  );
};

export default Index;
