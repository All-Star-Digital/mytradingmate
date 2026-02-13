import { Plus, X, Clock, Settings, Trash2 } from "lucide-react";
import { useState, useMemo } from "react";
import type { Trade } from "@/pages/Index";
import type { CategoryTicker } from "@/hooks/useCategoryTickers";

type TimezoneOption = "America/New_York" | "UTC" | "America/Chicago";

const TIMEZONE_LABELS: Record<TimezoneOption, string> = {
  "America/New_York": "New York (ET)",
  "UTC": "UTC",
  "America/Chicago": "Chicago (CT / CME)",
};

const DEFAULT_CATEGORIES = ["All", "Forex", "Crypto", "ETFs", "Stocks", "Options", "Futures"];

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
  addTrade: (trade: Omit<Trade, "id">) => void;
  deleteTrade: (tradeId: number) => void;
  categoryTickers: CategoryTicker[];
  addTicker: (category: string, ticker: string) => Promise<void>;
  removeTicker: (tickerId: string) => Promise<void>;
  getTickersForCategory: (category: string) => CategoryTicker[];
}

const TradeJournal = ({ trades, addTrade, deleteTrade, categoryTickers, addTicker, removeTicker, getTickersForCategory }: TradeJournalProps) => {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ pair: "", direction: "Long" as "Long" | "Short", entry: "", exit: "", pnl: "", notes: "", category: "Forex" });
  const [formDate, setFormDate] = useState(getNowDate());
  const [formTime, setFormTime] = useState(getNowTime());
  const [targetPercent, setTargetPercent] = useState("");
  const [timezone, setTimezone] = useState<TimezoneOption>("America/New_York");
  const [activeCategory, setActiveCategory] = useState("All");
  const [customCategory, setCustomCategory] = useState("");
  const [showTickerManager, setShowTickerManager] = useState(false);
  const [manageCategory, setManageCategory] = useState("Forex");
  const [newTickerInput, setNewTickerInput] = useState("");

  const entryNum = parseFloat(form.entry);
  const calculatedExit = !isNaN(entryNum) && targetPercent
    ? (form.direction === "Long"
      ? entryNum * (1 + parseFloat(targetPercent) / 100)
      : entryNum * (1 - parseFloat(targetPercent) / 100)
    ) : null;

  const allCategories = useMemo(() => {
    const fromTrades = trades.map((t) => t.category).filter(Boolean);
    const merged = new Set([...DEFAULT_CATEGORIES.slice(1), ...fromTrades]);
    return ["All", ...Array.from(merged).sort()];
  }, [trades]);

  const filteredTrades = useMemo(() => {
    if (activeCategory === "All") return trades;
    return trades.filter((t) => t.category === activeCategory);
  }, [trades, activeCategory]);

  // Get tickers for the currently selected form category
  const currentFormCategory = customCategory.trim() || form.category;
  const tickersForFormCategory = getTickersForCategory(currentFormCategory);
  const tickersForManageCategory = getTickersForCategory(manageCategory);

  const handleAddTrade = () => {
    if (!form.pair || !form.entry) return;
    const category = customCategory.trim() || form.category;
    addTrade({ ...form, category, date: formDate, time: formTime });
    setForm({ pair: "", direction: "Long", entry: "", exit: "", pnl: "", notes: "", category: form.category });
    setCustomCategory("");
    setFormDate(getNowDate());
    setFormTime(getNowTime());
    setShowForm(false);
  };

  const handleAddTicker = async () => {
    if (!newTickerInput.trim()) return;
    await addTicker(manageCategory, newTickerInput);
    setNewTickerInput("");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Trade Journal</h2>
          <p className="text-muted-foreground text-sm mt-1">Log and review your trades</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowTickerManager(!showTickerManager)}
            className="flex items-center gap-2 px-3 py-2.5 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors border border-border"
            title="Manage Tickers"
          >
            <Settings className="w-4 h-4" />
            Tickers
          </button>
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

      {/* Ticker Manager */}
      {showTickerManager && (
        <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Manage Tickers by Category</h3>
            <button onClick={() => setShowTickerManager(false)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-3 mb-4">
            <label className="text-sm text-muted-foreground">Category:</label>
            <select
              value={manageCategory}
              onChange={(e) => setManageCategory(e.target.value)}
              className="bg-muted border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 [&>option]:bg-card [&>option]:text-foreground"
            >
              {allCategories.filter((c) => c !== "All").map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 mb-3">
            <input
              value={newTickerInput}
              onChange={(e) => setNewTickerInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddTicker()}
              placeholder="Add ticker (e.g. BTC, AAPL)"
              className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              onClick={handleAddTicker}
              className="px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          {tickersForManageCategory.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {tickersForManageCategory.map((t) => (
                <span key={t.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-muted border border-border rounded-lg text-sm font-mono text-foreground">
                  {t.ticker}
                  <button onClick={() => removeTicker(t.id)} className="text-muted-foreground hover:text-loss transition-colors">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No tickers added for {manageCategory} yet.</p>
          )}
        </div>
      )}

      {/* Category Tabs */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          {allCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent"
              }`}
            >
              {cat}
              {cat !== "All" && (() => {
                const tradeCount = trades.filter((t) => t.category === cat).length;
                const tickerCount = getTickersForCategory(cat).length;
                return (
                  <span className="ml-1.5 opacity-70">
                    ({tradeCount} {tradeCount === 1 ? "trade" : "trades"}{tickerCount > 0 ? ` · ${tickerCount} ${tickerCount === 1 ? "ticker" : "tickers"}` : ""})
                  </span>
                );
              })()}
            </button>
          ))}
        </div>

        {/* Ticker bubbles for active category */}
        {activeCategory !== "All" && (() => {
          const activeTickers = getTickersForCategory(activeCategory);
          return activeTickers.length > 0 ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Tickers:</span>
              {activeTickers.map((t) => (
                <span
                  key={t.id}
                  className="inline-flex items-center px-2.5 py-1 bg-muted border border-border rounded-full text-xs font-mono text-foreground"
                >
                  {t.ticker}
                </span>
              ))}
            </div>
          ) : null;
        })()}
      </div>

      {showForm && (
        <div className="bg-card border border-primary/20 rounded-lg p-6 animate-slide-up glow-primary">
          <h3 className="font-semibold text-foreground mb-4">Log Trade</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {/* Category */}
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Category</label>
              <select
                value={customCategory ? "__custom__" : form.category}
                onChange={(e) => {
                  if (e.target.value === "__custom__") {
                    setCustomCategory("");
                  } else {
                    setCustomCategory("");
                    setForm({ ...form, category: e.target.value, pair: "" });
                  }
                }}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all [&>option]:bg-card [&>option]:text-foreground"
              >
                {DEFAULT_CATEGORIES.slice(1).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
                {allCategories.filter((c) => c !== "All" && !DEFAULT_CATEGORIES.includes(c)).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
                <option value="__custom__">+ Custom...</option>
              </select>
              {(customCategory !== "" || form.category === "__custom__") && (
                <input
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Commodities"
                  className="w-full mt-2 bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  autoFocus
                />
              )}
            </div>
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
            {/* Pair/Symbol - now with dropdown if tickers exist */}
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Pair/Symbol</label>
              {tickersForFormCategory.length > 0 ? (
                <div className="space-y-2">
                  <select
                    value={form.pair}
                    onChange={(e) => setForm({ ...form, pair: e.target.value })}
                    className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all [&>option]:bg-card [&>option]:text-foreground"
                  >
                    <option value="">Select ticker...</option>
                    {tickersForFormCategory.map((t) => (
                      <option key={t.id} value={t.ticker}>{t.ticker}</option>
                    ))}
                    <option value="__manual__">Type manually...</option>
                  </select>
                  {form.pair === "__manual__" && (
                    <input
                      value=""
                      onChange={(e) => setForm({ ...form, pair: e.target.value })}
                      placeholder="EUR/USD, BTC, SPY..."
                      className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                      autoFocus
                    />
                  )}
                </div>
              ) : (
                <input
                  value={form.pair}
                  onChange={(e) => setForm({ ...form, pair: e.target.value })}
                  placeholder="EUR/USD, BTC, SPY..."
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              )}
            </div>
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Direction</label>
              <select
                value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value as "Long" | "Short" })}
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all [&>option]:bg-card [&>option]:text-foreground"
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
              onClick={handleAddTrade}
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
                {["Date & Time", "Category", "Pair", "Direction", "Entry", "Exit", "P&L", "Notes", ""].map((h) => (
                  <th key={h} className="text-left text-xs text-muted-foreground uppercase tracking-wider font-medium px-4 py-3">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredTrades.map((trade) => (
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
                  <td className="px-4 py-3">
                    <span className="text-xs px-2 py-0.5 rounded bg-accent text-muted-foreground font-medium">
                      {trade.category}
                    </span>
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
              {filteredTrades.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-muted-foreground text-sm">
                    {activeCategory === "All"
                      ? 'No trades logged yet. Click "New Trade" to get started.'
                      : `No ${activeCategory} trades yet.`}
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
