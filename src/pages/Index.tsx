import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import DashboardView from "@/components/DashboardView";
import PositionCalculator from "@/components/PositionCalculator";
import RiskRewardCalculator from "@/components/RiskRewardCalculator";
import TradeJournal from "@/components/TradeJournal";

const Index = () => {
  const [activeTab, setActiveTab] = useState("dashboard");

  const renderView = () => {
    switch (activeTab) {
      case "dashboard": return <DashboardView />;
      case "position": return <PositionCalculator />;
      case "riskreward": return <RiskRewardCalculator />;
      case "journal": return <TradeJournal />;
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
