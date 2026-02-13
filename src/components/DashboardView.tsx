import { TrendingUp, TrendingDown, DollarSign, Activity } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
}

const StatCard = ({ title, value, subtitle, icon: Icon, trend = "neutral" }: StatCardProps) => {
  return (
    <div className="bg-card border border-border rounded-lg p-5 animate-slide-up">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">{title}</p>
          <p className={`text-2xl font-bold font-mono mt-1 ${
            trend === "up" ? "text-profit" : trend === "down" ? "text-loss" : "text-foreground"
          }`}>
            {value}
          </p>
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
};

const DashboardView = () => {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">Dashboard</h2>
        <p className="text-muted-foreground text-sm mt-1">Your trading overview at a glance</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Win Rate" value="64.2%" subtitle="Last 30 trades" icon={TrendingUp} trend="up" />
        <StatCard title="Avg R:R" value="1:2.4" subtitle="Risk to reward" icon={Activity} trend="up" />
        <StatCard title="Today's P&L" value="-$127.50" subtitle="2 trades taken" icon={DollarSign} trend="down" />
        <StatCard title="Monthly P&L" value="+$2,340" subtitle="18 trades" icon={TrendingUp} trend="up" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-lg p-6">
          <h3 className="font-semibold text-foreground mb-4">Quick Tips</h3>
          <ul className="space-y-3">
            {[
              "Always calculate your position size before entering a trade",
              "Aim for a minimum 1:2 risk-to-reward ratio",
              "Journal every trade — winners and losers",
              "Never risk more than 2% of your account on a single trade",
            ].map((tip, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-muted-foreground">
                <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-mono shrink-0 mt-0.5">
                  {i + 1}
                </span>
                {tip}
              </li>
            ))}
          </ul>
        </div>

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
                  }`}>
                    {trade.type}
                  </span>
                </div>
                <div className="text-right">
                  <span className={`font-mono text-sm font-medium ${
                    trade.pnl.startsWith("+") ? "text-profit" : "text-loss"
                  }`}>
                    {trade.pnl}
                  </span>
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
