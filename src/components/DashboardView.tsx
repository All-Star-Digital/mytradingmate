import { useMemo, useState, useEffect } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useBalanceVisibility } from "@/context/BalanceVisibilityContext";
import { TrendingUp, TrendingDown, DollarSign, Activity, BarChart2, CheckCircle, XCircle, Layers } from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import type { Trade } from "@/pages/Index";
import type { TradingAccount } from "@/hooks/useTradeData";
import { getCurrencySymbol } from "@/lib/currencyUtils";
import { useWidgetOrder } from "@/hooks/useWidgetOrder";
import { WidgetReorderControls, ReorderToggle } from "@/components/WidgetReorderControls";
import AffirmationCard from "@/components/budget/AffirmationCard";

// --- Stat Card ---
interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
}

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
  hidden?: boolean;
}

const StatCard = ({ title, value, subtitle, icon: Icon, trend = "neutral", hidden = false }: StatCardProps) => (
  <div className="bg-card border border-border rounded-lg p-4 animate-slide-up overflow-hidden">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{hidden ? "••••••" : title}</p>
        <p className={`text-xl lg:text-2xl font-bold font-mono mt-1 truncate transition-opacity duration-300 ${
          hidden ? "text-muted-foreground" : trend === "up" ? "text-profit" : trend === "down" ? "text-loss" : "text-foreground"
        }`}>{hidden ? "••••••" : value}</p>
        {subtitle && <p className={`text-xs text-muted-foreground mt-1 transition-opacity duration-300 ${hidden ? "opacity-0" : "opacity-100"}`}>{hidden ? "" : subtitle}</p>}
      </div>
      <div className={`p-2 rounded-lg shrink-0 ${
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
const CustomTooltip = ({ active, payload, label, suffix = "", currencySymbol = "$" }: any) => {
  if (!active || !payload?.length) return null;
  const value = payload[0].value;
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-xs">
      <p className="text-muted-foreground font-medium">{label}</p>
      <p className={`font-mono font-bold ${
        typeof value === "number" && value < 0 ? "text-loss" : "text-profit"
      }`}>
        {suffix === "%" ? `${value}%` : `${currencySymbol}${Math.abs(value).toLocaleString()}`}
      </p>
    </div>
  );
};

// --- Helpers ---
const parsePnl = (pnl: string) => parseFloat(pnl.replace(/[^0-9.\-]/g, "")) || 0;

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

interface CapitalAdjustmentSimple {
  type: "deposit" | "withdrawal";
  amount: number;
}

interface DashboardViewProps {
  accountBalance: number;
  trades: Trade[];
  accounts: TradingAccount[];
  capitalAdjustments: CapitalAdjustmentSimple[];
  fetchAllAccountsData: () => Promise<TradeWithAccount[]>;
  fetchAllAdjustments: () => Promise<AdjustmentWithAccount[]>;
  onSelectAccount?: (id: string) => void;
  activeAccountId?: string | null;
  onNavigateToJournal?: () => void;
  defaultCurrency?: string;
}

// --- Shared stats computation ---
function computeStats(trades: Trade[]) {
  // Closed trades for win/loss stats
  const countableTrades = trades.filter(t => {
    if (t.tradeStatus) {
      return t.tradeStatus === "Closed - Win" || t.tradeStatus === "Closed - Loss";
    }
    return true;
  });

  // Open trades (not closed)
  const openTrades = trades.filter(t => t.tradeStatus && t.tradeStatus !== "Closed - Win" && t.tradeStatus !== "Closed - Loss");
  const totalAllTrades = trades.length;
  const openCount = openTrades.length;

  if (trades.length === 0) {
    return {
      winRate: 0, winCount: 0, lossCount: 0, totalCount: 0, openCount: 0,
      totalWinAmount: 0, totalLossAmount: 0,
      avgWinAmount: 0, avgLossAmount: 0,
      todayPnl: 0, todayCount: 0,
      monthPnl: 0, monthCount: 0, ytdPnl: 0, ytdCount: 0,
      avgRR: 0,
      pnlByMonth: [] as { date: string; pnl: number }[],
      cumulativePnl: [] as { date: string; cumulative: number }[],
      winRateByMonth: [] as { date: string; winRate: number }[],
      recentTrades: [] as Trade[],
    };
  }

  const today = new Date().toISOString().split("T")[0];
  const currentMonth = today.slice(0, 7);
  const currentYear = today.slice(0, 4);

  let wins = 0, todayPnl = 0, todayCount = 0, monthPnl = 0, monthCount = 0, ytdPnl = 0, ytdCount = 0;
  const monthlyData: Record<string, { total: number; wins: number; count: number }> = {};

  // Calculate P&L periods from ALL trades (including open)
  for (const t of trades) {
    let pnl: number;

    if (t.tradeStatus === "Closed - Win") {
      pnl = t.isOption ? (parseFloat(t.maxProfit || "0") || 0) : parsePnl(t.pnl);
      if (pnl <= 0) pnl = Math.abs(pnl);
    } else if (t.tradeStatus === "Closed - Loss") {
      pnl = t.isOption ? -(Math.abs(parseFloat(t.maxLoss || "0") || 0)) : parsePnl(t.pnl);
      if (pnl > 0) pnl = -pnl;
    } else {
      pnl = parsePnl(t.pnl);
    }

    if (t.date === today) { todayPnl += pnl; todayCount++; }
    if (t.date.startsWith(currentMonth)) { monthPnl += pnl; monthCount++; }
    if (t.date.startsWith(currentYear)) { ytdPnl += pnl; ytdCount++; }

    // Accumulate monthly data for charts (all trades)
    const ym = t.date.slice(0, 7);
    if (!monthlyData[ym]) monthlyData[ym] = { total: 0, wins: 0, count: 0 };
    monthlyData[ym].total += pnl;
    monthlyData[ym].count++;
  }

  // Win/loss stats from closed trades only
  for (const t of countableTrades) {
    let pnl: number;
    let isWin: boolean;

    if (t.tradeStatus === "Closed - Win") {
      isWin = true;
      pnl = t.isOption ? (parseFloat(t.maxProfit || "0") || 0) : parsePnl(t.pnl);
      if (pnl <= 0) pnl = Math.abs(pnl);
    } else if (t.tradeStatus === "Closed - Loss") {
      isWin = false;
      pnl = t.isOption ? -(Math.abs(parseFloat(t.maxLoss || "0") || 0)) : parsePnl(t.pnl);
      if (pnl > 0) pnl = -pnl;
    } else {
      pnl = parsePnl(t.pnl);
      isWin = pnl > 0;
    }

    if (isWin) {
      wins++;
      const ym = t.date.slice(0, 7);
      if (monthlyData[ym]) monthlyData[ym].wins++;
    }
  }

  const winRate = countableTrades.length > 0 ? (wins / countableTrades.length) * 100 : 0;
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

  const getPnlForTrade = (t: Trade) => {
    if (t.isOption) {
      const isWin = t.tradeStatus === "Closed - Win";
      return isWin ? (parseFloat(t.maxProfit || "0") || 0) : -(Math.abs(parseFloat(t.maxLoss || "0") || 0));
    }
    return parsePnl(t.pnl);
  };

  const winAmounts = countableTrades.filter(t => getPnlForTrade(t) > 0).map(t => getPnlForTrade(t));
  const lossAmounts = countableTrades.filter(t => getPnlForTrade(t) < 0).map(t => Math.abs(getPnlForTrade(t)));
  const avgWin = winAmounts.length > 0 ? winAmounts.reduce((a, b) => a + b, 0) / winAmounts.length : 0;
  const avgLoss = lossAmounts.length > 0 ? lossAmounts.reduce((a, b) => a + b, 0) / lossAmounts.length : 1;
  const avgRR = avgLoss > 0 ? avgWin / avgLoss : 0;
  const totalWinAmount = winAmounts.length > 0 ? winAmounts.reduce((a, b) => a + b, 0) : 0;
  const totalLossAmount = lossAmounts.length > 0 ? lossAmounts.reduce((a, b) => a + b, 0) : 0;
  const lossCount = countableTrades.filter(t => getPnlForTrade(t) < 0).length;

  // Recent trades: show ALL trades (including open, purchases, swaps)
  const recentTrades = [...trades].sort((a, b) => b.date.localeCompare(a.date) || (b.time || "").localeCompare(a.time || "")).slice(0, 5);

  const avgWinAmount = winAmounts.length > 0 ? winAmounts.reduce((a, b) => a + b, 0) / winAmounts.length : 0;
  const avgLossAmount = lossAmounts.length > 0 ? lossAmounts.reduce((a, b) => a + b, 0) / lossAmounts.length : 0;

  return { winRate, winCount: wins, lossCount, totalCount: totalAllTrades, openCount, totalWinAmount, totalLossAmount, avgWinAmount, avgLossAmount, todayPnl, todayCount, monthPnl, monthCount, ytdPnl, ytdCount, avgRR, pnlByMonth, cumulativePnl, winRateByMonth, recentTrades };
}

const TRADING_DASH_SECTIONS = ['my-quote', 'stat-cards', 'capital-flow', 'open-positions', 'staking-summary', 'charts-pnl', 'charts-winrate'];

function useQuoteHidden() {
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem('dashboard-quote-hidden') === 'true'; } catch { return false; }
  });
  const toggle = () => {
    setHidden(prev => {
      const next = !prev;
      localStorage.setItem('dashboard-quote-hidden', String(next));
      return next;
    });
  };
  return { quoteHidden: hidden, toggleQuoteHidden: toggle };
}

interface FullDashboardContentProps {
  stats: ReturnType<typeof computeStats>;
  balanceForPercent: number;
  subtitleSuffix?: string;
  totalDeposits?: number;
  totalWithdrawals?: number;
  currencySymbol?: string;
  trades?: Trade[];
  onNavigateToJournal?: () => void;
  balanceHidden?: boolean;
}

const FullDashboardContent = ({ stats, balanceForPercent, subtitleSuffix = "", totalDeposits = 0, totalWithdrawals = 0, currencySymbol = "$", trades = [], onNavigateToJournal, balanceHidden = false }: FullDashboardContentProps) => {
  const { order, isReordering, setIsReordering, moveUp, moveDown, resetOrder } = useWidgetOrder('trading-dashboard-widget-order', TRADING_DASH_SECTIONS);
  const { quoteHidden, toggleQuoteHidden } = useQuoteHidden();
  const [winsDisplay, setWinsDisplay] = useState<"%" | "$">("%");
  const [lossesDisplay, setLossesDisplay] = useState<"%" | "$">("%");
  const [pnlPeriod, setPnlPeriod] = useState<"month" | "ytd">("month");
  const [todayPnlDisplay, setTodayPnlDisplay] = useState<"$" | "%">("$");
  const [periodPnlDisplay, setPeriodPnlDisplay] = useState<"$" | "%">("$");
  const fmtPnl = (v: number) => `${v >= 0 ? "+" : ""}${currencySymbol}${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const sub = subtitleSuffix ? ` ${subtitleSuffix}` : "";

  const openTrades = (trades || []).filter(t => t.tradeStatus && t.tradeStatus !== "Closed - Win" && t.tradeStatus !== "Closed - Loss");
  const stakingTrades = (trades || []).filter(t => t.isStaking && t.category === "Crypto");

  const renderSection = (sectionId: string, idx: number) => {
    const reorderHandle = isReordering ? (
      <WidgetReorderControls id={sectionId} isFirst={idx === 0} isLast={idx === order.length - 1} onMoveUp={moveUp} onMoveDown={moveDown} />
    ) : null;

    switch (sectionId) {
      case 'my-quote':
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">My Quote</span></div>}
            <div className="relative">
              <button
                onClick={toggleQuoteHidden}
                className="absolute top-2 right-2 z-10 p-1.5 rounded-md bg-background/80 backdrop-blur-sm border border-border hover:bg-accent transition-colors"
                title={quoteHidden ? "Show quote" : "Hide quote"}
              >
                {quoteHidden ? <Eye className="w-3.5 h-3.5 text-muted-foreground" /> : <EyeOff className="w-3.5 h-3.5 text-muted-foreground" />}
              </button>
              {quoteHidden ? (
                <div className="bg-card border border-border rounded-lg p-4 flex items-center justify-center min-h-[60px]">
                  <span className="text-sm text-muted-foreground italic">Quote hidden</span>
                </div>
              ) : (
                <AffirmationCard page="trading-dashboard" />
              )}
            </div>
          </div>
        );
      case 'stat-cards':
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">Performance Stats</span></div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <StatCard title="Total Trades" value={stats.totalCount > 0 ? `${stats.totalCount}` : "—"} subtitle={stats.openCount > 0 ? `${stats.openCount} open · ${stats.totalCount - stats.openCount} closed${sub}` : `All time${sub}`} icon={BarChart2} trend="neutral" hidden={balanceHidden} />
              <div className={`bg-card border border-border rounded-lg p-4 animate-slide-up overflow-hidden transition-opacity duration-300`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{balanceHidden ? "••••••" : "Trades Won"}</p>
                      {!balanceHidden && <button onClick={() => setWinsDisplay(winsDisplay === "%" ? "$" : "%")} className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium shrink-0">{winsDisplay === "%" ? "%" : "$"}</button>}
                    </div>
                    <p className="text-xl lg:text-2xl font-bold font-mono mt-1 text-profit truncate">
                      {balanceHidden ? "••••••" : stats.totalCount > 0 ? winsDisplay === "%" ? `${stats.winRate.toFixed(1)}%` : fmtPnl(stats.totalWinAmount) : "—"}
                    </p>
                    <p className={`text-xs text-muted-foreground mt-1 transition-opacity duration-300 ${balanceHidden ? "opacity-0" : "opacity-100"}`}>{balanceHidden ? "" : `${stats.winCount} winning trade${stats.winCount !== 1 ? "s" : ""}`}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-profit/10 shrink-0"><CheckCircle className="w-4 h-4 text-profit" /></div>
                </div>
              </div>
              <div className={`bg-card border border-border rounded-lg p-4 animate-slide-up overflow-hidden transition-opacity duration-300`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{balanceHidden ? "••••••" : "Trades Lost"}</p>
                      {!balanceHidden && <button onClick={() => setLossesDisplay(lossesDisplay === "%" ? "$" : "%")} className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium shrink-0">{lossesDisplay === "%" ? "%" : "$"}</button>}
                    </div>
                    <p className="text-xl lg:text-2xl font-bold font-mono mt-1 text-loss truncate">
                      {balanceHidden ? "••••••" : stats.totalCount > 0 ? lossesDisplay === "%" ? `${(100 - stats.winRate).toFixed(1)}%` : `-${currencySymbol}${stats.totalLossAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
                    </p>
                    <p className={`text-xs text-muted-foreground mt-1 transition-opacity duration-300 ${balanceHidden ? "opacity-0" : "opacity-100"}`}>{balanceHidden ? "" : `${stats.lossCount} losing trade${stats.lossCount !== 1 ? "s" : ""}`}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-loss/10 shrink-0"><XCircle className="w-4 h-4 text-loss" /></div>
                </div>
              </div>
              <div className="bg-card border border-border rounded-lg p-4 animate-slide-up overflow-hidden">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{balanceHidden ? "••••••" : "Today's P&L"}</p>
                      {!balanceHidden && <button onClick={() => setTodayPnlDisplay(todayPnlDisplay === "$" ? "%" : "$")} className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium shrink-0">{todayPnlDisplay}</button>}
                    </div>
                    <p className={`text-xl lg:text-2xl font-bold font-mono mt-1 truncate ${balanceHidden ? "text-muted-foreground" : stats.todayPnl > 0 ? "text-profit" : stats.todayPnl < 0 ? "text-loss" : "text-foreground"}`}>
                      {balanceHidden ? "••••••" : stats.todayCount > 0 ? todayPnlDisplay === "$" ? fmtPnl(stats.todayPnl) : `${stats.todayPnl >= 0 ? "+" : ""}${((stats.todayPnl / balanceForPercent) * 100).toFixed(2)}%` : "—"}
                    </p>
                    <p className={`text-xs text-muted-foreground mt-1 transition-opacity duration-300 ${balanceHidden ? "opacity-0" : "opacity-100"}`}>{balanceHidden ? "" : stats.todayCount > 0 ? `${stats.todayCount} trade${stats.todayCount > 1 ? "s" : ""}` : "No trades today"}</p>
                  </div>
                  <div className={`p-2 rounded-lg shrink-0 ${stats.todayPnl > 0 ? "bg-profit/10" : stats.todayPnl < 0 ? "bg-loss/10" : "bg-accent"}`}>
                    <DollarSign className={`w-4 h-4 ${stats.todayPnl > 0 ? "text-profit" : stats.todayPnl < 0 ? "text-loss" : "text-muted-foreground"}`} />
                  </div>
                </div>
              </div>
              <div className="bg-card border border-border rounded-lg p-4 animate-slide-up overflow-hidden sm:col-span-2 lg:col-span-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium whitespace-nowrap">{balanceHidden ? "••••••" : pnlPeriod === "month" ? "Monthly P&L" : "YTD P&L"}</p>
                      {!balanceHidden && <>
                        <button onClick={() => setPnlPeriod(pnlPeriod === "month" ? "ytd" : "month")} className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium shrink-0">{pnlPeriod === "month" ? "MTD" : "YTD"}</button>
                        <button onClick={() => setPeriodPnlDisplay(periodPnlDisplay === "$" ? "%" : "$")} className="text-[10px] px-1.5 py-0.5 rounded bg-accent text-muted-foreground hover:text-foreground transition-colors font-medium shrink-0">{periodPnlDisplay}</button>
                      </>}
                    </div>
                    {balanceHidden ? (
                      <p className="text-xl lg:text-2xl font-bold font-mono mt-1 truncate text-muted-foreground">••••••</p>
                    ) : (() => {
                      const pnlVal = pnlPeriod === "month" ? stats.monthPnl : stats.ytdPnl;
                      const count = pnlPeriod === "month" ? stats.monthCount : stats.ytdCount;
                      const periodLabel = pnlPeriod === "month" ? "this month" : "this year";
                      return (
                        <>
                          <p className={`text-xl lg:text-2xl font-bold font-mono mt-1 truncate ${pnlVal > 0 ? "text-profit" : pnlVal < 0 ? "text-loss" : "text-foreground"}`}>
                            {count > 0 ? periodPnlDisplay === "$" ? fmtPnl(pnlVal) : `${pnlVal >= 0 ? "+" : ""}${((pnlVal / balanceForPercent) * 100).toFixed(2)}%` : "—"}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">{count > 0 ? `${count} trade${count > 1 ? "s" : ""} ${periodLabel}` : `No trades ${periodLabel}`}</p>
                        </>
                      );
                    })()}
                  </div>
                  <div className={`p-2 rounded-lg shrink-0 ${(pnlPeriod === "month" ? stats.monthPnl : stats.ytdPnl) >= 0 ? "bg-profit/10" : "bg-loss/10"}`}>
                    {(pnlPeriod === "month" ? stats.monthPnl : stats.ytdPnl) >= 0 ? <TrendingUp className="w-4 h-4 text-profit" /> : <TrendingDown className="w-4 h-4 text-loss" />}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'capital-flow':
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">Capital Flow & Averages</span></div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard title="Total Deposits" value={totalDeposits > 0 ? `+${currencySymbol}${totalDeposits.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"} subtitle={`Capital added${sub}`} icon={TrendingUp} trend={totalDeposits > 0 ? "up" : "neutral"} hidden={balanceHidden} />
              <StatCard title="Total Withdrawals" value={totalWithdrawals > 0 ? `-${currencySymbol}${totalWithdrawals.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"} subtitle={`Capital removed${sub}`} icon={TrendingDown} trend={totalWithdrawals > 0 ? "down" : "neutral"} hidden={balanceHidden} />
              <StatCard title="Avg Profit" value={stats.avgWinAmount > 0 ? `+${currencySymbol}${stats.avgWinAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"} subtitle={`Per winning trade${sub}`} icon={TrendingUp} trend={stats.avgWinAmount > 0 ? "up" : "neutral"} hidden={balanceHidden} />
              <StatCard title="Avg Loss" value={stats.avgLossAmount > 0 ? `-${currencySymbol}${stats.avgLossAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"} subtitle={`Per losing trade${sub}`} icon={TrendingDown} trend={stats.avgLossAmount > 0 ? "down" : "neutral"} hidden={balanceHidden} />
            </div>
          </div>
        );

      case 'open-positions': {
        if (openTrades.length === 0 || balanceHidden) return null;
        const totalUnrealizedPnl = openTrades.reduce((s, t) => s + parsePnl(t.pnl), 0);
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">Open Positions</span></div>}
            <div className="bg-card border border-border rounded-lg p-6 animate-slide-up">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-primary" />
                  <h3 className="font-semibold text-foreground">Open Positions</h3>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{openTrades.length}</span>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Unrealized P&L</p>
                  <p className={`font-mono font-bold text-sm ${totalUnrealizedPnl >= 0 ? "text-profit" : "text-loss"}`}>
                    {totalUnrealizedPnl >= 0 ? "+" : ""}{currencySymbol}{Math.abs(totalUnrealizedPnl).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
              <div className="space-y-2">
                {openTrades.map((trade) => {
                  const pnlVal = parsePnl(trade.pnl);
                  const isHolding = trade.tradeStatus === "Holding";
                  return (
                    <div key={trade.id} onClick={onNavigateToJournal} className="flex items-center justify-between py-2.5 px-3 rounded-lg bg-muted/40 border border-border/50 hover:border-border transition-colors cursor-pointer hover:bg-muted/60">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-sm font-medium text-foreground">{trade.pair}</span>
                        <span className={`text-xs px-2 py-0.5 rounded font-medium uppercase ${trade.direction === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"}`}>{trade.direction}</span>
                        {isHolding ? (
                          <span className="text-xs px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 font-medium animate-pulse">💰 Holding</span>
                        ) : (
                          <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">Open</span>
                        )}
                        {trade.category && <span className="text-[10px] text-muted-foreground">{trade.category}</span>}
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        {trade.entry && (
                          <div>
                            <p className="text-[10px] text-muted-foreground">Entry</p>
                            <p className="font-mono text-xs text-foreground">{trade.entry}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-[10px] text-muted-foreground">P&L</p>
                          <p className={`font-mono text-sm font-medium ${pnlVal >= 0 ? "text-profit" : "text-loss"}`}>
                            {pnlVal >= 0 ? "+" : ""}{currencySymbol}{Math.abs(pnlVal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground">{trade.date}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      }

      case 'staking-summary': {
        if (stakingTrades.length === 0 || balanceHidden) return null;
        const totalStaked = stakingTrades.length;
        const fullStaked = stakingTrades.filter(t => t.stakingType === "full").length;
        const partialStaked = stakingTrades.filter(t => t.stakingType === "partial").length;
        const avgApr = stakingTrades.reduce((s, t) => s + (parseFloat(t.stakingApr || "0") || 0), 0) / totalStaked;
        const totalDollarReturns = stakingTrades.filter(t => t.stakingReturnsType === "dollar").reduce((s, t) => s + (parseFloat(t.stakingReturns || "0") || 0), 0);
        const tokenReturns = stakingTrades.filter(t => t.stakingReturnsType === "token").reduce((s, t) => s + (parseFloat(t.stakingReturns || "0") || 0), 0);
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">Staking Summary</span></div>}
            <div className="bg-card border border-border rounded-lg p-6 animate-slide-up">
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">🥩</span>
                <h3 className="font-semibold text-foreground">Staking Summary</h3>
                <span className="text-xs text-muted-foreground ml-1">(Crypto positions{sub ? ` · ${sub.trim()}` : ""})</span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                <div className="bg-accent/30 rounded-lg p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Positions Staking</p>
                  <p className="text-2xl font-bold font-mono mt-1 text-foreground">{totalStaked}</p>
                  <p className="text-xs text-muted-foreground mt-1">{fullStaked} full · {partialStaked} partial</p>
                </div>
                <div className="bg-accent/30 rounded-lg p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Avg APR</p>
                  <p className="text-2xl font-bold font-mono mt-1 text-primary">{avgApr.toFixed(1)}%</p>
                  <p className="text-xs text-muted-foreground mt-1">Annual rate</p>
                </div>
                <div className="bg-accent/30 rounded-lg p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Dollar Returns</p>
                  <p className="text-2xl font-bold font-mono mt-1 text-profit">
                    {totalDollarReturns > 0 ? `+${currencySymbol}${totalDollarReturns.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Earned from staking</p>
                </div>
                <div className="bg-accent/30 rounded-lg p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Token Returns</p>
                  <p className="text-2xl font-bold font-mono mt-1 text-primary">
                    {tokenReturns > 0 ? `+${tokenReturns.toLocaleString(undefined, { maximumFractionDigits: 8 })}` : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Bonus tokens earned</p>
                </div>
                <div className="bg-accent/30 rounded-lg p-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Est. Annual</p>
                  <p className="text-2xl font-bold font-mono mt-1 text-profit">
                    {avgApr > 0 ? `~${avgApr.toFixed(1)}%` : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">Weighted avg yield</p>
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Active Staking Positions</p>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {stakingTrades.map((t) => (
                    <div key={t.id} className="flex items-center justify-between bg-muted/50 border border-border rounded-lg px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-medium text-foreground">{t.pair}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
                          {t.stakingApr ? `${t.stakingApr}% APR` : "Staking"}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-muted-foreground">
                          {t.stakingType === "full" ? "All" : `${t.stakingAmount || "?"}`} · {t.stakingDate || t.date}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'charts-pnl':
        if (balanceHidden) return null;
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">P&L Charts</span></div>}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-lg p-6">
                <h3 className="font-semibold text-foreground mb-1">Monthly P&L</h3>
                <p className="text-xs text-muted-foreground mb-4">Profit & loss per month{sub}</p>
                <div className="h-56">
                  {stats.pnlByMonth.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.pnlByMonth} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                        <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${currencySymbol}${v}`} />
                        <Tooltip content={<CustomTooltip currencySymbol={currencySymbol} />} />
                        <Bar dataKey="pnl" radius={[4, 4, 0, 0]} fill="currentColor" className="fill-primary"
                          shape={(props: any) => {
                            const { x, y, width, height, payload } = props;
                            const isNeg = payload.pnl < 0;
                            return <rect x={x} y={y} width={width} height={Math.abs(height)} rx={4} className={isNeg ? "fill-loss" : "fill-profit"} />;
                          }}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trade data yet</div>
                  )}
                </div>
              </div>
              <div className="bg-card border border-border rounded-lg p-6">
                <h3 className="font-semibold text-foreground mb-1">Cumulative P&L</h3>
                <p className="text-xs text-muted-foreground mb-4">Running total over time{sub}</p>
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
                        <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${currencySymbol}${v}`} />
                        <Tooltip content={<CustomTooltip currencySymbol={currencySymbol} />} />
                        <Area type="monotone" dataKey="cumulative" stroke="hsl(var(--profit))" strokeWidth={2} fill="url(#pnlGradient)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trade data yet</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      case 'charts-winrate':
        if (balanceHidden) return null;
        return (
          <div key={sectionId} className={isReordering ? 'ring-1 ring-primary/20 rounded-lg p-1' : ''}>
            {isReordering && <div className="flex items-center mb-2">{reorderHandle}<span className="text-xs text-muted-foreground">Win Rate & Recent Trades</span></div>}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-card border border-border rounded-lg p-6">
                <h3 className="font-semibold text-foreground mb-1">Win Rate Trend</h3>
                <p className="text-xs text-muted-foreground mb-4">Monthly win percentage{sub}</p>
                <div className="h-56">
                  {stats.winRateByMonth.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={stats.winRateByMonth} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                        <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                        <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                        <Tooltip content={<CustomTooltip suffix="%" />} />
                        <Line type="monotone" dataKey="winRate" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4, fill: "hsl(var(--primary))", strokeWidth: 0 }} activeDot={{ r: 6, fill: "hsl(var(--primary))" }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground text-sm">No trade data yet</div>
                  )}
                </div>
              </div>
              <div className="bg-card border border-border rounded-lg p-6">
                <h3 className="font-semibold text-foreground mb-4">Recent Trades</h3>
                <div className="space-y-3">
                  {stats.recentTrades.length > 0 ? (
                    stats.recentTrades.map((trade) => {
                      const pnlVal = parsePnl(trade.pnl);
                      const isOpen = trade.tradeStatus && trade.tradeStatus !== "Closed - Win" && trade.tradeStatus !== "Closed - Loss";
                      const isHolding = trade.tradeStatus === "Holding";
                      return (
                        <div key={trade.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-sm font-medium text-foreground">{trade.pair}</span>
                            <span className={`text-xs px-2 py-0.5 rounded ${trade.direction === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"}`}>{trade.direction}</span>
                            {isHolding ? (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 font-medium">💰</span>
                            ) : isOpen ? (
                              <span className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">Open</span>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <span className={`font-mono text-sm font-medium ${pnlVal >= 0 ? "text-profit" : "text-loss"}`}>
                              {`${pnlVal >= 0 ? "+" : ""}${currencySymbol}${Math.abs(pnlVal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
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
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <ReorderToggle isReordering={isReordering} onToggle={() => setIsReordering(!isReordering)} onReset={resetOrder} />
      </div>
      {order.map((sectionId, idx) => renderSection(sectionId, idx))}
    </div>
  );
};

const DashboardView = ({ accountBalance, trades, accounts, capitalAdjustments, fetchAllAccountsData, fetchAllAdjustments, onSelectAccount, activeAccountId, onNavigateToJournal, defaultCurrency }: DashboardViewProps) => {
  const activeAccount = accounts.find(a => a.id === activeAccountId);
  const currencySymbol = getCurrencySymbol(activeAccount?.currency || defaultCurrency);
  const [showAllPlatforms, setShowAllPlatforms] = useState(false);
  const [allTrades, setAllTrades] = useState<TradeWithAccount[]>([]);
  const [allAdjustments, setAllAdjustments] = useState<AdjustmentWithAccount[]>([]);
  const [loadingAll, setLoadingAll] = useState(false);
  const { isHidden, toggleVisibility, allHidden, hideAll, showAll } = useBalanceVisibility();

  useEffect(() => {
    if (showAllPlatforms) {
      setLoadingAll(true);
      Promise.all([fetchAllAccountsData(), fetchAllAdjustments()]).then(([t, a]) => {
        setAllTrades(t);
        setAllAdjustments(a);
        setLoadingAll(false);
      });
    }
  }, [showAllPlatforms, trades, fetchAllAccountsData, fetchAllAdjustments]);

  const stats = useMemo(() => computeStats(trades), [trades]);

  const balanceHidden = activeAccountId ? isHidden(activeAccountId) : false;

  return (
    <div className="space-y-6">
      {/* Account bubbles */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setShowAllPlatforms(true)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
            showAllPlatforms
              ? "bg-primary/10 border-primary/30 text-primary"
              : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
          }`}
        >
          <span className="text-base">📊</span>
          All Accounts
        </button>
        {accounts.map((acc) => (
          <button
            key={acc.id}
            onClick={() => { onSelectAccount?.(acc.id); setShowAllPlatforms(false); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border ${
              !showAllPlatforms && acc.id === activeAccountId
                ? "border-primary/30 text-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
            }`}
            style={!showAllPlatforms && acc.id === activeAccountId && acc.bubbleColor
              ? { backgroundColor: `hsl(${acc.bubbleColor} / 0.15)`, borderColor: `hsl(${acc.bubbleColor} / 0.5)` }
              : acc.bubbleColor
              ? { borderColor: `hsl(${acc.bubbleColor} / 0.4)`, backgroundColor: `hsl(${acc.bubbleColor} / 0.08)` }
              : undefined
            }
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: acc.bubbleColor ? `hsl(${acc.bubbleColor})` : 'hsl(var(--primary))' }}
            />
            {isHidden(acc.id) ? "••••••••" : acc.name} {!isHidden(acc.id) && <span className="text-[10px] opacity-60">({acc.currency || "USD"})</span>}
          </button>
        ))}
      </div>

      {/* Header with balance */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Dashboard</h2>
          <p className="text-muted-foreground text-sm mt-1">Your trading overview at a glance</p>
        </div>
        {!showAllPlatforms && (
          <div className="bg-card border border-border rounded-lg px-6 py-4 animate-slide-up flex items-center gap-3">
            <div className="transition-opacity duration-300">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{balanceHidden ? "••••••" : "Account Balance"}</p>
              <p className={`text-3xl font-bold font-mono mt-1 transition-opacity duration-300 ${balanceHidden ? "text-muted-foreground" : accountBalance >= 0 ? "text-profit" : "text-loss"}`}>
                {balanceHidden ? "••••••" : `${currencySymbol}${accountBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </p>
            </div>
            {activeAccountId && (
              <button
                onClick={() => toggleVisibility(activeAccountId)}
                className="p-1.5 rounded hover:bg-accent/40 transition-colors text-muted-foreground hover:text-foreground"
                title={balanceHidden ? "Show balance" : "Hide balance"}
              >
                {balanceHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            )}
          </div>
        )}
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
        <FullDashboardContent stats={stats} balanceForPercent={accountBalance} currencySymbol={currencySymbol} trades={trades} totalDeposits={capitalAdjustments.filter(a => a.type === "deposit").reduce((s, a) => s + a.amount, 0)} totalWithdrawals={capitalAdjustments.filter(a => a.type === "withdrawal").reduce((s, a) => s + a.amount, 0)} onNavigateToJournal={onNavigateToJournal} balanceHidden={balanceHidden} />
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
  const { isHidden, toggleVisibility, allHidden, hideAll, showAll } = useBalanceVisibility();
  const fmtPnlWithSymbol = (v: number, sym: string) => `${v >= 0 ? "+" : ""}${sym}${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const accountStats = useMemo(() => {
    return accounts.map((account) => {
      const acctTrades = allTrades.filter((t) => t.accountId === account.id);
      const acctAdj = allAdjustments.filter((a) => a.accountId === account.id);
      const totalPnl = acctTrades.reduce((s, t) => s + (parseFloat(t.pnl.replace(/[^0-9.\-]/g, "")) || 0), 0);
      const totalAdj = acctAdj.reduce((s, a) => s + (a.type === "deposit" ? a.amount : -a.amount), 0);
      const balance = account.initialCapital + totalAdj + totalPnl;
      const wins = acctTrades.filter((t) => (parseFloat(t.pnl.replace(/[^0-9.\-]/g, "")) || 0) > 0).length;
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

  const stats = useMemo(() => computeStats(allTrades as Trade[]), [allTrades]);

  return (
    <div className="space-y-6">
      {/* Total Balance + Platform Breakdown side by side */}
      <div className="flex flex-col lg:flex-row gap-4">
        <div className="bg-card border border-border rounded-lg px-6 py-4 animate-slide-up shrink-0 flex items-center gap-3">
          <div className="transition-opacity duration-300">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{allHidden ? "••••••" : "Total Balance"}</p>
            <p className={`text-3xl font-bold font-mono mt-1 transition-opacity duration-300 ${allHidden ? "text-muted-foreground" : totals.totalBalance >= 0 ? "text-profit" : "text-loss"}`}>
              {allHidden ? "••••••" : `$${totals.totalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </p>
          </div>
          <button
            onClick={() => allHidden ? showAll() : hideAll()}
            className="p-1.5 rounded hover:bg-accent/40 transition-colors text-muted-foreground hover:text-foreground"
            title={allHidden ? "Show all balances" : "Hide all balances"}
          >
            {allHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Platform Breakdown</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {accountStats.map(({ account, tradeCount, totalPnl, balance, winRate }) => {
              const sym = getCurrencySymbol(account.currency);
              const hidden = isHidden(account.id);
              return (
              <div key={account.id} onClick={() => onSelectAccount?.(account.id)} className="bg-card border border-border rounded-lg p-4 space-y-2 animate-slide-up cursor-pointer hover:border-primary/50 hover:shadow-md transition-all">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-semibold text-foreground text-sm transition-opacity duration-300">{hidden ? "••••••••" : account.name}</h4>
                    <span className={`text-[10px] text-muted-foreground transition-opacity duration-300 ${hidden ? "opacity-0" : "opacity-100"}`}>{hidden ? "" : account.currency || "USD"}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-xs px-2 py-0.5 rounded font-medium ${totalPnl >= 0 ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"}`}>
                      {hidden ? "••••" : fmtPnlWithSymbol(totalPnl, sym)}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); toggleVisibility(account.id); }}
                      className="p-1 rounded hover:bg-accent/40 transition-colors text-muted-foreground hover:text-foreground"
                      title={hidden ? "Show balance" : "Hide balance"}
                    >
                      {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Balance</p>
                    <p className={`font-mono font-medium ${balance >= 0 ? "text-profit" : "text-loss"}`}>
                      {hidden ? "••••" : `${sym}${balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Initial Capital</p>
                    <p className="font-mono font-medium text-foreground">
                      {hidden ? "••••" : `${sym}${account.initialCapital.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Trades</p>
                    <p className="font-mono font-medium text-foreground">{tradeCount}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Win Rate</p>
                    <p className={`font-mono font-medium ${winRate >= 50 ? "text-profit" : winRate > 0 ? "text-loss" : "text-foreground"}`}>
                      {tradeCount > 0 ? `${winRate.toFixed(1)}%` : "—"}
                    </p>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full overview with charts */}
      <FullDashboardContent stats={stats} balanceForPercent={totals.totalBalance} subtitleSuffix="(all platforms)" trades={allTrades as Trade[]} totalDeposits={allAdjustments.filter(a => a.type === "deposit").reduce((s, a) => s + a.amount, 0)} totalWithdrawals={allAdjustments.filter(a => a.type === "withdrawal").reduce((s, a) => s + a.amount, 0)} balanceHidden={allHidden} />
    </div>
  );
};

export default DashboardView;
