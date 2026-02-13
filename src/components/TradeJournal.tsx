import { Plus, X, Clock } from "lucide-react";
import { useState } from "react";
import type { Trade } from "@/pages/Index";

type TimezoneOption = "America/New_York" | "UTC" | "America/Chicago";

const TIMEZONE_LABELS: Record<TimezoneOption, string> = {
  "America/New_York": "New York (ET)",
  "UTC": "UTC",
  "America/Chicago": "Chicago (CT / CME)",
};

const formatTimeForTz = (isoDate: string, time: string, tz: TimezoneOption): string => {
  if (!isoDate || !time) return "";
  try {
    const dt = new Date(`${isoDate}T${time}:00`);
    return dt.toLocaleTimeString("en-US", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return time;
  }
};

const getNowTime = (): string => {
  const now = new Date();
  return now.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const getNowDate = (): string => {
  return new Date().toISOString().split("T")[0];
};

interface TradeJournalProps {
  trades: Trade[];
  setTrades: React.Dispatch<React.SetStateAction<Trade[]>>;
}

const TradeJournal = ({ trades, setTrades }: TradeJournalProps) => {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ pair: "", direction: "Long" as "Long" | "Short", entry: "", exit: "", pnl: "", notes: "" });
  const [formDate, setFormDate] = useState(getNowDate());
  const [formTime, setFormTime] = useState(getNowTime());
  const [targetPercent, setTargetPercent] = useState("");
  const [timezone, setTimezone] = useState<TimezoneOption>("America/New_York");

  const entryNum = parseFloat(form.entry);
  const calculatedExit = !isNaN(entryNum) && targetPercent
    ? (form.direction === "Long"
      ? entryNum * (1 + parseFloat(targetPercent) / 100)
      : entryNum * (1 - parseFloat(targetPercent) / 100)
    ) : null;

  const addTrade = () => {
    if (!form.pair || !form.entry) return;
    setTrades((prev) => [
      { ...form, id: Date.now(), date: formDate, time: formTime },
      ...prev,
    ]);
    setForm({ pair: "", direction: "Long", entry: "", exit: "", pnl: "", notes: "" });
    setFormDate(getNowDate());
    setFormTime(getNowTime());
    setShowForm(false);
  };

  const deleteTrade = (id: number) => {
    setTrades((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Trade Journal</h2>
          <p className="text-muted-foreground text-sm mt-1">Log and review your trades</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Timezone Selector */}
          <div className="flex items-center gap-1.5 bg-muted border border-border rounded-lg px-3 py-2">
            <Clock className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value as TimezoneOption)}
              className="bg-muted text-sm text-foreground font-bold focus:outline-none cursor-pointer [&>option]:bg-card [&>option]:text-foreground [&>option]:font-bold"
            >
              {Object.entries(TIMEZONE_LABELS).map(([val, label]) => (
                <option key={val} value={val} className="bg-card text-foreground font-bold">{label}</option>
              ))}
            </select>
          </div>
          <button
            onClick={() => { setShowForm(!showForm); setFormDate(getNowDate()); setFormTime(getNowTime()); }}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            New Trade
          </button>
        </div>
      </div>

      {showForm && (
        <div className="bg-card border border-primary/20 rounded-lg p-6 animate-slide-up glow-primary">
          <h3 className="font-semibold text-foreground mb-4">Log Trade</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {/* Date & Time */}
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Date</label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Time ({TIMEZONE_LABELS[timezone]})</label>
              <input
                type="time"
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Pair/Symbol</label>
              <input
                value={form.pair}
                onChange={(e) => setForm({ ...form, pair: e.target.value })}
                placeholder="EUR/USD"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Direction</label>
              <select
                value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value as "Long" | "Short" })}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              >
                <option value="Long">Long</option>
                <option value="Short">Short</option>
              </select>
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Entry</label>
              <input
                value={form.entry}
                onChange={(e) => setForm({ ...form, entry: e.target.value })}
                placeholder="1.0850"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Target Profit (%)</label>
              <input
                type="number"
                value={targetPercent}
                onChange={(e) => setTargetPercent(e.target.value)}
                placeholder="25"
                disabled={!form.entry}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all disabled:opacity-40"
              />
              {calculatedExit !== null && !isNaN(calculatedExit) && (
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="text-xs text-profit font-mono">Exit: {calculatedExit.toFixed(4)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setForm({ ...form, exit: calculatedExit.toFixed(4) });
                      setTargetPercent("");
                    }}
                    className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-medium"
                  >
                    Use
                  </button>
                </div>
              )}
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Exit</label>
              <input
                value={form.exit}
                onChange={(e) => setForm({ ...form, exit: e.target.value })}
                placeholder="1.0920"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">P&L ($)</label>
              <input
                value={form.pnl}
                onChange={(e) => setForm({ ...form, pnl: e.target.value })}
                placeholder="+85.00"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Notes</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Trade notes..."
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
          </div>
          <div className="flex gap-3 mt-4">
            <button
              onClick={addTrade}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Save Trade
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="bg-card border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {["Date & Time", "Pair", "Direction", "Entry", "Exit", "P&L", "Notes", ""].map((h) => (
                  <th key={h} className="text-left text-xs text-muted-foreground uppercase tracking-wider font-medium px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trades.map((trade) => (
                <tr key={trade.id} className="border-b border-border last:border-0 hover:bg-accent/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="text-sm text-foreground font-mono">{trade.date}</div>
                    <div className="text-xs text-muted-foreground font-mono">
                      {formatTimeForTz(trade.date, trade.time, timezone)}
                      <span className="ml-1 text-muted-foreground/60">
                        {timezone === "UTC" ? "UTC" : timezone === "America/New_York" ? "ET" : "CT"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm font-mono font-medium text-foreground">{trade.pair}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                      trade.direction === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                    }`}>
                      {trade.direction}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm font-mono text-muted-foreground">{trade.entry}</td>
                  <td className="px-4 py-3 text-sm font-mono text-muted-foreground">{trade.exit}</td>
                  <td className={`px-4 py-3 text-sm font-mono font-medium ${
                    trade.pnl.startsWith("+") || trade.pnl.startsWith("-") ? (trade.pnl.startsWith("+") ? "text-profit" : "text-loss") : "text-foreground"
                  }`}>
                    ${trade.pnl}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground max-w-[200px] truncate">{trade.notes}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => deleteTrade(trade.id)} className="text-muted-foreground hover:text-loss transition-colors">
                      <X className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {trades.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-muted-foreground text-sm">
                    No trades logged yet. Click "New Trade" to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default TradeJournal;
