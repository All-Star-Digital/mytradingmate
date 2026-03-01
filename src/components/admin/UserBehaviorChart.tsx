import { useMemo, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, PieChart, Pie, Cell
} from 'recharts';
import { ArrowUpRight, ArrowDownRight, UserX, UserPlus, TrendingUp, Activity } from 'lucide-react';
import { TIER_LABELS, type SubscriptionTier } from '@/lib/tierConfig';

interface TierChangeEvent {
  id: string;
  user_id: string;
  user_email: string;
  previous_tier: string;
  new_tier: string;
  change_type: string;
  revenue_delta: number;
  effective_date: string;
}

interface UserBehaviorChartProps {
  totalUsers: number;
  premiumCount: number;
  freeCount: number;
}

const CHART_COLORS = {
  upgrade: 'hsl(142 76% 36%)',
  downgrade: 'hsl(0 84% 60%)',
  cancellation: 'hsl(0 72% 51%)',
  reactivation: 'hsl(210 100% 50%)',
};

const BEHAVIOR_COLORS = [
  'hsl(var(--primary))',
  'hsl(142 76% 36%)',
  'hsl(0 84% 60%)',
  'hsl(210 100% 50%)',
];

export default function UserBehaviorChart({ totalUsers, premiumCount, freeCount }: UserBehaviorChartProps) {
  const [events, setEvents] = useState<TierChangeEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('tier_change_events')
        .select('*')
        .order('effective_date', { ascending: true })
        .limit(500);
      setEvents((data as TierChangeEvent[]) || []);
      setLoading(false);
    })();
  }, []);

  const analysis = useMemo(() => {
    const now = new Date();
    const months: string[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    }

    // Monthly behavior breakdown
    const monthlyData = months.map(month => {
      const monthEvents = events.filter(e => e.effective_date.startsWith(month));
      const upgrades = monthEvents.filter(e => e.change_type === 'upgrade').length;
      const downgrades = monthEvents.filter(e => e.change_type === 'downgrade').length;
      const cancellations = monthEvents.filter(e => e.change_type === 'cancellation').length;
      const reactivations = monthEvents.filter(e => e.change_type === 'reactivation').length;
      return {
        month: month.substring(5) + '/' + month.substring(2, 4),
        upgrades,
        downgrades,
        cancellations,
        reactivations,
      };
    });

    // Revenue impact over time
    const revenueImpact = months.map(month => {
      const monthEvents = events.filter(e => e.effective_date.startsWith(month));
      const expansion = monthEvents.filter(e => e.revenue_delta > 0).reduce((s, e) => s + Number(e.revenue_delta), 0);
      const contraction = monthEvents.filter(e => e.revenue_delta < 0).reduce((s, e) => s + Math.abs(Number(e.revenue_delta)), 0);
      return {
        month: month.substring(5) + '/' + month.substring(2, 4),
        expansion: Math.round(expansion * 100) / 100,
        contraction: Math.round(contraction * 100) / 100,
        net: Math.round((expansion - contraction) * 100) / 100,
      };
    });

    // Summary stats
    const totalUpgrades = events.filter(e => e.change_type === 'upgrade').length;
    const totalDowngrades = events.filter(e => e.change_type === 'downgrade').length;
    const totalCancellations = events.filter(e => e.change_type === 'cancellation').length;
    const totalReactivations = events.filter(e => e.change_type === 'reactivation').length;
    const conversionRate = totalUsers > 0 ? Math.round((premiumCount / totalUsers) * 100) : 0;

    // Pie data for change type distribution
    const pieData = [
      { name: 'Upgrades', value: totalUpgrades, color: CHART_COLORS.upgrade },
      { name: 'Downgrades', value: totalDowngrades, color: CHART_COLORS.downgrade },
      { name: 'Cancellations', value: totalCancellations, color: CHART_COLORS.cancellation },
      { name: 'Reactivations', value: totalReactivations, color: CHART_COLORS.reactivation },
    ].filter(d => d.value > 0);

    return { monthlyData, revenueImpact, totalUpgrades, totalDowngrades, totalCancellations, totalReactivations, conversionRate, pieData };
  }, [events, totalUsers, premiumCount]);

  if (loading) return <div className="text-sm text-muted-foreground text-center py-4">Loading behavior data…</div>;

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Upgrades', value: analysis.totalUpgrades, icon: <ArrowUpRight className="w-4 h-4" />, color: 'text-profit' },
          { label: 'Downgrades', value: analysis.totalDowngrades, icon: <ArrowDownRight className="w-4 h-4" />, color: 'text-destructive' },
          { label: 'Cancellations', value: analysis.totalCancellations, icon: <UserX className="w-4 h-4" />, color: 'text-destructive' },
          { label: 'Reactivations', value: analysis.totalReactivations, icon: <UserPlus className="w-4 h-4" />, color: 'text-primary' },
          { label: 'Conversion Rate', value: `${analysis.conversionRate}%`, icon: <TrendingUp className="w-4 h-4" />, color: 'text-primary' },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-3">
            <div className={cn('flex items-center gap-1.5 mb-1', s.color)}>
              {s.icon}
              <span className="text-[10px] text-muted-foreground uppercase">{s.label}</span>
            </div>
            <p className="text-xl font-bold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Tier Migrations Over Time */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              Tier Migrations Over Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analysis.monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="upgrades" fill={CHART_COLORS.upgrade} name="Upgrades" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="downgrades" fill={CHART_COLORS.downgrade} name="Downgrades" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="cancellations" fill={CHART_COLORS.cancellation} name="Cancellations" radius={[2, 2, 0, 0]} stackId="churn" />
                  <Bar dataKey="reactivations" fill={CHART_COLORS.reactivation} name="Reactivations" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue Impact (Expansion vs Contraction) */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-profit" />
              Revenue Impact (Expansion vs Contraction)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analysis.revenueImpact}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={v => `$${v}`} />
                  <Tooltip
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                    formatter={(value: number, name: string) => [`$${value.toFixed(2)}`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="expansion" stroke={CHART_COLORS.upgrade} strokeWidth={2} name="Expansion" dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="contraction" stroke={CHART_COLORS.downgrade} strokeWidth={2} name="Contraction" dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="net" stroke="hsl(var(--primary))" strokeWidth={2.5} name="Net MRR Change" dot={{ r: 3 }} strokeDasharray="5 5" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Distribution Pie + Recent Events */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Change Type Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {analysis.pieData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No tier change events recorded yet</p>
            ) : (
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={analysis.pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={70} dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}>
                      {analysis.pieData.map((d, i) => (
                        <Cell key={i} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Recent Tier Changes</CardTitle>
          </CardHeader>
          <CardContent>
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No events yet — changes will appear as users upgrade or downgrade.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {events.slice(-10).reverse().map(e => (
                  <div key={e.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/30 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      {e.change_type === 'upgrade' && <ArrowUpRight className="w-3.5 h-3.5 text-profit shrink-0" />}
                      {e.change_type === 'downgrade' && <ArrowDownRight className="w-3.5 h-3.5 text-destructive shrink-0" />}
                      {e.change_type === 'cancellation' && <UserX className="w-3.5 h-3.5 text-destructive shrink-0" />}
                      {e.change_type === 'reactivation' && <UserPlus className="w-3.5 h-3.5 text-primary shrink-0" />}
                      <span className="text-foreground truncate">{e.user_email || 'Unknown'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant="outline" className="text-[9px] py-0">{TIER_LABELS[e.previous_tier as SubscriptionTier] || e.previous_tier}</Badge>
                      <span className="text-muted-foreground">→</span>
                      <Badge variant="outline" className="text-[9px] py-0">{TIER_LABELS[e.new_tier as SubscriptionTier] || e.new_tier}</Badge>
                      <span className={cn('font-mono', Number(e.revenue_delta) >= 0 ? 'text-profit' : 'text-destructive')}>
                        {Number(e.revenue_delta) >= 0 ? '+' : ''}{`$${Number(e.revenue_delta).toFixed(2)}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
