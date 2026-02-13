import { TrendingUp, TrendingDown, DollarSign, Activity } from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

// --- Mock data ---
const pnlData = [
  { date: "Jan", pnl: 120 },
  { date: "Feb", pnl: -45 },
  { date: "Mar", pnl: 310 },
  { date: "Apr", pnl: 180 },
  { date: "May", pnl: -90 },
  { date: "Jun", pnl: 420 },
  { date: "Jul", pnl: 250 },
  { date: "Aug", pnl: -30 },
  { date: "Sep", pnl: 560 },
  { date: "Oct", pnl: 340 },
  { date: "Nov", pnl: -110 },
  { date: "Dec", pnl: 480 },
];

const cumulativePnl = pnlData.reduce<{ date: string; cumulative: number }[]>((acc, item) => {
  const prev = acc.length > 0 ? acc[acc.length - 1].cumulative : 0;
  acc.push({ date: item.date, cumulative: prev + item.pnl });
  return acc;
}, []);

const winRateData = [
  { date: "Jan", winRate: 58 },
  { date: "Feb", winRate: 52 },
  { date: "Mar", winRate: 67 },
  { date: "Apr", winRate: 61 },
  { date: "May", winRate: 55 },
  { date: "Jun", winRate: 70 },
  { date: "Jul", winRate: 64 },
  { date: "Aug", winRate: 59 },
  { date: "Sep", winRate: 72 },
  { date: "Oct", winRate: 68 },
  { date: "Nov", winRate: 60 },
  { date: "Dec", winRate: 65 },
];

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

interface DashboardViewProps {
  accountBalance: number;
}

const DashboardView = ({ accountBalance }: DashboardViewProps) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Dashboard</h2>
          <p className="text-muted-foreground text-sm mt-1">Your trading overview at a glance</p>
        </div>
        <div className="bg-card border border-border rounded-lg px-6 py-4 animate-slide-up">
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Account Balance</p>
          <p className={`text-3xl font-bold font-mono mt-1 ${accountBalance >= 0 ? "text-profit" : "text-loss"}`}>
            ${accountBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Win Rate" value="64.2%" subtitle="Last 30 trades" icon={TrendingUp} trend="up" />
        <StatCard title="Avg R:R" value="1:2.4" subtitle="Risk to reward" icon={Activity} trend="up" />
        <StatCard title="Today's P&L" value="-$127.50" subtitle="2 trades taken" icon={DollarSign} trend="down" />
        <StatCard title="Monthly P&L" value="+$2,340" subtitle="18 trades" icon={TrendingUp} trend="up" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Monthly P&L Bar Chart */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-1">Monthly P&L</h3>
          <p className="text-xs text-muted-foreground mb-4">Profit & loss per month</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pnlData} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `$${v}`} />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="pnl"
                  radius={[4, 4, 0, 0]}
                  fill="currentColor"
                  className="fill-primary"
                  // Color bars individually
                  shape={(props: any) => {
                    const { x, y, width, height, payload } = props;
                    const isNeg = payload.pnl < 0;
                    return (
                      <rect
                        x={x}
                        y={isNeg ? y : y}
                        width={width}
                        height={Math.abs(height)}
                        rx={4}
                        className={isNeg ? "fill-loss" : "fill-profit"}
                      />
                    );
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cumulative P&L Area Chart */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-1">Cumulative P&L</h3>
          <p className="text-xs text-muted-foreground mb-4">Running total over time</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulativePnl} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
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
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="hsl(var(--profit))"
                  strokeWidth={2}
                  fill="url(#pnlGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Win Rate Chart + Quick Tips */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Win Rate Trend */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-1">Win Rate Trend</h3>
          <p className="text-xs text-muted-foreground mb-4">Monthly win percentage</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={winRateData} margin={{ top: 5, right: 5, bottom: 0, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/40" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" domain={[40, 80]} tickFormatter={(v) => `${v}%`} />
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
          </div>
        </div>

        {/* Recent Trades */}
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-4">Recent Trades</h3>
          <div className="space-y-3">
            {[
              { pair: "EUR/USD", type: "Long", pnl: "+$85.00", rr: "1:2.1" },
              { pair: "GBP/JPY", type: "Short", pnl: "-$42.50", rr: "1:1.5" },
              { pair: "BTC/USD", type: "Long", pnl: "+$210.00", rr: "1:3.0" },
            ].map((trade, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-medium text-foreground">{trade.pair}</span>
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    trade.type === "Long" ? "bg-profit/10 text-profit" : "bg-loss/10 text-loss"
                  }`}>{trade.type}</span>
                </div>
                <div className="text-right">
                  <span className={`font-mono text-sm font-medium ${
                    trade.pnl.startsWith("+") ? "text-profit" : "text-loss"
                  }`}>{trade.pnl}</span>
                  <span className="text-xs text-muted-foreground ml-2">{trade.rr}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardView;
