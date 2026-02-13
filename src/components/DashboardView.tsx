import { useMemo, useState, useEffect } from "react";
import { TrendingUp, TrendingDown, DollarSign, Activity, BarChart2, CheckCircle, XCircle, Layers } from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { Trade } from "@/pages/Index";
import type { TradingAccount } from "@/hooks/useTradeData";

// --- Stat Card ---
interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
}

const StatCard = ({ title, value, subtitle, icon: Icon, trend = "neutral" }: StatCardProps) => (
  <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{title}</p>
        <p className={`text-2xl font-bold font-mono mt-1 ${
          trend === "up" ? "text-profit" : trend === "down" ? "text-loss" : "text-foreground"
        }`}>{value}</p>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      <div className={`p-2 rounded-lg ${
        trend === "up" ? "bg-profit/10" : trend === "down" ? "bg-loss/10" : "bg-accent"
      }`}>
        <Icon className={`w-4 h-4 ${
          trend === "up" ? "text-profit" : trend === "down" ? "text-loss" : "text-muted-foreground"
        }`} />
      </div>
    </div>
  </div>
);

// --- Custom Tooltip ---
const CustomTooltip = ({ active, payload, label, suffix = "" }: any) => {
  if (!active || !payload?.length) return null;
  const value = payload[0].value;
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="text-muted-foreground font-medium">{label}</p>
      <p className={`font-mono font-bold ${
        typeof value === "number" && value < 0 ? "text-loss" : "text-profit"
      }`}>
        {suffix === "%" ? `${value}%` : `$${value.toLocaleString()}`}
      </p>
    </div>
  );
};

// --- Helpers ---
const parsePnl = (pnl: string) => parseFloat(pnl.replace("+", "")) || 0;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface TradeWithAccount extends Trade {
  accountId?: string | null;
}

interface AdjustmentWithAccount {
  id: number;
  type: "deposit" | "withdrawal";
  amount: number;
  date: string;
  dbId?: string;
  accountId?: string | null;
}

interface DashboardViewProps {
  accountBalance: number;
  trades: Trade[];
  accounts: TradingAccount[];
  fetchAllAccountsData: () => Promise<TradeWithAccount[]>;
  fetchAllAdjustments: () => Promise<AdjustmentWithAccount[]>;
  onSelectAccount?: (id: string) => void;
}

