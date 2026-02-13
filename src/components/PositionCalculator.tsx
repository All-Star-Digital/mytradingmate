import { useState } from "react";
import { Calculator, TrendingUp, TrendingDown, Plus, Minus, Wallet, Lock, Unlock, Pencil, Trash2, Check, X } from "lucide-react";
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
  const [riskPercent, setRiskPercent] = useState("1");
  const [entryPrice, setEntryPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [capitalInput, setCapitalInput] = useState("");
  const [initialInput, setInitialInput] = useState(initialCapital.toString());
  const [hasSetInitial, setHasSetInitial] = useState(initialCapital > 0);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editType, setEditType] = useState<"deposit" | "withdrawal">("deposit");
  const [editAmount, setEditAmount] = useState("");

  const riskAmount = (accountSize * parseFloat(riskPercent || "0")) / 100;
  const priceDiff = Math.abs(parseFloat(entryPrice || "0") - parseFloat(stopLoss || "0"));
  const positionSize = priceDiff > 0 ? riskAmount / priceDiff : 0;

  const isProfit = accountSize >= initialCapital;

  const handleSetInitial = () => {
    const val = parseFloat(initialInput);
    if (!isNaN(val) && val > 0) {
      setInitialCapital(val);
      setHasSetInitial(true);
      setIsLocked(true);
    }
  };

  const handleAdjustment = (type: "deposit" | "withdrawal") => {
    const amount = parseFloat(capitalInput);
    if (isNaN(amount) || amount <= 0) return;
    addCapitalAdjustment(type, amount);
    setCapitalInput("");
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Position Size Calculator</h2>
        <p className="text-muted-foreground text-sm mt-1">Calculate the perfect position size based on your risk tolerance</p>
      </div>

      {/* Step 1: Initial Capital */}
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

      {/* Add / Withdraw Capital */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Wallet className="w-4 h-4 text-primary" />
          <h3 className="font-semibold text-foreground">Capital Management</h3>
        </div>
        <div className="flex gap-3 items-end flex-wrap">
          <div className="flex-1 min-w-[180px]">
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
            onClick={() => handleAdjustment("deposit")}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-profit/10 text-profit border border-profit/20 rounded-lg text-sm font-medium hover:bg-profit/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Capital
          </button>
          <button
            onClick={() => handleAdjustment("withdrawal")}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-loss/10 text-loss border border-loss/20 rounded-lg text-sm font-medium hover:bg-loss/20 transition-colors"
          >
            <Minus className="w-4 h-4" />
            Withdraw
          </button>
        </div>

        {capitalAdjustments.length > 0 && (
          <div className="mt-4 space-y-1.5 max-h-40 overflow-y-auto">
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
                      <span className="text-muted-foreground">{adj.date}</span>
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

      {/* Live Account Size Banner */}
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

      {/* Position Sizing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card border border-border rounded-lg p-6 space-y-5">
          <h3 className="font-semibold text-foreground flex items-center gap-2">
            <Calculator className="w-4 h-4 text-primary" />
            Parameters
          </h3>

          {[
            { label: "Risk Per Trade (%)", value: riskPercent, setter: setRiskPercent, placeholder: "1" },
            { label: "Entry Price", value: entryPrice, setter: setEntryPrice, placeholder: "1.0850" },
            { label: "Stop Loss Price", value: stopLoss, setter: setStopLoss, placeholder: "1.0800" },
          ].map((field) => (
            <div key={field.label}>
              <label className="text-sm text-muted-foreground block mb-1.5">{field.label}</label>
              <input
                type="number"
                value={field.value}
                onChange={(e) => field.setter(e.target.value)}
                placeholder={field.placeholder}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="bg-card border border-primary/20 rounded-lg p-6 glow-primary">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Position Size</p>
            <p className="text-4xl font-bold font-mono text-primary">
              {positionSize > 0 ? positionSize.toFixed(2) : "—"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">units</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Risk Amount</p>
            <p className="text-2xl font-bold font-mono text-loss">
              ${riskAmount.toFixed(2)}
            </p>
            <p className="text-sm text-muted-foreground mt-1">{riskPercent}% of ${accountSize.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          </div>

          <div className="bg-card border border-border rounded-lg p-6">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Stop Distance</p>
            <p className="text-2xl font-bold font-mono text-foreground">
              {priceDiff > 0 ? priceDiff.toFixed(4) : "—"}
            </p>
            <p className="text-sm text-muted-foreground mt-1">price distance to stop</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PositionCalculator;
