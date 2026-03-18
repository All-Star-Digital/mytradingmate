import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Mail, CheckCircle, Clock, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface Subscriber {
  id: string;
  full_name: string;
  email: string;
  source: string;
  subscribed_at: string;
}

const EmailVerificationBreakdown = () => {
  const [sentCount, setSentCount] = useState(0);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [expandedList, setExpandedList] = useState<"sent" | "verified" | null>(null);
  const [listData, setListData] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCounts();
  }, []);

  const fetchCounts = async () => {
    setLoading(true);
    const [{ count: sent }, { count: verified }] = await Promise.all([
      (supabase.from("newsletter_subscribers") as any).select("*", { count: "exact", head: true }).eq("source", "verification_sent"),
      (supabase.from("newsletter_subscribers") as any).select("*", { count: "exact", head: true }).eq("source", "verification_verified"),
    ]);
    setSentCount(sent || 0);
    setVerifiedCount(verified || 0);
    setLoading(false);
  };

  const toggleList = async (type: "sent" | "verified") => {
    if (expandedList === type) {
      setExpandedList(null);
      return;
    }
    const source = type === "sent" ? "verification_sent" : "verification_verified";
    const { data } = await (supabase.from("newsletter_subscribers") as any)
      .select("id, full_name, email, source, subscribed_at")
      .eq("source", source)
      .order("subscribed_at", { ascending: false })
      .limit(50);
    setListData((data as Subscriber[]) || []);
    setExpandedList(type);
  };

  const total = sentCount + verifiedCount;
  const verifiedPct = total > 0 ? Math.round((verifiedCount / total) * 100) : 0;
  const pendingPct = total > 0 ? 100 - verifiedPct : 0;

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Email Verification</h3>

      {loading ? (
        <p className="text-sm text-muted-foreground text-center py-4">Loading...</p>
      ) : total === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">No verification data yet.</p>
      ) : (
        <>
          {/* Summary bar */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-6 bg-muted/30 rounded-lg overflow-hidden flex">
              <div
                className="h-full bg-emerald-500 transition-all duration-500 flex items-center justify-center"
                style={{ width: `${verifiedPct}%` }}
              >
                {verifiedPct > 15 && <span className="text-[10px] font-bold text-white">{verifiedPct}%</span>}
              </div>
              <div
                className="h-full bg-amber-500 transition-all duration-500 flex items-center justify-center"
                style={{ width: `${pendingPct}%` }}
              >
                {pendingPct > 15 && <span className="text-[10px] font-bold text-white">{pendingPct}%</span>}
              </div>
            </div>
            <span className="text-xs text-muted-foreground shrink-0">{total} total</span>
          </div>

          {/* Cards */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => toggleList("verified")}
              className={cn(
                "bg-muted/30 rounded-lg p-3 text-left transition-all hover:bg-muted/50 border",
                expandedList === "verified" ? "border-emerald-500/40" : "border-transparent"
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-xs text-muted-foreground">Verified</span>
                </div>
                {expandedList === "verified" ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
              </div>
              <p className="text-lg font-bold text-foreground mt-1">{verifiedCount}</p>
            </button>

            <button
              onClick={() => toggleList("sent")}
              className={cn(
                "bg-muted/30 rounded-lg p-3 text-left transition-all hover:bg-muted/50 border",
                expandedList === "sent" ? "border-amber-500/40" : "border-transparent"
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                  <span className="text-xs text-muted-foreground">Pending</span>
                </div>
                {expandedList === "sent" ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
              </div>
              <p className="text-lg font-bold text-foreground mt-1">{sentCount}</p>
            </button>
          </div>

          {/* Expanded list */}
          {expandedList && (
            <div className="border border-border rounded-lg overflow-hidden max-h-64 overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b border-border">
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">Name</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">Email</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {listData.length === 0 ? (
                    <tr><td colSpan={3} className="text-center py-4 text-muted-foreground text-xs">No entries</td></tr>
                  ) : (
                    listData.map(sub => (
                      <tr key={sub.id} className="border-b border-border/50 last:border-0 hover:bg-muted/20">
                        <td className="px-3 py-2 text-foreground text-xs">{sub.full_name || "—"}</td>
                        <td className="px-3 py-2 text-muted-foreground text-xs">{sub.email}</td>
                        <td className="px-3 py-2 text-muted-foreground text-xs whitespace-nowrap">
                          {format(new Date(sub.subscribed_at), "dd MMM yyyy")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default EmailVerificationBreakdown;
