import { useState, useEffect } from "react";
import type { TradingAccount } from "@/hooks/useTradeData";
import AccountSetupWizard from "@/components/AccountSetupWizard";
import type { AccountSetupData } from "@/components/AccountSetupWizard";

interface AccountSwitcherProps {
  accounts: TradingAccount[];
  activeAccountId: string | null;
  onSelectAccount: (id: string) => void;
  onAddAccount: (data: AccountSetupData) => Promise<void>;
  onSetInitialCapital?: (val: number) => void;
  onSetIsLocked?: (locked: boolean) => void;
  onRenameAccount: (id: string, name: string) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  currentBalance?: number;
  onNavigateToAccountManagement?: () => void;
  activeTab?: string;
  triggerNewAccount?: boolean;
  onTriggerNewAccountHandled?: () => void;
}

const AccountSwitcher = ({
  accounts,
  activeAccountId,
  onSelectAccount,
  onAddAccount,
  onRenameAccount,
  onDeleteAccount,
  onNavigateToAccountManagement,
  activeTab,
  onSetInitialCapital,
  onSetIsLocked,
  triggerNewAccount,
  onTriggerNewAccountHandled,
}: AccountSwitcherProps) => {
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (triggerNewAccount) {
      setShowAddForm(true);
      onTriggerNewAccountHandled?.();
    }
  }, [triggerNewAccount, onTriggerNewAccountHandled]);

  const handleWizardComplete = async (data: AccountSetupData) => {
    await onAddAccount(data);
    onSetInitialCapital?.(data.initialCapital);
    onSetIsLocked?.(true);
    setShowAddForm(false);
    onNavigateToAccountManagement?.();
  };

  return (
    <div>
      {false && (
        <div className="flex items-center gap-2 flex-wrap">
          {accounts.map((acc) => (
            <button
              key={acc.id}
              onClick={() => onSelectAccount(acc.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
                acc.id === activeAccountId
                  ? "bg-primary/10 border-primary/30 text-primary"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
              {acc.name}
            </button>
          ))}
        </div>
      )}

      {activeTab === "position" && (
        <div className="mt-3">
          <AccountSetupWizard
            onComplete={handleWizardComplete}
            onCancel={() => setShowAddForm(false)}
            activeAccountId={activeAccountId}
          />
        </div>
      )}
    </div>
  );
};

export default AccountSwitcher;
