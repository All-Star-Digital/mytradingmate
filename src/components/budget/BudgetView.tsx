import { BudgetProvider } from '@/context/BudgetContext';
import DashboardTab from '@/components/budget/DashboardTab';
import BudgetTab from '@/components/budget/BudgetTab';
import GoalsTab from '@/components/budget/GoalsTab';
import DebtSnowballTab from '@/components/budget/DebtSnowballTab';
import SubscriptionsTab from '@/components/budget/SubscriptionsTab';
import DataBackup from '@/components/budget/DataBackup';

interface BudgetViewProps {
  initialTab?: string;
  autoAddTransaction?: boolean;
}

export default function BudgetView({ initialTab = 'dashboard', autoAddTransaction = false }: BudgetViewProps) {
  const renderTab = () => {
    switch (initialTab) {
      case 'dashboard': return <DashboardTab />;
      case 'budget': return <BudgetTab autoAddTransaction={autoAddTransaction} />;
      case 'subscriptions': return <SubscriptionsTab />;
      case 'goals': return <GoalsTab />;
      case 'debt': return <DebtSnowballTab />;
      default: return <DashboardTab />;
    }
  };

  return (
    <BudgetProvider>
      <div className="space-y-4">
        <div className="flex justify-end">
          <DataBackup />
        </div>
        {renderTab()}
      </div>
    </BudgetProvider>
  );
}
