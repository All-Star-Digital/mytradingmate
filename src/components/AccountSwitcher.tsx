import { useState } from "react";
import { Plus, Pencil, Trash2, Check, X, ChevronDown } from "lucide-react";
import type { TradingAccount } from "@/hooks/useTradeData";

interface AccountSwitcherProps {
  accounts: TradingAccount[];
  activeAccountId: string | null;
  onSelectAccount: (id: string) => void;
  onAddAccount: (name: string, capital: number) => Promise<void>;
  onRenameAccount: (id: string, name: string) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  currentBalance?: number;
}

const AccountSwitcher = ({
  accounts,
  activeAccountId,
  onSelectAccount,
  onAddAccount,
  onRenameAccount,
  onDeleteAccount,
  currentBalance,
}: AccountSwitcherProps) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCapital, setNewCapital] = useState("10000");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const activeAccount = accounts.find((a) => a.id === activeAccountId);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await onAddAccount(newName.trim(), parseFloat(newCapital) || 10000);
    setNewName("");
    setNewCapital("10000");
    setShowAddForm(false);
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
        <button
          onClick={() => { setShowAddForm(true); setShowDropdown(false); }}
          className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" />
          Add Platform
        </button>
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
                    <p className="text-xs text-muted-foreground font-mono">
                      Capital: ${acc.initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </p>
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

      {/* Add Form */}
      {showAddForm && (
        <div className="mt-3 bg-card border border-primary/20 rounded-lg p-5 glow-primary max-w-md">
          <h3 className="font-semibold text-foreground mb-3 text-sm">Add Trading Platform</h3>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Platform Name</label>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Tasty Trade, Kraken..."
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Initial Capital ($)</label>
              <input
                type="number"
                value={newCapital}
                onChange={(e) => setNewCapital(e.target.value)}
                placeholder="10000"
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <div className="flex gap-2">
              <button onClick={handleAdd} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity">
                Create
              </button>
              <button onClick={() => setShowAddForm(false)} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountSwitcher;
