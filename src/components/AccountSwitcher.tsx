import { useState, useEffect } from "react";
import { Plus, Pencil, Trash2, Check, X, ChevronDown } from "lucide-react";
import type { TradingAccount } from "@/hooks/useTradeData";
import AccountSetupWizard from "@/components/AccountSetupWizard";

interface AccountSwitcherProps {
  accounts: TradingAccount[];
  activeAccountId: string | null;
  onSelectAccount: (id: string) => void;
  onAddAccount: (name: string, capital: number) => Promise<void>;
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
  currentBalance,
  onNavigateToAccountManagement,
  activeTab,
  onSetInitialCapital,
  onSetIsLocked,
  triggerNewAccount,
  onTriggerNewAccountHandled,
}: AccountSwitcherProps) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    if (triggerNewAccount) {
      setShowAddForm(true);
      onTriggerNewAccountHandled?.();
    }
  }, [triggerNewAccount, onTriggerNewAccountHandled]);
  const [editName, setEditName] = useState("");

  const activeAccount = accounts.find((a) => a.id === activeAccountId);

  const handleWizardComplete = async (name: string, capital: number) => {
    await onAddAccount(name, capital);
    // After creating, set initial capital and lock it on the new active account
    onSetInitialCapital?.(capital);
    onSetIsLocked?.(true);
    setShowAddForm(false);
    onNavigateToAccountManagement?.();
  };

  const handleRename = async (id: string) => {
    if (!editName.trim()) return;
    await onRenameAccount(id, editName.trim());
    setEditingId(null);
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-3 flex-wrap">
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-lg text-sm font-medium text-foreground hover:bg-accent transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-primary" />
          {activeAccount?.name || "Select Account"}
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </button>
        {currentBalance !== undefined && (
          <div className="flex items-center gap-2 px-4 py-2 bg-card border border-border rounded-lg">
            <span className="text-xs text-muted-foreground">Current Capital:</span>
            <span className={`text-sm font-bold font-mono ${currentBalance >= 0 ? "text-profit" : "text-loss"}`}>
              ${currentBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
        )}
        {activeTab === "position" && (
          <button
            onClick={() => { setShowAddForm(true); setShowDropdown(false); }}
            className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Add Platform
          </button>
        )}
      </div>

      {/* Dropdown */}
      {showDropdown && (
        <div className="absolute top-full left-0 mt-2 w-72 bg-card border border-border rounded-lg shadow-lg z-50 overflow-hidden">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className={`flex items-center justify-between px-4 py-3 hover:bg-accent transition-colors cursor-pointer ${
                acc.id === activeAccountId ? "bg-primary/5 border-l-2 border-l-primary" : ""
              }`}
            >
              {editingId === acc.id ? (
                <div className="flex items-center gap-2 flex-1">
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleRename(acc.id)}
                    className="flex-1 bg-muted border border-border rounded px-2 py-1 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                    autoFocus
                  />
                  <button onClick={() => handleRename(acc.id)} className="p-1 text-profit hover:bg-profit/10 rounded">
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setEditingId(null)} className="p-1 text-loss hover:bg-loss/10 rounded">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className="flex-1"
                    onClick={() => { onSelectAccount(acc.id); setShowDropdown(false); }}
                  >
                    <p className="text-sm font-medium text-foreground">{acc.name}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditingId(acc.id); setEditName(acc.name); }}
                      className="p-1 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {accounts.length > 1 && (
                      <button
                        onClick={(e) => { e.stopPropagation(); onDeleteAccount(acc.id); }}
                        className="p-1 text-muted-foreground hover:text-loss hover:bg-loss/10 rounded transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      {showAddForm && activeTab === "position" && (
        <div className="mt-3">
          <AccountSetupWizard
            onComplete={handleWizardComplete}
            onCancel={() => setShowAddForm(false)}
          />
        </div>
      )}
    </div>
  );
};

export default AccountSwitcher;
