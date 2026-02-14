import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, Plus, Minus, Wallet, Lock, Unlock, Pencil, Trash2, Check, X, ChevronDown, ChevronRight } from "lucide-react";
import type { CapitalAdjustment } from "@/pages/Index";

interface PositionCalculatorProps {
  accountSize: number;
  initialCapital: number;
  setInitialCapital: (val: number) => void;
  capitalAdjustments: CapitalAdjustment[];
  addCapitalAdjustment: (type: "deposit" | "withdrawal", amount: number) => void;
  updateCapitalAdjustment: (adjId: number, type: "deposit" | "withdrawal", amount: number) => void;
  deleteCapitalAdjustment: (adjId: number) => void;
  totalPnl: number;
  totalAdjustments: number;
  isLocked: boolean;
  setIsLocked: (locked: boolean) => void;
}

const PositionCalculator = ({
  accountSize,
  initialCapital,
  setInitialCapital,
  capitalAdjustments,
  addCapitalAdjustment,
  updateCapitalAdjustment,
  deleteCapitalAdjustment,
  totalPnl,
  totalAdjustments,
  isLocked,
  setIsLocked,
}: PositionCalculatorProps) => {
  const [capitalInput, setCapitalInput] = useState("");
  const [initialInput, setInitialInput] = useState(initialCapital.toString());
  const [hasSetInitial, setHasSetInitial] = useState(initialCapital > 0);

  // Sync local state when active account changes
  useEffect(() => {
    setInitialInput(initialCapital.toString());
    setHasSetInitial(initialCapital > 0);
  }, [initialCapital]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editType, setEditType] = useState<"deposit" | "withdrawal">("deposit");
  const [editAmount, setEditAmount] = useState("");
  const [showCapitalMgmt, setShowCapitalMgmt] = useState(false);
  const [capitalAction, setCapitalAction] = useState<"deposit" | "withdrawal" | null>(null);

  const isProfit = accountSize >= initialCapital;

  const handleSetInitial = () => {
    const val = parseFloat(initialInput);
    if (!isNaN(val) && val > 0) {
      setInitialCapital(val);
      setHasSetInitial(true);
      setIsLocked(true);
    }
  };

  const handleAdjustment = () => {
    if (!capitalAction) return;
    const amount = parseFloat(capitalInput);
    if (isNaN(amount) || amount <= 0) return;
    addCapitalAdjustment(capitalAction, amount);
    setCapitalInput("");
    setCapitalAction(null);
  };

  const startEdit = (adj: CapitalAdjustment) => {
    setEditingId(adj.id);
    setEditType(adj.type);
    setEditAmount(adj.amount.toString());
  };

  const saveEdit = () => {
    if (editingId === null) return;
    const amount = parseFloat(editAmount);
    if (isNaN(amount) || amount <= 0) return;
    updateCapitalAdjustment(editingId, editType, amount);
    setEditingId(null);
  };

  const cancelEdit = () => setEditingId(null);

  const formatDateTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Account Management</h2>
        <p className="text-muted-foreground text-sm mt-1">Manage your trading capital, deposits and withdrawals</p>
      </div>

      {/* Live Account Size Banner - moved to top */}
      <div className={`border rounded-lg p-5 ${
        isProfit ? "bg-profit/5 border-profit/20" : "bg-loss/5 border-loss/20"
      }`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            {isProfit ? <TrendingUp className="w-5 h-5 text-profit" /> : <TrendingDown className="w-5 h-5 text-loss" />}
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Live Account Size</p>
              <p className={`text-2xl font-bold font-mono ${isProfit ? "text-profit" : "text-loss"}`}>
                ${accountSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="bg-background/50 rounded-lg p-2">
            <p className="text-[10px] text-muted-foreground uppercase">Initial</p>
            <p className="font-mono text-sm font-medium text-foreground">${initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
          </div>
          <div className="bg-background/50 rounded-lg p-2">
            <p className="text-[10px] text-muted-foreground uppercase">Deposits/Withdrawals</p>
            <p className={`font-mono text-sm font-medium ${totalAdjustments >= 0 ? "text-profit" : "text-loss"}`}>
              {totalAdjustments >= 0 ? "+" : ""}${totalAdjustments.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
          </div>
          <div className="bg-background/50 rounded-lg p-2">
            <p className="text-[10px] text-muted-foreground uppercase">Trade P&L</p>
            <p className={`font-mono text-sm font-medium ${totalPnl >= 0 ? "text-profit" : "text-loss"}`}>
              {totalPnl >= 0 ? "+" : ""}${totalPnl.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      </div>

      {/* Set Initial Capital */}
      <div className={`bg-card border-2 rounded-lg p-6 ${isLocked ? "border-profit/30" : "border-primary/30 glow-primary"}`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
            <h3 className="font-semibold text-foreground">Set Initial Capital</h3>
          </div>
          {isLocked && (
            <button
              onClick={() => setIsLocked(false)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded border border-border hover:border-primary/50"
            >
              <Unlock className="w-3 h-3" />
              Unlock to Edit
            </button>
          )}
        </div>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-sm text-muted-foreground block mb-1.5">Starting Account Balance ($)</label>
            <input
              type="number"
              value={initialInput}
              onChange={(e) => setInitialInput(e.target.value)}
              placeholder="10000"
              disabled={isLocked}
              className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            />
          </div>
          {!isLocked ? (
            <button
              onClick={handleSetInitial}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              {hasSetInitial ? "Update & Lock" : "Set & Lock"}
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-5 py-2.5 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium whitespace-nowrap">
              <Lock className="w-3.5 h-3.5" />
              Locked
            </div>
          )}
        </div>
        {hasSetInitial && (
          <p className={`text-xs mt-2 font-mono ${isLocked ? "text-profit" : "text-muted-foreground"}`}>
            {isLocked ? "🔒" : "🔓"} Initial capital set to ${initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
        )}
      </div>

      {/* Capital Management - Collapsible Dropdown */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <button
          onClick={() => setShowCapitalMgmt(!showCapitalMgmt)}
          className="w-full flex items-center justify-between px-6 py-4 hover:bg-muted/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Wallet className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-foreground">Capital Management</h3>
          </div>
          {showCapitalMgmt ? <ChevronDown className="w-5 h-5 text-muted-foreground" /> : <ChevronRight className="w-5 h-5 text-muted-foreground" />}
        </button>

        {showCapitalMgmt && (
          <div className="px-6 pb-6 space-y-4">
            {/* Action selection prompt */}
            {!capitalAction && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">What would you like to do?</p>
                <div className="flex gap-3">
                  <button
                    onClick={() => setCapitalAction("deposit")}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium hover:bg-profit/20 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Add Capital
                  </button>
                  <button
                    onClick={() => setCapitalAction("withdrawal")}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-loss/10 text-loss border border-loss/20 rounded-lg text-sm font-medium hover:bg-loss/20 transition-colors"
                  >
                    <Minus className="w-4 h-4" />
                    Withdraw Capital
                  </button>
                </div>
              </div>
            )}

            {/* Amount input after selection */}
            {capitalAction && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-foreground capitalize">
                    {capitalAction === "deposit" ? "➕ Adding Capital" : "➖ Withdrawing Capital"}
                  </p>
                  <button
                    onClick={() => setCapitalAction(null)}
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                  >
                    ← Back
                  </button>
                </div>
                <div className="flex gap-3 items-end">
                  <div className="flex-1">
                    <label className="text-sm text-muted-foreground block mb-1.5">Amount ($)</label>
                    <input
                      type="number"
                      value={capitalInput}
                      onChange={(e) => setCapitalInput(e.target.value)}
                      placeholder="1000"
                      className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                    />
                  </div>
                  <button
                    onClick={handleAdjustment}
                    className={`flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      capitalAction === "deposit"
                        ? "bg-profit/10 text-profit border border-profit/20 hover:bg-profit/20"
                        : "bg-loss/10 text-loss border border-loss/20 hover:bg-loss/20"
                    }`}
                  >
                    {capitalAction === "deposit" ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                    Confirm
                  </button>
                </div>
              </div>
            )}

            {/* Adjustment history with date/time */}
            {capitalAdjustments.length > 0 && (
              <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto border-t border-border pt-3">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">History</p>
                {capitalAdjustments.map((adj) => (
                  <div key={adj.id} className="flex items-center justify-between text-xs py-1.5 border-b border-border last:border-0">
                    {editingId === adj.id ? (
                      <>
                        <div className="flex items-center gap-2">
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value as "deposit" | "withdrawal")}
                            className="bg-muted border border-border rounded px-1.5 py-1 text-xs text-foreground"
                          >
                            <option value="deposit">Deposit</option>
                            <option value="withdrawal">Withdrawal</option>
                          </select>
                          <input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="w-24 bg-muted border border-border rounded px-2 py-1 text-xs font-mono text-foreground"
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={saveEdit} className="p-1 rounded hover:bg-profit/10 text-profit transition-colors">
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={cancelEdit} className="p-1 rounded hover:bg-loss/10 text-loss transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          {adj.type === "deposit" ? (
                            <Plus className="w-3 h-3 text-profit" />
                          ) : (
                            <Minus className="w-3 h-3 text-loss" />
                          )}
                          <span className="text-muted-foreground capitalize">{adj.type}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`font-mono font-medium ${adj.type === "deposit" ? "text-profit" : "text-loss"}`}>
                            {adj.type === "deposit" ? "+" : "-"}${adj.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                          <span className="text-muted-foreground text-[10px]">{formatDateTime(adj.date)}</span>
                          <button onClick={() => startEdit(adj)} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors">
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button onClick={() => deleteCapitalAdjustment(adj.id)} className="p-1 rounded hover:bg-loss/10 text-muted-foreground hover:text-loss transition-colors">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PositionCalculator;
