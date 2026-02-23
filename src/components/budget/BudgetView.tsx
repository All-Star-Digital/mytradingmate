import { BudgetProvider } from '@/context/BudgetContext';
import DashboardTab from '@/components/budget/DashboardTab';
import BudgetTab from '@/components/budget/BudgetTab';
import GoalsTab from '@/components/budget/GoalsTab';
import DebtSnowballTab from '@/components/budget/DebtSnowballTab';
import SubscriptionsTab from '@/components/budget/SubscriptionsTab';
import BudgetSetupWizard from '@/components/budget/BudgetSetupWizard';
import BudgetMyAccounts from '@/components/budget/BudgetMyAccounts';

interface BudgetViewProps {
  initialTab?: string;
  autoAddTransaction?: boolean;
  onNavigate?: (tab: string) => void;
}

export default function BudgetView({ initialTab = 'dashboard', autoAddTransaction = false, onNavigate }: BudgetViewProps) {
  const renderTab = () => {
    switch (initialTab) {
      case 'setup': return <BudgetSetupWizard onNavigate={onNavigate} />;
      case 'my-accounts': return <BudgetMyAccounts />;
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
      {renderTab()}
    </BudgetProvider>
  );
}
