import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DollarSign, TrendingUp, Users, AlertTriangle, Crown, Gift, RefreshCw } from 'lucide-react';
import { TIER_PRICING, TIER_LABELS, type SubscriptionTier, type PaidTier } from '@/lib/tierConfig';
import { cn } from '@/lib/utils';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface UserData {
  id: string;
  email: string;
  displayName: string;
  subscriptionTier: SubscriptionTier;
  billingCycle: string;
  subscriptionStartedAt: string | null;
  subscriptionExpiresAt: string | null;
  isPremium: boolean;
  created_at?: string;
}

interface RevenueSectionProps {
  users: UserData[];
  onUserTierChange?: (userId: string, newTier: SubscriptionTier) => void;
}

const TIER_BADGE_CLASSES: Record<string, string> = {
  bronze: 'bg-amber-700/15 text-amber-700',
  silver: 'bg-slate-400/15 text-slate-400',
  gold: 'bg-yellow-500/15 text-yellow-500',
  platinum: 'bg-violet-400/15 text-violet-400',
  no_charge: 'bg-emerald-500/15 text-emerald-500',
  free: 'bg-muted text-muted-foreground',
};

const PAID_TIERS: PaidTier[] = ['bronze', 'silver', 'gold', 'platinum'];

function getMonthlyRevenue(tier: SubscriptionTier, cycle: string): number {
  if (tier === 'free' || tier === 'no_charge') return 0;
  const pricing = TIER_PRICING[tier as PaidTier];
  if (!pricing) return 0;
  switch (cycle) {
    case 'yearly': return pricing.yearly / 12;
    case 'quarterly': return pricing.quarterly / 3;
    default: return pricing.monthly;
  }
}