const DashboardView = ({ accountBalance, trades, accounts, fetchAllAccountsData, fetchAllAdjustments, onSelectAccount }: DashboardViewProps) => {
  const [showAllPlatforms, setShowAllPlatforms] = useState(false);
  const [allTrades, setAllTrades] = useState<TradeWithAccount[]>([]);
  const [allAdjustments, setAllAdjustments] = useState<AdjustmentWithAccount[]>([]);
  const [loadingAll, setLoadingAll] = useState(false);

  useEffect(() => {
    if (showAllPlatforms) {
      setLoadingAll(true);
      Promise.all([fetchAllAccountsData(), fetchAllAdjustments()]).then(([t, a]) => {
        setAllTrades(t);
        setAllAdjustments(a);
        setLoadingAll(false);
      });
    }
  }, [showAllPlatforms, fetchAllAccountsData, fetchAllAdjustments]);
  const [winsDisplay, setWinsDisplay] = useState<"%" | "$">("%");
  const [lossesDisplay, setLossesDisplay] = useState<"%" | "$">("%");
  const [pnlPeriod, setPnlPeriod] = useState<"month" | "ytd">("month");
  const [todayPnlDisplay, setTodayPnlDisplay] = useState<"$" | "%">("$");
  const [periodPnlDisplay, setPeriodPnlDisplay] = useState<"$" | "%">("$");
  const stats = useMemo(() => {
    if (trades.length === 0) {
      return {
        winRate: 0,
        winCount: 0,
        lossCount: 0,
        totalCount: 0,
        totalWinAmount: 0,
        totalLossAmount: 0,
        todayPnl: 0,
        todayCount: 0,
        monthPnl: 0, monthCount: 0, ytdPnl: 0, ytdCount: 0,
        avgRR: 0,
        pnlByMonth: [] as { date: string; pnl: number }[],
        cumulativePnl: [] as { date: string; cumulative: number }[],
        winRateByMonth: [] as { date: string; winRate: number }[],
        recentTrades: [] as Trade[],
      };
    }

    const today = new Date().toISOString().split("T")[0];
    const currentMonth = today.slice(0, 7); // YYYY-MM
    const currentYear = today.slice(0, 4); // YYYY

    let wins = 0;
    let todayPnl = 0;
    let todayCount = 0;
    let monthPnl = 0;
    let monthCount = 0;
    let ytdPnl = 0;
    let ytdCount = 0;
    const monthlyData: Record<string, { total: number; wins: number; count: number }> = {};

    for (const t of trades) {
      const pnl = parsePnl(t.pnl);
      const isWin = pnl > 0;
      if (isWin) wins++;

      if (t.date === today) {
        todayPnl += pnl;
        todayCount++;
      }
      if (t.date.startsWith(currentMonth)) {
        monthPnl += pnl;
        monthCount++;
      }
      if (t.date.startsWith(currentYear)) {
        ytdPnl += pnl;
        ytdCount++;
      }

      // Group by YYYY-MM
      const ym = t.date.slice(0, 7);
      if (!monthlyData[ym]) monthlyData[ym] = { total: 0, wins: 0, count: 0 };
      monthlyData[ym].total += pnl;
      if (isWin) monthlyData[ym].wins++;
      monthlyData[ym].count++;
    }

    const winRate = trades.length > 0 ? (wins / trades.length) * 100 : 0;

    // Build sorted monthly arrays
    const sortedMonths = Object.keys(monthlyData).sort();
    const pnlByMonth = sortedMonths.map((ym) => {
      const monthIdx = parseInt(ym.split("-")[1]) - 1;
      const year = ym.split("-")[0].slice(2);
      return { date: `${MONTHS[monthIdx]} '${year}`, pnl: Math.round(monthlyData[ym].total * 100) / 100 };
    });

    const cumulativePnl = pnlByMonth.reduce<{ date: string; cumulative: number }[]>((acc, item) => {
      const prev = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
      acc.push({ date: item.date, cumulative: Math.round((prev + item.pnl) * 100) / 100 });
      return acc;
    }, []);

    const winRateByMonth = sortedMonths.map((ym) => {
      const monthIdx = parseInt(ym.split("-")[1]) - 1;
      const year = ym.split("-")[0].slice(2);
      const d = monthlyData[ym];
      return { date: `${MONTHS[monthIdx]} '${year}`, winRate: d.count > 0 ? Math.round((d.wins / d.count) * 100) : 0 };
    });

    // Avg win / avg loss ratio
    const winAmounts = trades.filter(t => parsePnl(t.pnl) > 0).map(t => parsePnl(t.pnl));
    const lossAmounts = trades.filter(t => parsePnl(t.pnl) < 0).map(t => Math.abs(parsePnl(t.pnl)));
    const avgWin = winAmounts.length > 0 ? winAmounts.reduce((a, b) => a + b, 0) / winAmounts.length : 0;
    const avgLoss = lossAmounts.length > 0 ? lossAmounts.reduce((a, b) => a + b, 0) / lossAmounts.length : 1;
    const avgRR = avgLoss > 0 ? avgWin / avgLoss : 0;

    const totalWinAmount = winAmounts.length > 0 ? winAmounts.reduce((a, b) => a + b, 0) : 0;
    const totalLossAmount = lossAmounts.length > 0 ? lossAmounts.reduce((a, b) => a + b, 0) : 0;
    const lossCount = trades.filter(t => parsePnl(t.pnl) < 0).length;

    const recentTrades = [...trades].slice(0, 5);

    return { winRate, winCount: wins, lossCount, totalCount: trades.length, totalWinAmount, totalLossAmount, todayPnl, todayCount, monthPnl, monthCount, ytdPnl, ytdCount, avgRR, pnlByMonth, cumulativePnl, winRateByMonth, recentTrades };
  }, [trades]);

  const fmtPnl = (v: number) => `${v >= 0 ? "+" : ""}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Dashboard</h2>
          <p className="text-muted-foreground text-sm mt-1">Your trading overview at a glance</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowAllPlatforms(!showAllPlatforms)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${
              showAllPlatforms
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            <Layers className="w-4 h-4" />
            {showAllPlatforms ? "All Platforms" : "Current Platform"}
          </button>
          {!showAllPlatforms && (
            <div className="bg-card border border-border rounded-lg px-6 py-4 animate-slide-up">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Account Balance</p>
              <p className={`text-3xl font-bold font-mono mt-1 ${accountBalance >= 0 ? "text-profit" : "text-loss"}`}>
                ${accountBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>
          )}
        </div>
      </div>

      {showAllPlatforms ? (
        loadingAll ? (
          <div className="flex items-center justify-center h-64">
            <p className="text-muted-foreground">Loading all platforms...</p>
          </div>
        ) : (
          <AllPlatformsView accounts={accounts} allTrades={allTrades} allAdjustments={allAdjustments} onSelectAccount={(id) => { onSelectAccount?.(id); setShowAllPlatforms(false); }} />
        )
      ) : (
        <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Trades"
          value={trades.length > 0 ? `${stats.totalCount}` : "—"}
          subtitle="All time"
          icon={BarChart2}
          trend="neutral"
        />
        <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Trades Won</p>
                <button
                  onClick={() => setWinsDisplay(winsDisplay === "%" ? "$" : "%")}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  {winsDisplay === "%" ? "%" : "$"}
                </button>
              </div>
              <p className="text-2xl font-bold font-mono mt-1 text-profit">
                {trades.length > 0
                  ? winsDisplay === "%"
                    ? `${stats.winRate.toFixed(1)}%`
                    : fmtPnl(stats.totalWinAmount)
                  : "—"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{stats.winCount} winning trade{stats.winCount !== 1 ? "s" : ""}</p>
            </div>
            <div className="p-2 rounded-lg bg-profit/10">
              <CheckCircle className="w-4 h-4 text-profit" />
            </div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Trades Lost</p>
                <button
                  onClick={() => setLossesDisplay(lossesDisplay === "%" ? "$" : "%")}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  {lossesDisplay === "%" ? "%" : "$"}
                </button>
              </div>
              <p className="text-2xl font-bold font-mono mt-1 text-loss">
                {trades.length > 0
                  ? lossesDisplay === "%"
                    ? `${(100 - stats.winRate).toFixed(1)}%`
                    : `-$${stats.totalLossAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : "—"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">{stats.lossCount} losing trade{stats.lossCount !== 1 ? "s" : ""}</p>
            </div>
            <div className="p-2 rounded-lg bg-loss/10">
              <XCircle className="w-4 h-4 text-loss" />
            </div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Today's P&L</p>
                <button
                  onClick={() => setTodayPnlDisplay(todayPnlDisplay === "$" ? "%" : "$")}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  {todayPnlDisplay}
                </button>
              </div>
              <p className={`text-2xl font-bold font-mono mt-1 ${stats.todayPnl > 0 ? "text-profit" : stats.todayPnl < 0 ? "text-loss" : "text-foreground"}`}>
                {stats.todayCount > 0
                  ? todayPnlDisplay === "$"
                    ? fmtPnl(stats.todayPnl)
                    : `${stats.todayPnl >= 0 ? "+" : ""}${((stats.todayPnl / accountBalance) * 100).toFixed(2)}%`
                  : "—"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {stats.todayCount > 0 ? `${stats.todayCount} trade${stats.todayCount > 1 ? "s" : ""}` : "No trades today"}
              </p>
            </div>
            <div className={`p-2 rounded-lg ${stats.todayPnl > 0 ? "bg-profit/10" : stats.todayPnl < 0 ? "bg-loss/10" : "bg-accent"}`}>
              <DollarSign className={`w-4 h-4 ${stats.todayPnl > 0 ? "text-profit" : stats.todayPnl < 0 ? "text-loss" : "text-muted-foreground"}`} />
            </div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
                  {pnlPeriod === "month" ? "Monthly P&L" : "YTD P&L"}
                </p>
                <button
                  onClick={() => setPnlPeriod(pnlPeriod === "month" ? "ytd" : "month")}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  {pnlPeriod === "month" ? "MTD" : "YTD"}
                </button>
                <button
                  onClick={() => setPeriodPnlDisplay(periodPnlDisplay === "$" ? "%" : "$")}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium"
                >
                  {periodPnlDisplay}
                </button>
              </div>
              {(() => {
                const pnlVal = pnlPeriod === "month" ? stats.monthPnl : stats.ytdPnl;
                const count = pnlPeriod === "month" ? stats.monthCount : stats.ytdCount;
                const periodLabel = pnlPeriod === "month" ? "this month" : "this year";
                return (
                  <>
                    <p className={`text-2xl font-bold font-mono mt-1 ${pnlVal > 0 ? "text-profit" : pnlVal < 0 ? "text-loss" : "text-foreground"}`}>
                      {count > 0
                        ? periodPnlDisplay === "$"
                          ? fmtPnl(pnlVal)
                          : `${pnlVal >= 0 ? "+" : ""}${((pnlVal / accountBalance) * 100).toFixed(2)}%`
                        : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {count > 0 ? `${count} trade${count > 1 ? "s" : ""} ${periodLabel}` : `No trades ${periodLabel}`}
                    </p>
                  </>
                );
              })()}
            </div>
            <div className={`p-2 rounded-lg ${(pnlPeriod === "month" ? stats.monthPnl : stats.ytdPnl) >= 0 ? "bg-profit/10" : "bg-loss/10"}`}>
              {(pnlPeriod === "month" ? stats.monthPnl : stats.ytdPnl) >= 0
                ? <TrendingUp className="w-4 h-4 text-profit" />
                : <TrendingDown className="w-4 h-4 text-loss" />}
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly P&L Bar Chart */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-1">Monthly P&L</h3>
          <p className="text-xs text-muted-foreground mb-4">Profit & loss per month</p>
          <div className="h-56">
            {stats.pnlByMonth.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.pnlByMonth} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                  <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar
                    dataKey="pnl"
                    radius={[4, 4, 0, 0]}
                    fill="currentColor"
                    className="fill-primary"
                    shape={(props: any) => {
                      const { x, y, width, height, payload } = props;
                      const isNeg = payload.pnl < 0;
                      return (
                        <rect x={x} y={y} width={width} height={Math.abs(height)} rx={4} className={isNeg ? "fill-loss" : "fill-profit"} />
                      );
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trade data yet</div>
            )}
          </div>
        </div>

        {/* Cumulative P&L Area Chart */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-1">Cumulative P&L</h3>
          <p className="text-xs text-muted-foreground mb-4">Running total over time</p>
          <div className="h-56">
            {stats.cumulativePnl.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.cumulativePnl} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                  <defs>
                    <linearGradient id="pnlGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--profit))" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="hsl(var(--profit))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                  <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `$${v}`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="cumulative" stroke="hsl(var(--profit))" strokeWidth={2} fill="url(#pnlGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trade data yet</div>
            )}
          </div>
        </div>
      </div>

      {/* Win Rate Chart + Recent Trades */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Win Rate Trend */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-1">Win Rate Trend</h3>
          <p className="text-xs text-muted-foreground mb-4">Monthly win percentage</p>
          <div className="h-56">
            {stats.winRateByMonth.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.winRateByMonth} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                  <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                  <Tooltip content={<CustomTooltip suffix="%" />} />
                  <Line
                    type="monotone"
                    dataKey="winRate"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: "hsl(var(--primary))" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trade data yet</div>
            )}
          </div>
        </div>

        {/* Recent Trades */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-4">Recent Trades</h3>
          <div className="space-y-3">
            {stats.recentTrades.length > 0 ? (
              stats.recentTrades.map((trade) => {
                const pnlVal = parsePnl(trade.pnl);
                return (
                  <div key={trade.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-medium text-foreground">{trade.pair}</span>
                      <span className={`text-xs px-2 py-0.5 rounded ${
                        trade.direction === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                      }`}>{trade.direction}</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-mono text-sm font-medium ${pnlVal >= 0 ? "text-profit" : "text-loss"}`}>
                        {fmtPnl(pnlVal)}
                      </span>
                      <span className="text-xs text-muted-foreground ml-2">{trade.date}</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-muted-foreground text-sm text-center py-8">No trades recorded yet</p>
            )}
          </div>
        </div>
      </div>
      </div>
      )}
    </div>
  );
};

// --- All Platforms Overview ---
interface AllPlatformsViewProps {
  accounts: TradingAccount[];
  allTrades: TradeWithAccount[];
  allAdjustments: AdjustmentWithAccount[];
  onSelectAccount?: (id: string) => void;
}

const AllPlatformsView = ({ accounts, allTrades, allAdjustments, onSelectAccount }: AllPlatformsViewProps) => {
  const fmtPnl = (v: number) => `${v >= 0 ? "+" : ""}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const accountStats = useMemo(() => {
    return accounts.map((account) => {
      const acctTrades = allTrades.filter((t) => t.accountId === account.id);
      const acctAdj = allAdjustments.filter((a) => a.accountId === account.id);

      const totalPnl = acctTrades.reduce((s, t) => s + (parseFloat(t.pnl.replace("+", "")) || 0), 0);
      const totalAdj = acctAdj.reduce((s, a) => s + (a.type === "deposit" ? a.amount : -a.amount), 0);
      const balance = account.initialCapital + totalAdj + totalPnl;

      const wins = acctTrades.filter((t) => (parseFloat(t.pnl.replace("+", "")) || 0) > 0).length;
      const winRate = acctTrades.length > 0 ? (wins / acctTrades.length) * 100 : 0;

      return { account, tradeCount: acctTrades.length, totalPnl, balance, winRate, wins };
    });
  }, [accounts, allTrades, allAdjustments]);

  const totals = useMemo(() => {
    const totalBalance = accountStats.reduce((s, a) => s + a.balance, 0);
    const totalPnl = accountStats.reduce((s, a) => s + a.totalPnl, 0);
    const totalTrades = allTrades.length;
    const totalWins = accountStats.reduce((s, a) => s + a.wins, 0);
    const winRate = totalTrades > 0 ? (totalWins / totalTrades) * 100 : 0;
    return { totalBalance, totalPnl, totalTrades, winRate };
  }, [accountStats, allTrades]);

  return (
    <div className="space-y-6">
      {/* Combined totals */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Total Balance" value={`$${totals.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} subtitle="All platforms" icon={DollarSign} trend={totals.totalBalance >= 0 ? "up" : "down"} />
        <StatCard title="Total P&L" value={fmtPnl(totals.totalPnl)} subtitle="All time" icon={totals.totalPnl >= 0 ? TrendingUp : TrendingDown} trend={totals.totalPnl >= 0 ? "up" : "down"} />
        <StatCard title="Total Trades" value={`${totals.totalTrades}`} subtitle="All platforms" icon={BarChart2} />
        <StatCard title="Overall Win Rate" value={`${totals.winRate.toFixed(1)}%`} subtitle="All platforms" icon={Activity} trend={totals.winRate >= 50 ? "up" : totals.winRate > 0 ? "down" : "neutral"} />
      </div>

      {/* Per-platform cards */}
      <h3 className="text-lg font-semibold text-foreground">Platform Breakdown</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {accountStats.map(({ account, tradeCount, totalPnl, balance, winRate }) => (
          <div key={account.id} onClick={() => onSelectAccount?.(account.id)} className="bg-card border border-border rounded-lg p-5 space-y-3 animate-slide-up cursor-pointer hover:border-primary/50 hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-foreground">{account.name}</h4>
              <span className={`text-xs px-2 py-0.5 rounded font-medium ${totalPnl >= 0 ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"}`}>
                {fmtPnl(totalPnl)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Balance</p>
                <p className={`font-mono font-medium ${balance >= 0 ? "text-profit" : "text-loss"}`}>
                  ${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Initial Capital</p>
                <p className="font-mono font-medium text-foreground">
                  ${account.initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Trades</p>
                <p className="font-mono font-medium text-foreground">{tradeCount}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Win Rate</p>
                <p className={`font-mono font-medium ${winRate >= 50 ? "text-profit" : winRate > 0 ? "text-loss" : "text-foreground"}`}>
                  {tradeCount > 0 ? `${winRate.toFixed(1)}%` : "—"}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DashboardView;
