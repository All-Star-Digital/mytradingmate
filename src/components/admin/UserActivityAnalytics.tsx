import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { Activity, Search, Eye, MousePointer, Clock, User } from "lucide-react";

interface ActivityEvent {
  id: string;
  user_id: string;
  event_type: string;
  section: string;
  element: string;
  page_url: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface UserInfo {
  id: string;
  email: string;
  displayName: string;
}

const SECTION_COLORS = [
  "hsl(var(--primary))",
  "hsl(142 76% 36%)",
  "hsl(210 100% 50%)",
  "hsl(0 84% 60%)",
  "hsl(45 93% 47%)",
  "hsl(280 67% 50%)",
  "hsl(160 60% 45%)",
  "hsl(340 75% 55%)",
  "hsl(200 80% 50%)",
  "hsl(30 90% 55%)",
];

export default function UserActivityAnalytics({ users }: { users: UserInfo[] }) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("user_activity_events" as any)
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);
      setEvents((data as unknown as ActivityEvent[]) || []);
      setLoading(false);
    })();
  }, []);

  const userMap = useMemo(() => {
    const map: Record<string, UserInfo> = {};
    users.forEach((u) => (map[u.id] = u));
    return map;
  }, [users]);

  const analysis = useMemo(() => {
    // Section popularity (aggregate)
    const sectionCounts: Record<string, number> = {};
    events.forEach((e) => {
      if (e.section) sectionCounts[e.section] = (sectionCounts[e.section] || 0) + 1;
    });
    const sectionData = Object.entries(sectionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(([name, value], i) => ({
        name: name.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        value,
        color: SECTION_COLORS[i % SECTION_COLORS.length],
      }));

    // Event type distribution
    const typeCounts: Record<string, number> = {};
    events.forEach((e) => {
      typeCounts[e.event_type] = (typeCounts[e.event_type] || 0) + 1;
    });
    const typeData = Object.entries(typeCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({
        name: name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        value,
        color: SECTION_COLORS[i % SECTION_COLORS.length],
      }));

    // Per-user event counts
    const userCounts: Record<string, number> = {};
    events.forEach((e) => {
      userCounts[e.user_id] = (userCounts[e.user_id] || 0) + 1;
    });
    const topUsers = Object.entries(userCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([userId, count]) => ({
        userId,
        count,
        email: userMap[userId]?.email || "Unknown",
        displayName: userMap[userId]?.displayName || "",
      }));

    // Activity by hour of day
    const hourCounts = new Array(24).fill(0);
    events.forEach((e) => {
      const hour = new Date(e.created_at).getHours();
      hourCounts[hour]++;
    });
    const hourData = hourCounts.map((count, hour) => ({
      hour: `${hour.toString().padStart(2, "0")}:00`,
      count,
    }));

    return { sectionData, typeData, topUsers, hourData, totalEvents: events.length };
  }, [events, userMap]);

  // Per-user activity log
  const userEvents = useMemo(() => {
    if (!selectedUserId) return [];
    return events
      .filter((e) => e.user_id === selectedUserId)
      .slice(0, 50);
  }, [events, selectedUserId]);

  const filteredUsers = useMemo(() => {
    if (!searchQuery) return analysis.topUsers;
    const q = searchQuery.toLowerCase();
    return analysis.topUsers.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q)
    );
  }, [analysis.topUsers, searchQuery]);

  if (loading)
    return (
      <div className="text-sm text-muted-foreground text-center py-4">
        Loading activity data…
      </div>
    );

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Total Events", value: analysis.totalEvents, icon: <Activity className="w-4 h-4" />, color: "text-primary" },
          { label: "Unique Sections", value: analysis.sectionData.length, icon: <Eye className="w-4 h-4" />, color: "text-profit" },
          { label: "Active Users", value: analysis.topUsers.length, icon: <User className="w-4 h-4" />, color: "text-blue-400" },
          { label: "Event Types", value: analysis.typeData.length, icon: <MousePointer className="w-4 h-4" />, color: "text-yellow-400" },
        ].map((s) => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-3">
            <div className={cn("flex items-center gap-1.5 mb-1", s.color)}>
              {s.icon}
              <span className="text-[10px] text-muted-foreground uppercase">{s.label}</span>
            </div>
            <p className="text-xl font-bold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Most Visited Sections */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Eye className="w-4 h-4 text-primary" />
              Most Popular Sections
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analysis.sectionData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                  />
                  <Bar dataKey="value" name="Interactions" radius={[0, 4, 4, 0]}>
                    {analysis.sectionData.map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Event Type Distribution */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <MousePointer className="w-4 h-4 text-primary" />
              Event Type Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            {analysis.typeData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No activity data yet</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analysis.typeData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={85}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                    >
                      {analysis.typeData.map((d, i) => (
                        <Cell key={i} fill={d.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity by Hour */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            Activity by Hour of Day
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analysis.hourData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="hour" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                />
                <Bar dataKey="count" fill="hsl(var(--primary))" name="Events" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Per-User Activity */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="w-4 h-4 text-primary" />
            Per-User Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-sm"
            />
          </div>

          <div className="space-y-1 max-h-64 overflow-y-auto">
            {filteredUsers.map((u) => (
              <button
                key={u.userId}
                onClick={() => setSelectedUserId(selectedUserId === u.userId ? null : u.userId)}
                className={cn(
                  "w-full flex items-center justify-between p-2.5 rounded-lg text-xs transition-colors",
                  selectedUserId === u.userId
                    ? "bg-primary/10 border border-primary/30"
                    : "bg-muted/30 border border-border/30 hover:bg-muted/50"
                )}
              >
                <div className="text-left min-w-0">
                  <span className="text-foreground font-medium truncate block">
                    {u.displayName || u.email}
                  </span>
                  {u.displayName && (
                    <span className="text-muted-foreground truncate block">{u.email}</span>
                  )}
                </div>
                <Badge variant="outline" className="text-[10px] shrink-0 ml-2">
                  {u.count} events
                </Badge>
              </button>
            ))}
            {filteredUsers.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No matching users</p>
            )}
          </div>

          {/* User Activity Timeline */}
          {selectedUserId && userEvents.length > 0 && (
            <div className="mt-4 border-t border-border pt-4">
              <h4 className="text-sm font-semibold text-foreground mb-3">
                Recent Activity —{" "}
                {userMap[selectedUserId]?.displayName || userMap[selectedUserId]?.email || "Unknown"}
              </h4>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {userEvents.map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-muted/20 border border-border/20 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge
                        variant="outline"
                        className={cn(
                          "text-[9px] py-0 shrink-0",
                          e.event_type === "page_view" && "border-primary/40 text-primary",
                          e.event_type === "button_click" && "border-accent/40 text-accent-foreground",
                          e.event_type === "form_submit" && "border-primary/40 text-primary",
                          e.event_type === "navigation" && "border-secondary/40 text-secondary-foreground"
                        )}
                      >
                        {e.event_type.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-foreground truncate font-medium">
                        {e.section.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                      </span>
                      {e.element && (
                        <span className="text-muted-foreground truncate">→ {e.element}</span>
                      )}
                    </div>
                    <span className="text-muted-foreground shrink-0 ml-2">
                      {new Date(e.created_at).toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
