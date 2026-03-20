import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";
import { Loader2, Filter, TrendingDown } from "lucide-react";
import EmailVerificationBreakdown from "./EmailVerificationBreakdown";
import { cn } from "@/lib/utils";
import { format, subDays } from "date-fns";

interface FunnelEvent {
  event_type: string;
  utm_campaign: string;
  utm_source: string;
  utm_medium: string;
  visitor_id: string;
  session_id: string;
  created_at: string;
  metadata: Record<string, unknown>;
}

const EVENT_LABELS: Record<string, string> = {
  page_view: "Page Views",
  hero_cta_click: "CTA Clicks",
  feature_expand: "Feature Previews",
  pricing_view: "Pricing Viewed",
  trial_form_open: "Form Opened",
  trial_form_start: "Form Started",
  trial_signup_complete: "Signups",
  newsletter_signup: "Newsletter",
  login_after_trial: "Login After Trial",
  subscription_started: "Subscribed",
};

const FUNNEL_ORDER = [
  "page_view",
  "hero_cta_click",
  "trial_form_open",
  "trial_form_start",
  "trial_signup_complete",
  "subscription_started",
];

const FUNNEL_COLORS = [
  "hsl(var(--primary))",
  "hsl(210, 80%, 55%)",
  "hsl(30, 90%, 55%)",
  "hsl(45, 90%, 50%)",
  "hsl(142, 76%, 36%)",
  "hsl(280, 70%, 55%)",
];

type DateRange = "7d" | "30d" | "90d" | "all";

