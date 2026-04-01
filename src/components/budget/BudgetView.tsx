import { BudgetProvider } from '@/context/BudgetContext';
import DashboardTab from '@/components/budget/DashboardTab';
import BudgetTab from '@/components/budget/BudgetTab';
import GoalsTab from '@/components/budget/GoalsTab';
import DebtSnowballTab from '@/components/budget/DebtSnowballTab';
import SubscriptionsTab from '@/components/budget/SubscriptionsTab';
import BudgetSetupWizard from '@/components/budget/BudgetSetupWizard';
import BudgetMyAccounts from '@/components/budget/BudgetMyAccounts';
import AccountFullView from '@/components/budget/AccountFullView';
import BudgetCalendarTab from '@/components/budget/BudgetCalendarTab';
import FutureExpensesTab from '@/components/budget/FutureExpensesTab';
import BusinessExpensesTab from '@/components/budget/BusinessExpensesTab';

interface BudgetViewProps {
  initialTab?: string;
  autoAddTransaction?: boolean;
  onNavigate?: (tab: string) => void;
}

export default function BudgetView({ initialTab = 'dashboard', autoAddTransaction = false, onNavigate }: BudgetViewProps) {
  const renderTab = () => {
    // Handle account full view: "account-view:ACCOUNT_ID"
    if (initialTab.startsWith('account-view:')) {
      const accountId = initialTab.replace('account-view:', '');
      return <AccountFullView accountId={accountId} onBack={() => onNavigate?.('budget-budget')} />;
    }

    switch (initialTab) {
      case 'setup': return <BudgetSetupWizard onNavigate={onNavigate} />;
      case 'my-accounts': return <BudgetMyAccounts />;
      case 'calendar': return <BudgetCalendarTab />;
      case 'future-expenses': return <FutureExpensesTab />;
      case 'business-expenses': return <BusinessExpensesTab />;
      case 'dashboard': return <DashboardTab onNavigate={(tab) => onNavigate?.(`budget-${tab}`)} />;
      case 'budget': return <BudgetTab autoAddTransaction={autoAddTransaction} onNavigateToAccount={(id) => onNavigate?.(`budget-account-view:${id}`)} />;
      case 'subscriptions': return <SubscriptionsTab />;
      case 'goals': return <GoalsTab />;
      case 'debt': return <DebtSnowballTab />;
      default: return <DashboardTab onNavigate={(tab) => onNavigate?.(`budget-${tab}`)} />;
    }
  };

  return (
    <BudgetProvider>
      {renderTab()}
    </BudgetProvider>
  );
}
