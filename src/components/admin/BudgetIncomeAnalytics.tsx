import React, { useMemo, useState } from "react";
import { TIER_PRICING, TIER_LABELS, type SubscriptionTier, type PaidTier } from "@/lib/tierConfig";
import { cn } from "@/lib/utils";
import { DollarSign, TrendingUp, Users, Calculator, Percent, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

interface UserData {
  id: string;
  email: string;
  subscriptionTier: SubscriptionTier;
  billingCycle: string;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  isPremium: boolean;
  created_at?: string;
}

interface ReferralCode {
  id: string;
  code: string;
  referrer_name: string;
  referrer_email: string;
  reward_type: string;
  reward_value: number;
  is_active: boolean;
  referrer_id: string | null;
}

interface ReferralSignup {
  id: string;
  referral_code_id: string;
  referred_user_id: string;
  subscription_tier: string;
  total_revenue_generated: number;
  referrer_earnings: number;
}

interface BudgetIncomeAnalyticsProps {
  users: UserData[];
  referralCodes: ReferralCode[];
  referralSignups: ReferralSignup[];
}

const PAID_TIERS: PaidTier[] = ["bronze", "silver", "gold", "platinum"];

const TIER_BADGE: Record<string, string> = {
  bronze: "bg-amber-700/15 text-amber-700",
  silver: "bg-slate-400/15 text-slate-400",
  gold: "bg-yellow-500/15 text-yellow-500",
  platinum: "bg-violet-400/15 text-violet-400",
};

function getMonthlyRevenue(tier: SubscriptionTier, cycle: string): number {
  if (tier === "free" || tier === "no_charge") return 0;
  const p = TIER_PRICING[tier as PaidTier];
  if (!p) return 0;
  switch (cycle) {
    case "yearly": return p.yearly / 12;
    case "quarterly": return p.quarterly / 3;
    default: return p.monthly;
  }
}

const fmt = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const BudgetIncomeAnalytics: React.FC<BudgetIncomeAnalyticsProps> = ({ users, referralCodes, referralSignups }) => {
  const [growthRate, setGrowthRate] = useState(10); // default 10% monthly growth

  const analysis = useMemo(() => {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    const lastMonthStr = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, "0")}`;

    // ─── Last month actual income by tier ───
    const lastMonthByTier = PAID_TIERS.map(tier => {
      const tierUsers = users.filter(u => {
        if (u.subscriptionTier !== tier) return false;
        if (!u.subscriptionStartedAt) return false;
        const started = new Date(u.subscriptionStartedAt);
        if (started > lastMonthEnd) return false;
        if (u.subscriptionExpiresAt) {
          const expired = new Date(u.subscriptionExpiresAt);
          if (expired < lastMonth) return false;
        }
        return true;
      });
      const revenue = tierUsers.reduce((s, u) => s + getMonthlyRevenue(tier, u.billingCycle || "monthly"), 0);
      return { tier, count: tierUsers.length, revenue };
    });
    const lastMonthTotal = lastMonthByTier.reduce((s, t) => s + t.revenue, 0);

    // ─── Expected monthly income (current subscribers) ───
    const currentByTier = PAID_TIERS.map(tier => {
      const tierUsers = users.filter(u => u.subscriptionTier === tier);
      const monthly = tierUsers.reduce((s, u) => s + getMonthlyRevenue(tier, u.billingCycle || "monthly"), 0);
      return { tier, count: tierUsers.length, monthly, yearly: monthly * 12 };
    });
    const expectedMonthly = currentByTier.reduce((s, t) => s + t.monthly, 0);
    const expectedYearly = currentByTier.reduce((s, t) => s + t.yearly, 0);

    // ─── Projected income (12 months with growth rate) ───
    const projected = Array.from({ length: 12 }, (_, i) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const label = `${String(monthDate.getMonth() + 1).padStart(2, "0")}/${String(monthDate.getFullYear()).slice(2)}`;
      const multiplier = Math.pow(1 + growthRate / 100, i);
      const tierData: Record<string, number> = {};
      let total = 0;
      for (const t of PAID_TIERS) {
        const base = currentByTier.find(c => c.tier === t)?.monthly || 0;
        const val = Math.round(base * multiplier * 100) / 100;
        tierData[t] = val;
        total += val;
      }
      return { month: label, ...tierData, total };
    });

    // ─── Referrer income calculations ───
    // Map referral code -> referrer info
    const codeMap = new Map(referralCodes.map(c => [c.id, c]));
    
    // Group signups by referral code, calculate revenue per referrer
    const referrerIncome: Record<string, {
      name: string;
      email: string;
      rewardType: string;
      rewardValue: number;
      signups: number;
      tierBreakdown: Record<string, number>;
      totalRevenue: number;
      paymentDue: number;
    }> = {};

    for (const signup of referralSignups) {
      const code = codeMap.get(signup.referral_code_id);
      if (!code) continue;
      const key = code.referrer_id || code.referrer_email || code.code;
      if (!referrerIncome[key]) {
        referrerIncome[key] = {
          name: code.referrer_name || code.code,
          email: code.referrer_email,
          rewardType: code.reward_type,
          rewardValue: code.reward_value,
          signups: 0,
          tierBreakdown: {},
          totalRevenue: 0,
          paymentDue: 0,
        };
      }
      const r = referrerIncome[key];
      r.signups++;
      const st = signup.subscription_tier || "free";
      r.tierBreakdown[st] = (r.tierBreakdown[st] || 0) + 1;

      // Calculate monthly revenue from this referred user
      const referredUser = users.find(u => u.id === signup.referred_user_id);
      if (referredUser && referredUser.subscriptionTier !== "free" && referredUser.subscriptionTier !== "no_charge") {
        const monthlyRev = getMonthlyRevenue(referredUser.subscriptionTier, referredUser.billingCycle || "monthly");
        r.totalRevenue += monthlyRev;
      }
    }

    // Calculate payment due (1 month in arrears)
    for (const key of Object.keys(referrerIncome)) {
      const r = referrerIncome[key];
      if (r.rewardType === "revenue_share" || r.rewardType === "Revenue Share") {
        r.paymentDue = Math.round(r.totalRevenue * (r.rewardValue / 100) * 100) / 100;
      } else {
        // Flat discount per signup
        r.paymentDue = 0; // Discount codes don't generate referrer payments
      }
    }

    const referrerList = Object.values(referrerIncome).sort((a, b) => b.paymentDue - a.paymentDue);
    const totalReferrerPaymentDue = referrerList.reduce((s, r) => s + r.paymentDue, 0);

    return { lastMonthByTier, lastMonthTotal, currentByTier, expectedMonthly, expectedYearly, projected, referrerList, totalReferrerPaymentDue };
  }, [users, referralCodes, referralSignups, growthRate]);

  const chartData = analysis.projected;

  return (
    <div className="space-y-6">
      {/* ─── Last Month Actual Income ─── */}
      <div className="bg-card border border-border rounded-xl p-4">
        <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-profit" /> Last Month Actual Income
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {analysis.lastMonthByTier.map(t => (
            <div key={t.tier} className="p-3 rounded-lg bg-muted/30 border border-border/30">
              <div className="flex items-center gap-2 mb-1">
                <span className={cn("text-[10px] font-bold uppercase px-2 py-0.5 rounded-full", TIER_BADGE[t.tier])}>
                  {TIER_LABELS[t.tier as SubscriptionTier]}
                </span>
                <span className="text-[10px] text-muted-foreground">{t.count} users</span>
              </div>
              <p className="font-mono text-lg font-bold text-foreground">{fmt(t.revenue)}</p>
            </div>
          ))}
          <div className="p-3 rounded-lg bg-profit/5 border border-profit/20">
            <p className="text-[10px] text-muted-foreground mb-1">Total</p>
            <p className="font-mono text-lg font-bold text-profit">{fmt(analysis.lastMonthTotal)}</p>
          </div>
        </div>
      </div>

      {/* ─── Expected Monthly & Yearly Income ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Expected Monthly Income
          </h3>
          <div className="space-y-2">
            {analysis.currentByTier.map(t => (
              <div key={t.tier} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30">
                <div className="flex items-center gap-2">
                  <span className={cn("text-[10px] font-bold uppercase px-2 py-0.5 rounded-full", TIER_BADGE[t.tier])}>
                    {TIER_LABELS[t.tier as SubscriptionTier]}
                  </span>
                  <span className="text-xs text-muted-foreground">{t.count} subscriber{t.count !== 1 ? "s" : ""}</span>
                </div>
                <span className="font-mono text-sm font-bold text-foreground">{fmt(t.monthly)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <span className="text-sm font-semibold text-foreground">Total Monthly</span>
              <span className="font-mono text-sm font-bold text-profit">{fmt(analysis.expectedMonthly)}</span>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4">
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" /> Expected Yearly Income
          </h3>
          <div className="space-y-2">
            {analysis.currentByTier.map(t => (
              <div key={t.tier} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/30">
                <div className="flex items-center gap-2">
                  <span className={cn("text-[10px] font-bold uppercase px-2 py-0.5 rounded-full", TIER_BADGE[t.tier])}>
                    {TIER_LABELS[t.tier as SubscriptionTier]}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-foreground">{fmt(t.yearly)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <span className="text-sm font-semibold text-foreground">Total Yearly</span>
              <span className="font-mono text-sm font-bold text-profit">{fmt(analysis.expectedYearly)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Projected Income (Growth Rate) ─── */}
      <div className="bg-card border border-border rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Calculator className="w-4 h-4 text-primary" /> Projected Income (12 Months)
          </h3>
          <div className="flex items-center gap-2">
            <label className="text-xs text-muted-foreground">Growth Rate</label>
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={growthRate}
                onChange={e => setGrowthRate(Math.max(0, Math.min(100, Number(e.target.value))))}
                className="w-16 px-2 py-1 text-sm bg-muted border border-border rounded-lg text-foreground font-mono text-center"
              />
              <Percent className="w-3 h-3 text-muted-foreground" />
            </div>
          </div>
        </div>
        <div className="h-64 mb-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={v => `$${v}`} />
              <Tooltip
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11 }}
                formatter={(value: number, name: string) => [fmt(value), TIER_LABELS[name as SubscriptionTier] || name]}
              />
              <Legend formatter={(value: string) => TIER_LABELS[value as SubscriptionTier] || value} />
              <Bar dataKey="bronze" stackId="a" fill="hsl(30, 70%, 40%)" radius={[0, 0, 0, 0]} />
              <Bar dataKey="silver" stackId="a" fill="hsl(215, 15%, 55%)" />
              <Bar dataKey="gold" stackId="a" fill="hsl(45, 93%, 47%)" />
              <Bar dataKey="platinum" stackId="a" fill="hsl(270, 60%, 55%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        {/* Projected totals table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="text-left py-1.5 pr-2 font-medium">Month</th>
                {PAID_TIERS.map(t => (
                  <th key={t} className="text-right py-1.5 px-1 font-medium">{TIER_LABELS[t]}</th>
                ))}
                <th className="text-right py-1.5 pl-2 font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((row: any) => (
                <tr key={row.month} className="border-b border-border/20">
                  <td className="py-1.5 pr-2 text-muted-foreground">{row.month}</td>
                  {PAID_TIERS.map(t => (
                    <td key={t} className="text-right py-1.5 px-1 font-mono text-foreground">{fmt(row[t])}</td>
                  ))}
                  <td className="text-right py-1.5 pl-2 font-mono font-bold text-profit">{fmt(row.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─── Referrer Income & Payments Due ─── */}
      <div className="bg-card border border-border rounded-xl p-4">
        <h3 className="text-sm font-bold text-foreground mb-1 flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" /> Referrer Income & Payments Due
        </h3>
        <p className="text-[11px] text-muted-foreground mb-3">
          Referrer payments are calculated 1 month in arrears based on agreed % of monthly revenue from referred subscribers.
        </p>
        {analysis.referrerList.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-6">No referral signups yet</p>
        ) : (
          <>
            <div className="space-y-2 max-h-[350px] overflow-y-auto">
              {analysis.referrerList.map((r, i) => (
                <div key={i} className="p-3 rounded-lg border border-border hover:border-primary/30 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{r.name}</p>
                      <p className="text-[11px] text-muted-foreground">{r.email} · {r.signups} signup{r.signups !== 1 ? "s" : ""}</p>
                    </div>
                    <div className="text-right">
                      <span className={cn(
                        "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full",
                        r.rewardType === "Revenue Share" || r.rewardType === "revenue_share"
                          ? "bg-primary/15 text-primary"
                          : "bg-muted text-muted-foreground"
                      )}>
                        {r.rewardType === "Revenue Share" || r.rewardType === "revenue_share"
                          ? `${r.rewardValue}% Revenue Share`
                          : `${r.rewardValue}% Discount`}
                      </span>
                    </div>
                  </div>
                  {/* Tier breakdown */}
                  <div className="flex items-center gap-2 mb-2">
                    {Object.entries(r.tierBreakdown).filter(([t]) => t !== "free").map(([t, count]) => (
                      <span key={t} className={cn("text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full", TIER_BADGE[t] || "bg-muted text-muted-foreground")}>
                        {TIER_LABELS[t as SubscriptionTier] || t}: {count}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-border/30">
                    <div className="text-xs text-muted-foreground">
                      Monthly revenue from referrals: <span className="font-mono text-foreground">{fmt(r.totalRevenue)}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-muted-foreground">Payment Due (in arrears)</p>
                      <p className={cn("font-mono text-sm font-bold", r.paymentDue > 0 ? "text-amber-400" : "text-muted-foreground")}>
                        {fmt(r.paymentDue)}/mo
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
              <span className="text-sm font-semibold text-foreground">Total Referrer Payments Due</span>
              <span className="font-mono text-sm font-bold text-amber-400">{fmt(analysis.totalReferrerPaymentDue)}/mo</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BudgetIncomeAnalytics;
