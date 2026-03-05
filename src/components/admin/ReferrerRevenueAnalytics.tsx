import React, { useMemo, useRef } from 'react';
import { TIER_PRICING, TIER_LABELS, type SubscriptionTier, type PaidTier } from '@/lib/tierConfig';
import { cn } from '@/lib/utils';
import {
  DollarSign, Users, TrendingUp, BarChart3, FileText, Printer,
  ChevronDown, ChevronRight, Calendar, Percent, ArrowUpRight, ArrowDownRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell } from 'recharts';
import { useState } from 'react';
import { format } from 'date-fns';

interface ReferralCode {
  id: string;
  code: string;
  referrer_id: string | null;
  referrer_name: string;
  referrer_email: string;
  reward_type: 'revenue_share' | 'discount';
  reward_value: number;
  is_active: boolean;
  starts_at: string | null;
  expires_at: string | null;
  company: string;
}

interface ReferralSignup {
  id: string;
  referral_code_id: string;
  referred_email: string;
  signed_up_at: string;
  subscription_tier: string;
  total_revenue_generated: number;
  referrer_earnings: number;
  discount_applied: boolean;
}

interface ProfileData {
  user_id: string;
  email?: string;
  billing_cycle?: string;
  subscription_tier?: string;
  is_premium?: boolean;
}

interface Props {
  codes: ReferralCode[];
  signups: ReferralSignup[];
  profiles?: ProfileData[];
}

const PAID_TIERS: PaidTier[] = ['bronze', 'silver', 'gold', 'platinum'];

const TIER_BADGE: Record<string, string> = {
  free: 'bg-muted text-muted-foreground',
  bronze: 'bg-amber-700/15 text-amber-700',
  silver: 'bg-slate-400/15 text-slate-400',
  gold: 'bg-yellow-500/15 text-yellow-500',
  platinum: 'bg-violet-400/15 text-violet-400',
};

const PIE_COLORS = [
  'hsl(30, 70%, 40%)',   // bronze
  'hsl(215, 15%, 55%)',  // silver
  'hsl(45, 93%, 47%)',   // gold
  'hsl(270, 60%, 55%)',  // platinum
  'hsl(0, 0%, 60%)',     // free
];

function getMonthlyRevenue(tier: SubscriptionTier, cycle: string): number {
  if (tier === 'free' || tier === 'no_charge') return 0;
  const p = TIER_PRICING[tier as PaidTier];
  if (!p) return 0;
  switch (cycle) {
    case 'yearly': return p.yearly / 12;
    case 'quarterly': return p.quarterly / 3;
    default: return p.monthly;
  }
}

const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface ReferrerAnalysis {
  name: string;
  email: string;
  company: string;
  rewardType: string;
  rewardValue: number;
  codes: { code: string; isActive: boolean; startsAt: string | null }[];
  signups: {
    email: string;
    tier: string;
    billingCycle: string;
    signedUpAt: string;
    monthlyRevenue: number;
    totalGenerated: number;
    earnings: number;
  }[];
  totalSignups: number;
  tierBreakdown: Record<string, number>;
  billingCycleBreakdown: Record<string, number>;
  totalMonthlyRevenue: number;
  totalRevenueGenerated: number;
  paymentDue: number;
  monthlySignups: { month: string; count: number; revenue: number }[];
}

