import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Rocket, Calendar, Clock, CheckCircle2, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface Feature {
  id: string;
  title: string;
  description: string;
  release_date: string | null;
  status: string;
  sort_order: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  planned: { label: "Planned", color: "bg-blue-500/10 text-blue-400 border-blue-500/30", icon: Clock },
  in_progress: { label: "In Progress", color: "bg-amber-500/10 text-amber-400 border-amber-500/30", icon: Sparkles },
  beta: { label: "Beta", color: "bg-purple-500/10 text-purple-400 border-purple-500/30", icon: Rocket },
  released: { label: "Released", color: "bg-accent/10 text-accent border-accent/30", icon: CheckCircle2 },
};

const ComingSoonPage = () => {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("coming_soon_features")
        .select("id, title, description, release_date, status, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (data) setFeatures(data as any);
      setLoading(false);
    };
    load();
  }, []);

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl mx-auto">
      <div className="text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
          <Rocket className="w-7 h-7 text-primary" />
        </div>
        <h1 className="text-3xl font-bold text-foreground">Coming Soon</h1>
        <p className="text-muted-foreground mt-2">Exciting new features on the way</p>
      </div>

      {loading ? (
        <p className="text-center text-muted-foreground py-12">Loading...</p>
      ) : features.length === 0 ? (
        <div className="text-center py-12">
          <Rocket className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground">No upcoming features announced yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {features.map((feature, i) => {
            const statusConfig = STATUS_CONFIG[feature.status] || STATUS_CONFIG.planned;
            const StatusIcon = statusConfig.icon;
            return (
              <Card key={feature.id} className="bg-card/80 backdrop-blur-sm border border-border/50 overflow-hidden animate-fade-in" style={{ animationDelay: `${i * 0.05}s` }}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <StatusIcon className="w-4.5 h-4.5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-sm text-foreground">{feature.title}</h3>
                        <Badge variant="outline" className={cn("text-[9px] px-1.5 py-0", statusConfig.color)}>
                          {statusConfig.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{feature.description}</p>
                      {feature.release_date && (
                        <p className="text-[10px] text-muted-foreground/70 mt-2 flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Expected: {format(new Date(feature.release_date + "T00:00:00"), "MMMM yyyy")}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ComingSoonPage;