const FunnelAnalytics = () => {
  const [events, setEvents] = useState<FunnelEvent[]>([]);
  const [trialSignups, setTrialSignups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>("30d");
  const [selectedCampaign, setSelectedCampaign] = useState<string>("all");
  const [adminCampaigns, setAdminCampaigns] = useState<string[]>([]);

  useEffect(() => {
    fetchEvents();
    fetchAdminCampaigns();
  }, [dateRange]);

  const fetchAdminCampaigns = async () => {
    const { data } = await supabase
      .from("admin_campaigns")
      .select("name")
      .order("name");
    setAdminCampaigns((data || []).map((c: any) => c.name));
  };

  const fetchEvents = async () => {
    setLoading(true);
    let query = supabase.from("funnel_events" as any).select("*").order("created_at", { ascending: false });
    let trialQuery = supabase.from("trial_signups").select("id, utm_source, utm_campaign, utm_medium, created_at, is_converted" as any).order("created_at", { ascending: false });

    if (dateRange !== "all") {
      const days = dateRange === "7d" ? 7 : dateRange === "30d" ? 30 : 90;
      const since = subDays(new Date(), days).toISOString();
      query = query.gte("created_at", since);
      trialQuery = trialQuery.gte("created_at", since);
    }

    const [{ data: eventsData }, { data: trialsData }] = await Promise.all([
      query.limit(10000),
      trialQuery.limit(5000),
    ]);
    setEvents((eventsData as any[]) || []);
    setTrialSignups((trialsData as any[]) || []);
    setLoading(false);
  };

  // Merge campaigns from UTM data + active admin campaigns
  const utmCampaigns = events.filter(e => e.utm_campaign).map(e => e.utm_campaign);
  const campaigns = [...new Set([...utmCampaigns, ...adminCampaigns])].sort();

  // Filter by campaign
  // For admin campaigns (not from UTM data), also include unattributed events
  const isAdminCampaign = adminCampaigns.includes(selectedCampaign);
  const filtered = selectedCampaign === "all"
    ? events
    : events.filter(e =>
        e.utm_campaign === selectedCampaign ||
        (isAdminCampaign && (!e.utm_campaign || e.utm_campaign === ""))
      );

  // Count unique visitors per event type
  const countByType = (type: string) => {
    const visitors = new Set(filtered.filter(e => e.event_type === type).map(e => e.visitor_id));
    return visitors.size;
  };

  // Count total events per type (not deduplicated)
  const totalByType = (type: string) => filtered.filter(e => e.event_type === type).length;

  // Funnel data — use total events for signup/subscription steps, unique visitors for top-of-funnel
  const TOTAL_COUNT_TYPES = ["trial_form_start", "trial_signup_complete", "subscription_started"];
  const funnelCount = (type: string) =>
    TOTAL_COUNT_TYPES.includes(type) ? totalByType(type) : countByType(type);

  const funnelData = FUNNEL_ORDER.map((type, i) => {
    const count = funnelCount(type);
    const prevCount = i > 0 ? funnelCount(FUNNEL_ORDER[i - 1]) : count;
    const rate = prevCount > 0 ? Math.round((count / prevCount) * 100) : 0;
    return {
      name: EVENT_LABELS[type] || type,
      count,
      rate: i === 0 ? 100 : rate,
      color: FUNNEL_COLORS[i],
    };
  });

  // All event type counts for overview
  const allTypeCounts = Object.keys(EVENT_LABELS).map(type => ({
    type,
    label: EVENT_LABELS[type],
    count: countByType(type),
    total: filtered.filter(e => e.event_type === type).length,
  }));

  // Per-campaign breakdown (enriched with trial_signups UTM data)
  const campaignBreakdown = campaigns.map(campaign => {
    const cEvents = events.filter(e => e.utm_campaign === campaign);
    const cTrials = trialSignups.filter((t: any) => t.utm_campaign === campaign);
    const uniqueVisitors = new Set(cEvents.map(e => e.visitor_id)).size;
    const signups = new Set(cEvents.filter(e => e.event_type === "trial_signup_complete").map(e => e.visitor_id)).size;
    const confirmedTrials = cTrials.length;
    const subs = new Set(cEvents.filter(e => e.event_type === "subscription_started").map(e => e.visitor_id)).size;
    const converted = cTrials.filter((t: any) => t.is_converted).length;
    return {
      campaign,
      visitors: uniqueVisitors,
      signups: Math.max(signups, confirmedTrials),
      confirmedTrials,
      subscriptions: Math.max(subs, converted),
      conversionRate: uniqueVisitors > 0 ? Math.round((Math.max(signups, confirmedTrials) / uniqueVisitors) * 100) : 0,
    };
  });

  // Top-level stats (enriched with trial_signups)
  const totalVisitors = new Set(filtered.map(e => e.visitor_id)).size;
  const totalSignups = Math.max(totalByType("trial_signup_complete"), trialSignups.length);
  const totalSubs = totalByType("subscription_started");
  const totalConverted = trialSignups.filter((t: any) => t.is_converted).length;
  const overallConversion = totalVisitors > 0 ? ((totalSignups / totalVisitors) * 100).toFixed(1) : "0";

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5 border border-border">
          {(["7d", "30d", "90d", "all"] as DateRange[]).map(r => (
            <button
              key={r}
              onClick={() => setDateRange(r)}
              className={cn("px-3 py-1.5 rounded-md text-xs font-medium transition-all", dateRange === r ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {r === "all" ? "All Time" : r}
            </button>
          ))}
        </div>

        {campaigns.length > 0 && (
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={selectedCampaign}
              onChange={e => setSelectedCampaign(e.target.value)}
              className="bg-muted border border-border rounded-lg px-3 py-1.5 text-xs text-foreground"
            >
              <option value="all">All Campaigns</option>
              {campaigns.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Unique Visitors", value: totalVisitors, color: "text-primary" },
          { label: "Trial Signups", value: totalSignups, color: "text-accent" },
          { label: "Subscriptions", value: Math.max(totalSubs, totalConverted), color: "text-emerald-500" },
          { label: "Signup Rate", value: `${overallConversion}%`, color: "text-yellow-500" },
        ].map(s => (
          <div key={s.label} className="bg-muted/50 rounded-lg p-3 text-center">
            <p className={cn("text-xl font-bold", s.color)}>{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Funnel Chart */}
      <div className="bg-card border border-border rounded-xl p-4">
        <h3 className="text-sm font-semibold text-foreground mb-4">Conversion Funnel</h3>
        {funnelData[0].count === 0 ? (
          <p className="text-center text-muted-foreground py-8 text-sm">No funnel data yet. Events will appear once visitors interact with the sales page.</p>
        ) : (
          <div className="space-y-2">
            {funnelData.map((step, i) => {
              const maxCount = funnelData[0].count || 1;
              const widthPct = Math.max((step.count / maxCount) * 100, 8);
              return (
                <div key={step.name} className="flex items-center gap-3">
                  <div className="w-28 text-xs text-muted-foreground text-right shrink-0">{step.name}</div>
                  <div className="flex-1 h-8 bg-muted/30 rounded-lg overflow-hidden relative">
                    <div
                      className="h-full rounded-lg transition-all duration-500 flex items-center px-3"
                      style={{ width: `${widthPct}%`, backgroundColor: step.color }}
                    >
                      <span className="text-xs font-bold text-white whitespace-nowrap">{step.count}</span>
                    </div>
                  </div>
                  <div className="w-14 text-xs font-medium text-right shrink-0">
                    {i > 0 ? (
                      <span className={cn(step.rate < 30 ? "text-destructive" : step.rate < 60 ? "text-yellow-500" : "text-accent")}>
                        {step.rate}%
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All Event Types Overview */}
      <div className="bg-card border border-border rounded-xl p-4">
        <h3 className="text-sm font-semibold text-foreground mb-3">Event Breakdown</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {allTypeCounts.map(e => (
            <div key={e.type} className="bg-muted/30 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">{e.label}</p>
              <p className="text-lg font-bold text-foreground">{e.count} <span className="text-xs font-normal text-muted-foreground">unique</span></p>
              <p className="text-[10px] text-muted-foreground">{e.total} total events</p>
            </div>
          ))}
        </div>
      </div>

      {/* Per-Campaign Breakdown */}
      {campaignBreakdown.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4">
          <h3 className="text-sm font-semibold text-foreground mb-3">Campaign Performance</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="text-left px-3 py-2 font-medium">Campaign</th>
                  <th className="text-right px-3 py-2 font-medium">Visitors</th>
                  <th className="text-right px-3 py-2 font-medium">Signups</th>
                  <th className="text-right px-3 py-2 font-medium">Trials</th>
                  <th className="text-right px-3 py-2 font-medium">Subscribed</th>
                  <th className="text-right px-3 py-2 font-medium">Conv. Rate</th>
                </tr>
              </thead>
              <tbody>
                {campaignBreakdown.map(c => (
                  <tr key={c.campaign} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-3 py-2.5 font-medium text-foreground">{c.campaign}</td>
                    <td className="px-3 py-2.5 text-right text-foreground">{c.visitors}</td>
                    <td className="px-3 py-2.5 text-right text-accent font-medium">{c.signups}</td>
                    <td className="px-3 py-2.5 text-right text-primary font-medium">{c.confirmedTrials}</td>
                    <td className="px-3 py-2.5 text-right text-emerald-500 font-medium">{c.subscriptions}</td>
                    <td className="px-3 py-2.5 text-right">
                      <span className={cn("font-bold", c.conversionRate >= 10 ? "text-accent" : c.conversionRate > 0 ? "text-yellow-500" : "text-muted-foreground")}>
                        {c.conversionRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* No campaign data hint */}
      {campaignBreakdown.length === 0 && events.length > 0 && (
        <div className="bg-muted/30 border border-border rounded-xl p-4 text-center text-sm text-muted-foreground">
          <p>No campaign data yet. Use UTM parameters in your links to track campaigns:</p>
          <code className="text-xs bg-muted px-2 py-1 rounded mt-2 inline-block text-foreground">
            mytradingmate.lovable.app/sales?utm_campaign=launch&utm_source=twitter
          </code>
        </div>
      )}

      {/* Email Verification Breakdown */}
      <EmailVerificationBreakdown />
    </div>
  );
};

export default FunnelAnalytics;