export default function ReferrerRevenueAnalytics({ codes, signups, profiles = [] }: Props) {
  const [expandedReferrer, setExpandedReferrer] = useState<string | null>(null);
  const [showReport, setShowReport] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const profileMap = useMemo(() => {
    const map = new Map<string, ProfileData>();
    profiles.forEach(p => {
      if (p.email) map.set(p.email.toLowerCase(), p);
    });
    return map;
  }, [profiles]);

  const analysis = useMemo(() => {
    const codeMap = new Map(codes.map(c => [c.id, c]));
    const referrerMap = new Map<string, ReferrerAnalysis>();

    for (const signup of signups) {
      const code = codeMap.get(signup.referral_code_id);
      if (!code) continue;

      const key = code.referrer_id || code.referrer_email || code.code;
      if (!referrerMap.has(key)) {
        referrerMap.set(key, {
          name: code.referrer_name || code.code,
          email: code.referrer_email,
          company: code.company || '',
          rewardType: code.reward_type,
          rewardValue: code.reward_value,
          codes: [],
          signups: [],
          totalSignups: 0,
          tierBreakdown: {},
          billingCycleBreakdown: {},
          totalMonthlyRevenue: 0,
          totalRevenueGenerated: 0,
          paymentDue: 0,
          monthlySignups: [],
        });
      }

      const r = referrerMap.get(key)!;

      // Add code if not already added
      if (!r.codes.find(c => c.code === code.code)) {
        r.codes.push({ code: code.code, isActive: code.is_active, startsAt: code.starts_at });
      }

      const tier = (signup.subscription_tier || 'free') as SubscriptionTier;
      const profile = profileMap.get(signup.referred_email?.toLowerCase());
      const billingCycle = profile?.billing_cycle || 'monthly';
      const monthlyRev = getMonthlyRevenue(tier, billingCycle);

      r.signups.push({
        email: signup.referred_email,
        tier,
        billingCycle,
        signedUpAt: signup.signed_up_at,
        monthlyRevenue: monthlyRev,
        totalGenerated: Number(signup.total_revenue_generated || 0),
        earnings: Number(signup.referrer_earnings || 0),
      });

      r.totalSignups++;
      r.tierBreakdown[tier] = (r.tierBreakdown[tier] || 0) + 1;
      r.billingCycleBreakdown[billingCycle] = (r.billingCycleBreakdown[billingCycle] || 0) + 1;
      r.totalMonthlyRevenue += monthlyRev;
      r.totalRevenueGenerated += Number(signup.total_revenue_generated || 0);
    }

    // Calculate payment due and monthly signup trends
    for (const [, r] of referrerMap) {
      if (r.rewardType === 'revenue_share') {
        r.paymentDue = Math.round(r.totalMonthlyRevenue * (r.rewardValue / 100) * 100) / 100;
      }

      // Group signups by month
      const monthMap = new Map<string, { count: number; revenue: number }>();
      for (const s of r.signups) {
        const month = s.signedUpAt ? format(new Date(s.signedUpAt), 'MMM yyyy') : 'Unknown';
        const existing = monthMap.get(month) || { count: 0, revenue: 0 };
        existing.count++;
        existing.revenue += s.monthlyRevenue;
        monthMap.set(month, existing);
      }
      r.monthlySignups = Array.from(monthMap.entries())
        .map(([month, data]) => ({ month, ...data }))
        .sort((a, b) => new Date(a.month).getTime() - new Date(b.month).getTime());
    }

    const referrerList = Array.from(referrerMap.values()).sort((a, b) => b.paymentDue - a.paymentDue);
    const totalPaymentDue = referrerList.reduce((s, r) => s + r.paymentDue, 0);
    const totalMonthlyRevenue = referrerList.reduce((s, r) => s + r.totalMonthlyRevenue, 0);
    const totalSignups = referrerList.reduce((s, r) => s + r.totalSignups, 0);

    // Overall tier distribution
    const overallTierBreakdown: Record<string, number> = {};
    referrerList.forEach(r => {
      Object.entries(r.tierBreakdown).forEach(([tier, count]) => {
        overallTierBreakdown[tier] = (overallTierBreakdown[tier] || 0) + count;
      });
    });

    return { referrerList, totalPaymentDue, totalMonthlyRevenue, totalSignups, overallTierBreakdown };
  }, [codes, signups, profileMap]);

  const tierPieData = useMemo(() => {
    return Object.entries(analysis.overallTierBreakdown)
      .filter(([, count]) => count > 0)
      .map(([tier, count]) => ({
        name: TIER_LABELS[tier as SubscriptionTier] || tier,
        value: count,
        tier,
      }));
  }, [analysis.overallTierBreakdown]);

  const handlePrintReport = (referrer: ReferrerAnalysis) => {
    setShowReport(referrer.email);
    setTimeout(() => {
      if (reportRef.current) {
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`
            <html><head><title>Referrer Report - ${referrer.name}</title>
            <style>
              body { font-family: system-ui, sans-serif; padding: 40px; color: #1a1a2e; max-width: 800px; margin: 0 auto; }
              h1 { font-size: 20px; border-bottom: 2px solid #6366f1; padding-bottom: 8px; }
              h2 { font-size: 16px; margin-top: 24px; color: #6366f1; }
              table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
              th, td { padding: 8px 12px; text-align: left; border-bottom: 1px solid #e5e7eb; }
              th { background: #f3f4f6; font-weight: 600; }
              .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
              .summary-card { padding: 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; }
              .summary-card .label { font-size: 10px; text-transform: uppercase; color: #64748b; }
              .summary-card .value { font-size: 18px; font-weight: 700; font-family: monospace; }
              .footer { margin-top: 32px; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px; }
              .badge { display: inline-block; padding: 2px 8px; border-radius: 12px; font-size: 11px; font-weight: 600; }
            </style></head><body>
            ${reportRef.current.innerHTML}
            <div class="footer">
              <p>Generated on ${format(new Date(), 'PPpp')} · MyTradingMate Referral Program</p>
              <p>Payments calculated 1 month in arrears based on agreed revenue share percentage.</p>
            </div>
            </body></html>
          `);
          printWindow.document.close();
          printWindow.print();
        }
      }
      setShowReport(null);
    }, 100);
  };

  if (analysis.referrerList.length === 0) {
    return (
      <div className="text-center py-8">
        <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">No referral signups yet. Revenue analytics will appear once referrers bring in subscribers.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ─── Summary Stats ─── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-muted/40 rounded-xl p-3 border border-border/30">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide flex items-center gap-1">
            <Users className="w-3 h-3" /> Total Referred
          </p>
          <p className="text-2xl font-bold font-mono text-foreground">{analysis.totalSignups}</p>
        </div>
        <div className="bg-muted/40 rounded-xl p-3 border border-border/30">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> Monthly Revenue
          </p>
          <p className="text-2xl font-bold font-mono text-profit">{fmt(analysis.totalMonthlyRevenue)}</p>
        </div>
        <div className="bg-muted/40 rounded-xl p-3 border border-border/30">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide flex items-center gap-1">
            <DollarSign className="w-3 h-3" /> Payment Due
          </p>
          <p className="text-2xl font-bold font-mono text-amber-400">{fmt(analysis.totalPaymentDue)}</p>
          <p className="text-[9px] text-muted-foreground">per month (in arrears)</p>
        </div>
        <div className="bg-muted/40 rounded-xl p-3 border border-border/30">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide flex items-center gap-1">
            <BarChart3 className="w-3 h-3" /> Active Referrers
          </p>
          <p className="text-2xl font-bold font-mono text-primary">{analysis.referrerList.filter(r => r.totalSignups > 0).length}</p>
        </div>
      </div>

      {/* ─── Tier Distribution Pie ─── */}
      {tierPieData.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4">
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" /> Referred Subscribers by Tier
          </h3>
          <div className="flex items-center gap-6">
            <div className="w-40 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={tierPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} innerRadius={30}>
                    {tierPieData.map((entry, idx) => {
                      const tierIdx = ['bronze', 'silver', 'gold', 'platinum', 'free'].indexOf(entry.tier);
                      return <Cell key={entry.tier} fill={PIE_COLORS[tierIdx >= 0 ? tierIdx : 4]} />;
                    })}
                  </Pie>
                  <Tooltip formatter={(value: number) => [value, 'Subscribers']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 grid grid-cols-2 gap-2">
              {tierPieData.map(entry => (
                <div key={entry.tier} className="flex items-center gap-2">
                  <span className={cn("text-[10px] font-bold uppercase px-2 py-0.5 rounded-full", TIER_BADGE[entry.tier] || TIER_BADGE.free)}>
                    {entry.name}
                  </span>
                  <span className="text-sm font-mono font-bold text-foreground">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ─── Per-Referrer Breakdown ─── */}
      <div className="space-y-2">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-amber-400" /> Referrer Revenue Details
        </h3>
        {analysis.referrerList.map((r, i) => {
          const isExpanded = expandedReferrer === r.email;
          return (
            <div key={r.email || i} className="bg-card border border-border rounded-xl overflow-hidden">
              {/* Header row */}
              <button
                onClick={() => setExpandedReferrer(isExpanded ? null : r.email)}
                className="w-full p-3 flex items-center justify-between hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                  <div className="text-left">
                    <p className="text-sm font-semibold text-foreground">{r.name}</p>
                    <p className="text-[10px] text-muted-foreground">{r.email}{r.company ? ` · ${r.company}` : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] text-muted-foreground">{r.totalSignups} signup{r.totalSignups !== 1 ? 's' : ''}</p>
                    <div className="flex items-center gap-1">
                      {Object.entries(r.tierBreakdown).filter(([t]) => t !== 'free').map(([t, count]) => (
                        <span key={t} className={cn("text-[8px] font-bold uppercase px-1 py-0.5 rounded-full", TIER_BADGE[t] || TIER_BADGE.free)}>
                          {TIER_LABELS[t as SubscriptionTier] || t}: {count}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right min-w-[80px]">
                    <span className={cn(
                      "text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full",
                      r.rewardType === 'revenue_share' ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                    )}>
                      {r.rewardValue}% {r.rewardType === 'revenue_share' ? 'Rev Share' : 'Discount'}
                    </span>
                    <p className="font-mono text-sm font-bold text-amber-400 mt-0.5">{fmt(r.paymentDue)}/mo</p>
                  </div>
                </div>
              </button>

              {/* Expanded details */}
              {isExpanded && (
                <div className="border-t border-border px-4 pb-4 space-y-4">
                  {/* Revenue summary */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
                    <div className="bg-muted/30 rounded-lg p-2.5">
                      <p className="text-[9px] text-muted-foreground uppercase">Monthly Revenue</p>
                      <p className="font-mono text-base font-bold text-profit">{fmt(r.totalMonthlyRevenue)}</p>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-2.5">
                      <p className="text-[9px] text-muted-foreground uppercase">Revenue Share ({r.rewardValue}%)</p>
                      <p className="font-mono text-base font-bold text-amber-400">{fmt(r.paymentDue)}</p>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-2.5">
                      <p className="text-[9px] text-muted-foreground uppercase">Total Generated</p>
                      <p className="font-mono text-base font-bold text-foreground">{fmt(r.totalRevenueGenerated)}</p>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-2.5">
                      <p className="text-[9px] text-muted-foreground uppercase">Active Codes</p>
                      <p className="font-mono text-base font-bold text-primary">{r.codes.filter(c => c.isActive).length}/{r.codes.length}</p>
                    </div>
                  </div>

                  {/* Billing cycle breakdown */}
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mb-2">Billing Cycle Breakdown</p>
                    <div className="flex gap-2 flex-wrap">
                      {Object.entries(r.billingCycleBreakdown).map(([cycle, count]) => (
                        <div key={cycle} className="flex items-center gap-1.5 bg-muted/30 rounded-lg px-2.5 py-1.5">
                          <Calendar className="w-3 h-3 text-muted-foreground" />
                          <span className="text-xs font-medium text-foreground capitalize">{cycle}</span>
                          <Badge variant="secondary" className="text-[9px] h-4 px-1">{count}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Signup timeline chart */}
                  {r.monthlySignups.length > 1 && (
                    <div>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mb-2">Signup Trend</p>
                      <div className="h-32">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={r.monthlySignups}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} />
                            <YAxis tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }} />
                            <Tooltip
                              contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 11 }}
                              formatter={(value: number, name: string) => [name === 'revenue' ? fmt(value) : value, name === 'revenue' ? 'Revenue' : 'Signups']}
                            />
                            <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {/* Individual signups table */}
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mb-2">Individual Signups</p>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="text-left py-1.5 pr-2 font-medium">Email</th>
                            <th className="text-left py-1.5 px-1 font-medium">Tier</th>
                            <th className="text-left py-1.5 px-1 font-medium">Cycle</th>
                            <th className="text-right py-1.5 px-1 font-medium">Monthly Rev</th>
                            <th className="text-right py-1.5 px-1 font-medium">Your Share</th>
                            <th className="text-left py-1.5 pl-1 font-medium">Signed Up</th>
                          </tr>
                        </thead>
                        <tbody>
                          {r.signups.map((s, idx) => {
                            const share = r.rewardType === 'revenue_share' ? s.monthlyRevenue * (r.rewardValue / 100) : 0;
                            return (
                              <tr key={idx} className="border-b border-border/20">
                                <td className="py-1.5 pr-2 text-foreground">{s.email || '—'}</td>
                                <td className="py-1.5 px-1">
                                  <span className={cn("text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full", TIER_BADGE[s.tier] || TIER_BADGE.free)}>
                                    {TIER_LABELS[s.tier as SubscriptionTier] || s.tier}
                                  </span>
                                </td>
                                <td className="py-1.5 px-1 text-muted-foreground capitalize">{s.billingCycle}</td>
                                <td className="text-right py-1.5 px-1 font-mono text-foreground">{fmt(s.monthlyRevenue)}</td>
                                <td className="text-right py-1.5 px-1 font-mono text-amber-400">{fmt(share)}</td>
                                <td className="py-1.5 pl-1 text-muted-foreground">
                                  {s.signedUpAt ? format(new Date(s.signedUpAt), 'MMM d, yyyy') : '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-border">
                            <td colSpan={3} className="py-2 font-semibold text-foreground">Totals</td>
                            <td className="text-right py-2 font-mono font-bold text-profit">{fmt(r.totalMonthlyRevenue)}</td>
                            <td className="text-right py-2 font-mono font-bold text-amber-400">{fmt(r.paymentDue)}</td>
                            <td></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* Codes list */}
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold mb-2">Referral Codes</p>
                    <div className="flex gap-2 flex-wrap">
                      {r.codes.map(c => (
                        <div key={c.code} className={cn("flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 border", c.isActive ? "bg-profit/5 border-profit/20" : "bg-muted/30 border-border/30 opacity-60")}>
                          <code className="font-mono text-[10px] font-bold text-primary">{c.code}</code>
                          {c.isActive ? (
                            <Badge className="bg-profit/15 text-profit text-[8px] h-3.5 px-1">Active</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[8px] h-3.5 px-1">Inactive</Badge>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Print Report Button */}
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => handlePrintReport(r)}
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Generate Transparency Report
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ─── Totals ─── */}
      <div className="flex items-center justify-between p-3 bg-card border border-border rounded-xl">
        <span className="text-sm font-semibold text-foreground">Total Referrer Payments Due</span>
        <div className="text-right">
          <span className="font-mono text-base font-bold text-amber-400">{fmt(analysis.totalPaymentDue)}/mo</span>
          <p className="text-[9px] text-muted-foreground">from {fmt(analysis.totalMonthlyRevenue)}/mo referral revenue</p>
        </div>
      </div>

      {/* ─── Hidden printable report ─── */}
      {showReport && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
          <div ref={reportRef}>
            {analysis.referrerList.filter(r => r.email === showReport).map(r => (
              <div key={r.email}>
                <h1>Referrer Revenue Report — {r.name}</h1>
                <p style={{ color: '#64748b', fontSize: 13 }}>{r.email}{r.company ? ` · ${r.company}` : ''}</p>
                <p style={{ color: '#64748b', fontSize: 13 }}>Report Period: {format(new Date(), 'MMMM yyyy')} · Agreement: {r.rewardValue}% Revenue Share</p>

                <div className="summary" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, margin: '16px 0' }}>
                  <div style={{ padding: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#64748b' }}>Total Signups</div>
                    <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'monospace' }}>{r.totalSignups}</div>
                  </div>
                  <div style={{ padding: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#64748b' }}>Monthly Revenue</div>
                    <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'monospace' }}>{fmt(r.totalMonthlyRevenue)}</div>
                  </div>
                  <div style={{ padding: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#64748b' }}>Your Share ({r.rewardValue}%)</div>
                    <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'monospace', color: '#d97706' }}>{fmt(r.paymentDue)}</div>
                  </div>
                  <div style={{ padding: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                    <div style={{ fontSize: 10, textTransform: 'uppercase', color: '#64748b' }}>Total Generated</div>
                    <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'monospace' }}>{fmt(r.totalRevenueGenerated)}</div>
                  </div>
                </div>

                <h2>Tier Distribution</h2>
                <table>
                  <thead><tr><th>Tier</th><th>Subscribers</th><th>Est. Monthly Revenue</th></tr></thead>
                  <tbody>
                    {Object.entries(r.tierBreakdown).map(([tier, count]) => (
                      <tr key={tier}>
                        <td style={{ textTransform: 'capitalize' }}>{TIER_LABELS[tier as SubscriptionTier] || tier}</td>
                        <td>{count}</td>
                        <td>{fmt(count * getMonthlyRevenue(tier as SubscriptionTier, 'monthly'))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <h2>Subscriber Details</h2>
                <table>
                  <thead><tr><th>Email</th><th>Tier</th><th>Billing Cycle</th><th>Monthly Rev</th><th>Your Share</th><th>Sign-up Date</th></tr></thead>
                  <tbody>
                    {r.signups.map((s, idx) => {
                      const share = r.rewardType === 'revenue_share' ? s.monthlyRevenue * (r.rewardValue / 100) : 0;
                      return (
                        <tr key={idx}>
                          <td>{s.email || '—'}</td>
                          <td style={{ textTransform: 'capitalize' }}>{TIER_LABELS[s.tier as SubscriptionTier] || s.tier}</td>
                          <td style={{ textTransform: 'capitalize' }}>{s.billingCycle}</td>
                          <td>{fmt(s.monthlyRevenue)}</td>
                          <td style={{ color: '#d97706' }}>{fmt(share)}</td>
                          <td>{s.signedUpAt ? format(new Date(s.signedUpAt), 'MMM d, yyyy') : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ fontWeight: 700 }}>
                      <td colSpan={3}>Totals</td>
                      <td>{fmt(r.totalMonthlyRevenue)}</td>
                      <td style={{ color: '#d97706' }}>{fmt(r.paymentDue)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>

                <h2>Referral Codes</h2>
                <table>
                  <thead><tr><th>Code</th><th>Status</th><th>Start Date</th></tr></thead>
                  <tbody>
                    {r.codes.map(c => (
                      <tr key={c.code}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{c.code}</td>
                        <td>{c.isActive ? '✅ Active' : '⏸ Inactive'}</td>
                        <td>{c.startsAt ? format(new Date(c.startsAt), 'MMM d, yyyy') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
