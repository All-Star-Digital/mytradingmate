import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DollarSign, TrendingUp, Users, AlertTriangle, ArrowRight } from 'lucide-react';
import { TIER_PRICING, TIER_LABELS, type SubscriptionTier } from '@/lib/tierConfig';
import { cn } from '@/lib/utils';

interface UserData {
  id: string;
  email: string;
  displayName: string;
  subscriptionTier: SubscriptionTier;
  billingCycle: string;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  isPremium: boolean;
}

interface RevenueSectionProps {
  users: UserData[];
}

const TIER_BADGE_CLASSES: Record<string, string> = {
  bronze: 'bg-amber-700/15 text-amber-700',
  silver: 'bg-slate-400/15 text-slate-400',
  gold: 'bg-yellow-500/15 text-yellow-500',
  platinum: 'bg-violet-400/15 text-violet-400',
  free: 'bg-muted text-muted-foreground',
};

const CYCLE_LABEL: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

function getMonthlyRevenue(tier: SubscriptionTier, cycle: string): number {
  if (tier === 'free') return 0;
  const pricing = TIER_PRICING[tier];
  if (!pricing) return 0;
  switch (cycle) {
    case 'yearly': return pricing.yearly / 12;
    case 'quarterly': return pricing.quarterly / 3;
    default: return pricing.monthly;
  }
}

export default function RevenueSection({ users }: RevenueSectionProps) {
  const analysis = useMemo(() => {
    const paidTiers: SubscriptionTier[] = ['bronze', 'silver', 'gold', 'platinum'];
    const now = new Date();

    // Revenue by tier
    const tierBreakdown = paidTiers.map(tier => {
      const tierUsers = users.filter(u => u.subscriptionTier === tier);
      const byBilling: Record<string, typeof tierUsers> = { monthly: [], quarterly: [], yearly: [] };
      tierUsers.forEach(u => {
        const cycle = u.billingCycle || 'monthly';
        if (!byBilling[cycle]) byBilling[cycle] = [];
        byBilling[cycle].push(u);
      });
      const monthlyRevenue = tierUsers.reduce((sum, u) => sum + getMonthlyRevenue(tier, u.billingCycle || 'monthly'), 0);
      return { tier, count: tierUsers.length, byBilling, monthlyRevenue };
    });

    const totalMonthlyRevenue = tierBreakdown.reduce((s, t) => s + t.monthlyRevenue, 0);
    const totalAnnualRevenue = totalMonthlyRevenue * 12;
    const totalSubscribers = tierBreakdown.reduce((s, t) => s + t.count, 0);

    // Churned users: had a subscription that expired
    const churned = users.filter(u => {
      if (u.subscriptionTier !== 'free') return false;
      if (!u.subscriptionExpiresAt) return false;
      return new Date(u.subscriptionExpiresAt) < now;
    });

    // Client flow: group subscribers by tier + billing cycle
    const flowData = paidTiers.map(tier => {
      const tierUsers = users.filter(u => u.subscriptionTier === tier);
      return {
        tier,
        monthly: tierUsers.filter(u => (u.billingCycle || 'monthly') === 'monthly').length,
        quarterly: tierUsers.filter(u => u.billingCycle === 'quarterly').length,
        yearly: tierUsers.filter(u => u.billingCycle === 'yearly').length,
      };
    });

    return { tierBreakdown, totalMonthlyRevenue, totalAnnualRevenue, totalSubscribers, churned, flowData };
  }, [users]);

  const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-4">
      {/* Total Revenue Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-5 h-5 text-profit" />
          </div>
          <p className="text-2xl font-bold text-foreground">{fmt(analysis.totalMonthlyRevenue)}</p>
          <p className="text-xs text-muted-foreground">Monthly Revenue</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-5 h-5 text-primary" />
          </div>
          <p className="text-2xl font-bold text-foreground">{fmt(analysis.totalAnnualRevenue)}</p>
          <p className="text-xs text-muted-foreground">Projected Annual</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users className="w-5 h-5 text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-foreground">{analysis.totalSubscribers}</p>
          <p className="text-xs text-muted-foreground">Active Subscribers</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
          </div>
          <p className="text-2xl font-bold text-foreground">{analysis.churned.length}</p>
          <p className="text-xs text-muted-foreground">Churned Users</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Revenue by Tier */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-profit" />
              Revenue by Tier
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {analysis.tierBreakdown.map(tb => (
              <div key={tb.tier} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/30">
                <div className="flex items-center gap-3">
                  <Badge className={cn('text-xs font-bold uppercase', TIER_BADGE_CLASSES[tb.tier])}>
                    {TIER_LABELS[tb.tier]}
                  </Badge>
                  <span className="text-sm text-muted-foreground">{tb.count} user{tb.count !== 1 ? 's' : ''}</span>
                </div>
                <div className="text-right">
                  <p className="font-mono text-sm font-bold text-foreground">{fmt(tb.monthlyRevenue)}<span className="text-muted-foreground font-normal">/mo</span></p>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <p className="text-sm font-semibold text-foreground">Total</p>
              <p className="font-mono text-sm font-bold text-profit">{fmt(analysis.totalMonthlyRevenue)}/mo</p>
            </div>
          </CardContent>
        </Card>

        {/* Client Flow by Billing Cycle */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              Client Flow — Tier × Billing Cycle
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left py-2 pr-3 font-medium">Tier</th>
                    <th className="text-center py-2 px-2 font-medium">Monthly</th>
                    <th className="text-center py-2 px-2 font-medium">Quarterly</th>
                    <th className="text-center py-2 px-2 font-medium">Yearly</th>
                    <th className="text-center py-2 pl-2 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.flowData.map(row => (
                    <tr key={row.tier} className="border-b border-border/30">
                      <td className="py-2.5 pr-3">
                        <Badge className={cn('text-[10px] font-bold uppercase', TIER_BADGE_CLASSES[row.tier])}>
                          {TIER_LABELS[row.tier as SubscriptionTier]}
                        </Badge>
                      </td>
                      <td className="text-center py-2.5 px-2">
                        <span className={cn('font-mono text-sm', row.monthly > 0 ? 'text-foreground font-bold' : 'text-muted-foreground')}>{row.monthly}</span>
                      </td>
                      <td className="text-center py-2.5 px-2">
                        <span className={cn('font-mono text-sm', row.quarterly > 0 ? 'text-foreground font-bold' : 'text-muted-foreground')}>{row.quarterly}</span>
                      </td>
                      <td className="text-center py-2.5 px-2">
                        <span className={cn('font-mono text-sm', row.yearly > 0 ? 'text-foreground font-bold' : 'text-muted-foreground')}>{row.yearly}</span>
                      </td>
                      <td className="text-center py-2.5 pl-2">
                        <span className="font-mono text-sm font-bold text-primary">{row.monthly + row.quarterly + row.yearly}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Churned Users */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-destructive" />
            Churned Users
            {analysis.churned.length > 0 && (
              <Badge variant="destructive" className="text-[10px]">{analysis.churned.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {analysis.churned.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No churned users — all subscribers are active! 🎉</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {analysis.churned.map(u => (
                <div key={u.id} className="flex items-center justify-between p-3 rounded-lg bg-destructive/5 border border-destructive/20">
                  <div>
                    <p className="text-sm font-medium text-foreground">{u.email}</p>
                    {u.displayName && <p className="text-xs text-muted-foreground">{u.displayName}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">
                      Expired: {u.subscriptionExpiresAt ? new Date(u.subscriptionExpiresAt).toLocaleDateString() : '—'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
