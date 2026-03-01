import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, Clock, CheckCircle, UserPlus, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { differenceInHours, differenceInDays, format } from "date-fns";
import DripNotificationFlow from "./DripNotificationFlow";

interface TrialSignup {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  country_code: string;
  trial_start: string;
  trial_end: string;
  is_converted: boolean;
  created_at: string;
}

const TrialSignupsSection = () => {
  const [signups, setSignups] = useState<TrialSignup[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    fetchSignups();
  }, []);

  const fetchSignups = async () => {
    const { data } = await supabase
      .from("trial_signups")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setSignups(data as any);
    setLoading(false);
  };

  const activeTrials = signups.filter(s => !s.is_converted && new Date(s.trial_end) > new Date());
  const expiredTrials = signups.filter(s => !s.is_converted && new Date(s.trial_end) <= new Date());
  const converted = signups.filter(s => s.is_converted);

  const getTrialStatus = (s: TrialSignup) => {
    if (s.is_converted) return { label: "Converted", color: "text-accent bg-accent/10" };
    const end = new Date(s.trial_end);
    if (end <= new Date()) return { label: "Expired", color: "text-destructive bg-destructive/10" };
    const hoursLeft = differenceInHours(end, new Date());
    const daysLeft = differenceInDays(end, new Date());
    return { label: daysLeft > 0 ? `${daysLeft}d ${hoursLeft % 24}h left` : `${hoursLeft}h left`, color: "text-primary bg-primary/10" };
  };

  const stats = [
    { label: "Total Signups", value: signups.length, icon: UserPlus, color: "text-primary" },
    { label: "Active Trials", value: activeTrials.length, icon: Clock, color: "text-yellow-500" },
    { label: "Expired", value: expiredTrials.length, icon: Users, color: "text-muted-foreground" },
    { label: "Converted", value: converted.length, icon: CheckCircle, color: "text-accent" },
  ];

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors"
      >
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-primary" />
          Trial Signups & Mailing List
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{signups.length}</span>
        </h2>
        <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map((s) => (
              <div key={s.label} className="bg-muted/50 rounded-lg p-3 text-center">
                <s.icon className={cn("w-5 h-5 mx-auto mb-1", s.color)} />
                <p className="text-xl font-bold text-foreground">{loading ? "—" : s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Table */}
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading...</p>
          ) : signups.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No trial signups yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="text-left px-3 py-2 font-medium">Name</th>
                    <th className="text-left px-3 py-2 font-medium">Email</th>
                    <th className="text-left px-3 py-2 font-medium">Phone</th>
                    <th className="text-left px-3 py-2 font-medium">Signed Up</th>
                    <th className="text-left px-3 py-2 font-medium">Trial Status</th>
                  </tr>
                </thead>
                <tbody>
                  {signups.map((s) => {
                    const status = getTrialStatus(s);
                    return (
                      <tr key={s.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="px-3 py-2.5 font-medium text-foreground">{s.full_name || "—"}</td>
                        <td className="px-3 py-2.5 text-foreground">{s.email}</td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {s.phone ? `${s.country_code} ${s.phone}` : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-muted-foreground">
                          {format(new Date(s.created_at), "MMM d, yyyy h:mm a")}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold", status.color)}>
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Drip Notification Flow */}
          <DripNotificationFlow />
        </div>
      )}
    </div>
  );
};

export default TrialSignupsSection;
