import { useMemo, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ArrowRight, Info, DollarSign } from 'lucide-react';
import { TIER_LABELS, TIER_PRICING, type SubscriptionTier, type PaidTier } from '@/lib/tierConfig';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts';

interface TierChangeEvent {
  id: string;
  previous_tier: string;
  new_tier: string;
  change_type: string;
  revenue_delta: number;
  prorated_credit: number;
  prorated_charge: number;
  days_remaining_in_cycle: number;
  effective_date: string;
  user_email: string;
}

const TIER_BADGE_CLASSES: Record<string, string> = {
  bronze: 'bg-amber-700/15 text-amber-700',
  silver: 'bg-slate-400/15 text-slate-400',
  gold: 'bg-yellow-500/15 text-yellow-500',
  platinum: 'bg-violet-400/15 text-violet-400',
  free: 'bg-muted text-muted-foreground',
  no_charge: 'bg-emerald-500/15 text-emerald-500',
};

const TIERS_FOR_CHART: SubscriptionTier[] = ['bronze', 'silver', 'gold', 'platinum'];

export default function TierMigrationChart() {
  const [events, setEvents] = useState<TierChangeEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('tier_change_events')
        .select('*')
        .order('effective_date', { ascending: false })
        .limit(500);
      setEvents((data as TierChangeEvent[]) || []);
      setLoading(false);
    })();
  }, []);

  const analysis = useMemo(() => {
    // Build migration matrix: from → to counts
    const matrix: Record<string, Record<string, { count: number; totalDelta: number }>> = {};
    const allTiers = ['free', ...TIERS_FOR_CHART];

    allTiers.forEach(from => {
      matrix[from] = {};
      allTiers.forEach(to => {
        matrix[from][to] = { count: 0, totalDelta: 0 };
      });
    });

    events.forEach(e => {
      const from = e.previous_tier;
      const to = e.new_tier;
      if (matrix[from]?.[to]) {
        matrix[from][to].count++;
        matrix[from][to].totalDelta += Number(e.revenue_delta);
      }
    });

    // Most popular migration paths
    const paths: { from: string; to: string; count: number; delta: number }[] = [];
    allTiers.forEach(from => {
      allTiers.forEach(to => {
        if (from !== to && matrix[from][to].count > 0) {
          paths.push({ from, to, count: matrix[from][to].count, delta: matrix[from][to].totalDelta });
        }
      });
    });
    paths.sort((a, b) => b.count - a.count);

    // Chart: net movement per tier
    const tierNetFlow = TIERS_FOR_CHART.map(tier => {
      const inflow = events.filter(e => e.new_tier === tier).length;
      const outflow = events.filter(e => e.previous_tier === tier).length;
      return { tier: TIER_LABELS[tier], inflow, outflow, net: inflow - outflow };
    });

    // Total revenue impact from upgrades
    const totalExpansion = events
      .filter(e => e.change_type === 'upgrade')
      .reduce((s, e) => s + Number(e.revenue_delta), 0);
    const totalContraction = events
      .filter(e => e.change_type === 'downgrade' || e.change_type === 'cancellation')
      .reduce((s, e) => s + Math.abs(Number(e.revenue_delta)), 0);

    return { matrix, paths, tierNetFlow, totalExpansion, totalContraction, allTiers };
  }, [events]);

  const fmt = (n: number) => `$${Math.abs(n).toFixed(2)}`;

  if (loading) return <div className="text-sm text-muted-foreground text-center py-4">Loading migration data…</div>;

  return (
    <div className="space-y-4">
      {/* Revenue impact summary */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-profit mb-1">
            <DollarSign className="w-4 h-4" />
            <span className="text-[10px] uppercase text-muted-foreground">Expansion Revenue</span>
          </div>
          <p className="text-xl font-bold text-foreground">+{fmt(analysis.totalExpansion)}<span className="text-xs text-muted-foreground font-normal">/mo</span></p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 text-destructive mb-1">
            <DollarSign className="w-4 h-4" />
            <span className="text-[10px] uppercase text-muted-foreground">Contraction Revenue</span>
          </div>
          <p className="text-xl font-bold text-foreground">-{fmt(analysis.totalContraction)}<span className="text-xs text-muted-foreground font-normal">/mo</span></p>
        </div>
      </div>

      {/* Net Tier Flow Chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Net Tier Flow (Inflow vs Outflow)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analysis.tierNetFlow}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="tier" tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="inflow" fill="hsl(142 76% 36%)" name="Inflow" radius={[3, 3, 0, 0]} />
                <Bar dataKey="outflow" fill="hsl(0 84% 60%)" name="Outflow" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Top Migration Paths */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            Migration Paths
            <TooltipProvider>
              <UITooltip>
                <TooltipTrigger><Info className="w-3.5 h-3.5 text-muted-foreground" /></TooltipTrigger>
                <TooltipContent className="max-w-xs text-xs">Most common tier-to-tier transitions and their revenue impact</TooltipContent>
              </UITooltip>
            </TooltipProvider>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {analysis.paths.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No migrations recorded yet</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {analysis.paths.slice(0, 10).map((path, i) => (
                <div key={i} className="flex items-center justify-between p-2.5 rounded-lg bg-muted/30 border border-border/30">
                  <div className="flex items-center gap-2">
                    <Badge className={cn('text-[10px] font-bold uppercase', TIER_BADGE_CLASSES[path.from])}>
                      {TIER_LABELS[path.from as SubscriptionTier] || path.from}
                    </Badge>
                    <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                    <Badge className={cn('text-[10px] font-bold uppercase', TIER_BADGE_CLASSES[path.to])}>
                      {TIER_LABELS[path.to as SubscriptionTier] || path.to}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">{path.count} user{path.count !== 1 ? 's' : ''}</span>
                    <span className={cn('text-xs font-mono font-bold', path.delta >= 0 ? 'text-profit' : 'text-destructive')}>
                      {path.delta >= 0 ? '+' : '-'}{fmt(path.delta)}/mo
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Billing Rules Info Card */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2 text-primary">
            <Info className="w-4 h-4" />
            Billing Rules for Tier Changes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-muted-foreground">
          <div className="flex gap-2">
            <span className="font-bold text-foreground shrink-0 w-24">Upgrades:</span>
            <span>Prorated credit applied. Remaining days on old tier are credited, new tier is charged prorated from today. New billing cycle starts immediately.</span>
          </div>
          <div className="flex gap-2">
            <span className="font-bold text-foreground shrink-0 w-24">Downgrades:</span>
            <span>Takes effect at end of current billing period. User retains current tier access until renewal date, then auto-downgrades. No refund issued.</span>
          </div>
          <div className="flex gap-2">
            <span className="font-bold text-foreground shrink-0 w-24">Cancellations:</span>
            <span>Access continues until end of current billing period. Reverts to Free tier at expiry.</span>
          </div>
          <div className="flex gap-2">
            <span className="font-bold text-foreground shrink-0 w-24">Example:</span>
            <span>Silver ($9.99/mo) → Platinum ($24.99/mo) on day 15 of 30. Credit: $5.00 remaining. Charge: $12.50 prorated. Net due: $7.50. New cycle starts day 15.</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