export default function RevenueSection({ users, onUserTierChange }: RevenueSectionProps) {
  const { toast } = useToast();
  const [reengagingUser, setReengagingUser] = useState<string | null>(null);
  const [reengageTier, setReengageTier] = useState<SubscriptionTier>('bronze');

  const analysis = useMemo(() => {
    const now = new Date();

    // Revenue by tier (paid tiers only)
    const tierBreakdown = PAID_TIERS.map(tier => {
      const tierUsers = users.filter(u => u.subscriptionTier === tier);
      const monthlyRevenue = tierUsers.reduce((sum, u) => sum + getMonthlyRevenue(tier, u.billingCycle || 'monthly'), 0);
      return { tier, count: tierUsers.length, monthlyRevenue };
    });

    // No charge users
    const noChargeUsers = users.filter(u => u.subscriptionTier === 'no_charge');

    const totalMonthlyRevenue = tierBreakdown.reduce((s, t) => s + t.monthlyRevenue, 0);
    const totalAnnualRevenue = totalMonthlyRevenue * 12;
    const totalSubscribers = tierBreakdown.reduce((s, t) => s + t.count, 0);

    // Churned users
    const churned = users.filter(u => {
      if (u.subscriptionTier !== 'free') return false;
      if (!u.subscriptionExpiresAt) return false;
      return new Date(u.subscriptionExpiresAt) < now;
    });

    // Client flow
    const flowData = PAID_TIERS.map(tier => {
      const tierUsers = users.filter(u => u.subscriptionTier === tier);
      return {
        tier,
        monthly: tierUsers.filter(u => (u.billingCycle || 'monthly') === 'monthly').length,
        quarterly: tierUsers.filter(u => u.billingCycle === 'quarterly').length,
        yearly: tierUsers.filter(u => u.billingCycle === 'yearly').length,
      };
    });

    // MRR trend - simulate last 12 months based on subscription start dates
    const months: string[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }

    const mrrData = months.map(month => {
      const monthEnd = new Date(month + '-28T23:59:59');
      let mrr = 0;
      users.forEach(u => {
        if (u.subscriptionTier === 'free' || u.subscriptionTier === 'no_charge') return;
        if (!u.subscriptionStartedAt) return;
        const started = new Date(u.subscriptionStartedAt);
        if (started > monthEnd) return;
        if (u.subscriptionExpiresAt) {
          const expired = new Date(u.subscriptionExpiresAt);
          if (expired < new Date(month + '-01')) return;
        }
        mrr += getMonthlyRevenue(u.subscriptionTier, u.billingCycle || 'monthly');
      });
      return { month: month.substring(5) + '/' + month.substring(2, 4), mrr: Math.round(mrr * 100) / 100 };
    });

    return { tierBreakdown, noChargeUsers, totalMonthlyRevenue, totalAnnualRevenue, totalSubscribers, churned, flowData, mrrData };
  }, [users]);

  const fmt = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const handleReengage = async (userId: string, tier: SubscriptionTier) => {
    setReengagingUser(userId);
    try {
      await supabase.functions.invoke('toggle-premium', {
        body: { targetUserId: userId, subscriptionTier: tier },
      });
      onUserTierChange?.(userId, tier);
      toast({ title: '✅ User re-engaged', description: `Tier updated to ${TIER_LABELS[tier]}` });
    } catch {
      toast({ title: 'Error', description: 'Failed to update tier', variant: 'destructive' });
    }
    setReengagingUser(null);
  };

  return (
    <div className="space-y-4">
      {/* Total Revenue Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <DollarSign className="w-5 h-5 text-profit mb-2" />
          <p className="text-2xl font-bold text-foreground">{fmt(analysis.totalMonthlyRevenue)}</p>
          <p className="text-xs text-muted-foreground">Monthly Revenue</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <TrendingUp className="w-5 h-5 text-primary mb-2" />
          <p className="text-2xl font-bold text-foreground">{fmt(analysis.totalAnnualRevenue)}</p>
          <p className="text-xs text-muted-foreground">Projected Annual</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <Users className="w-5 h-5 text-blue-400 mb-2" />
          <p className="text-2xl font-bold text-foreground">{analysis.totalSubscribers}</p>
          <p className="text-xs text-muted-foreground">Active Subscribers</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <Gift className="w-5 h-5 text-emerald-500 mb-2" />
          <p className="text-2xl font-bold text-foreground">{analysis.noChargeUsers.length}</p>
          <p className="text-xs text-muted-foreground">Admin Users</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <AlertTriangle className="w-5 h-5 text-destructive mb-2" />
          <p className="text-2xl font-bold text-foreground">{analysis.churned.length}</p>
          <p className="text-xs text-muted-foreground">Churned Users</p>
        </div>
      </div>

      {/* MRR Trend Chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Monthly Recurring Revenue (MRR)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analysis.mrrData}>
                <defs>
                  <linearGradient id="mrrGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={v => `$${v}`} />
                <Tooltip
                  contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', fontSize: '12px' }}
                  labelStyle={{ color: 'hsl(var(--foreground))' }}
                  formatter={(value: number) => [fmt(value), 'MRR']}
                />
                <Area type="monotone" dataKey="mrr" stroke="hsl(var(--primary))" fill="url(#mrrGradient)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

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
                    {TIER_LABELS[tb.tier as SubscriptionTier]}
                  </Badge>
                  <span className="text-sm text-muted-foreground">{tb.count} user{tb.count !== 1 ? 's' : ''}</span>
                </div>
                <p className="font-mono text-sm font-bold text-foreground">{fmt(tb.monthlyRevenue)}<span className="text-muted-foreground font-normal">/mo</span></p>
              </div>
            ))}
            {/* No Charge row */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
              <div className="flex items-center gap-3">
                <Badge className="text-xs font-bold uppercase bg-emerald-500/15 text-emerald-500">Admin</Badge>
                <span className="text-sm text-muted-foreground">{analysis.noChargeUsers.length} user{analysis.noChargeUsers.length !== 1 ? 's' : ''}</span>
              </div>
              <p className="font-mono text-sm font-bold text-emerald-500">$0.00<span className="text-muted-foreground font-normal">/mo</span></p>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border">
              <p className="text-sm font-semibold text-foreground">Total Paid Revenue</p>
              <p className="font-mono text-sm font-bold text-profit">{fmt(analysis.totalMonthlyRevenue)}/mo</p>
            </div>
          </CardContent>
        </Card>

        {/* Client Flow */}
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

      {/* No Charge Users */}
      {analysis.noChargeUsers.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Gift className="w-4 h-4 text-emerald-500" />
              No Charge / Admin Users
              <Badge className="text-[10px] bg-emerald-500/15 text-emerald-500">{analysis.noChargeUsers.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {analysis.noChargeUsers.map(u => (
                <div key={u.id} className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                  <div>
                    <p className="text-sm font-medium text-foreground">{u.email}</p>
                    {u.displayName && <p className="text-xs text-muted-foreground">{u.displayName}</p>}
                  </div>
                  <Badge className="text-[10px] bg-emerald-500/15 text-emerald-500">Full Access · Free</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Churned Users with Re-engagement */}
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
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {analysis.churned.map(u => (
                <div key={u.id} className="p-3 rounded-lg bg-destructive/5 border border-destructive/20">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <p className="text-sm font-medium text-foreground">{u.email}</p>
                      {u.displayName && <p className="text-xs text-muted-foreground">{u.displayName}</p>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Expired: {u.subscriptionExpiresAt ? new Date(u.subscriptionExpiresAt).toLocaleDateString() : '—'}
                    </p>
                  </div>
                  {/* Re-engagement actions */}
                  <div className="flex items-center gap-2 mt-2 pt-2 border-t border-destructive/10">
                    <Select
                      defaultValue="bronze"
                      onValueChange={(v) => setReengageTier(v as SubscriptionTier)}
                    >
                      <SelectTrigger className="h-7 text-xs w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="no_charge">⭐ No Charge</SelectItem>
                        <SelectItem value="bronze">Bronze</SelectItem>
                        <SelectItem value="silver">Silver</SelectItem>
                        <SelectItem value="gold">Gold</SelectItem>
                        <SelectItem value="platinum">Platinum</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
                      disabled={reengagingUser === u.id}
                      onClick={() => handleReengage(u.id, reengageTier)}
                    >
                      {reengagingUser === u.id ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Crown className="h-3 w-3" />
                      )}
                      Re-engage
                    </Button>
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
