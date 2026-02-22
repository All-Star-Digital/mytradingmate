import { useState } from 'react';
import { BudgetProvider } from '@/context/BudgetContext';
import { LayoutDashboard, PieChart, Snowflake, Target, CalendarClock } from 'lucide-react';
import { cn } from '@/lib/utils';
import DashboardTab from '@/components/budget/DashboardTab';
import BudgetTab from '@/components/budget/BudgetTab';
import GoalsTab from '@/components/budget/GoalsTab';
import DebtSnowballTab from '@/components/budget/DebtSnowballTab';
import SubscriptionsTab from '@/components/budget/SubscriptionsTab';
import DataBackup from '@/components/budget/DataBackup';

const tabs = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'budget', label: 'Budget', icon: PieChart },
  { id: 'subscriptions', label: 'Subscriptions', icon: CalendarClock },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'debt', label: 'Debt Snowball', icon: Snowflake },
];

export default function BudgetView() {
  const [activeTab, setActiveTab] = useState('dashboard');

  const renderTab = () => {
    switch (activeTab) {
      case 'dashboard': return <DashboardTab onNavigate={setActiveTab} />;
      case 'budget': return <BudgetTab />;
      case 'subscriptions': return <SubscriptionsTab />;
      case 'goals': return <GoalsTab />;
      case 'debt': return <DebtSnowballTab />;
      default: return <DashboardTab onNavigate={setActiveTab} />;
    }
  };

  return (
    <BudgetProvider>
      <div className="space-y-4">
        {/* Tab Navigation */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-muted/50 rounded-lg p-1 flex-wrap">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
                  activeTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <tab.icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
          <DataBackup />
        </div>

        {/* Tab Content */}
        {renderTab()}
      </div>
    </BudgetProvider>
  );
}
