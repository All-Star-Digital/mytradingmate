import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Mail, CheckCircle2, XCircle, Clock, RefreshCw, ChevronDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface EmailLog {
  id: string;
  recipient_email: string;
  subject: string;
  sender_type: string;
  email_category: string;
  status: string;
  resend_id: string;
  error_message: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

const EmailLogsSection = () => {
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 25;

  const fetchLogs = async () => {
    setLoading(true);
    let query = supabase
      .from("email_send_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (statusFilter) query = query.eq("status", statusFilter);
    if (search.trim()) query = query.or(`recipient_email.ilike.%${search.trim()}%,subject.ilike.%${search.trim()}%`);

    const { data } = await query;
    setLogs((data as EmailLog[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, [page, statusFilter, search]);

  const statusIcon = (status: string) => {
    switch (status) {
      case "sent": return <CheckCircle2 className="w-4 h-4 text-profit" />;
      case "failed": return <XCircle className="w-4 h-4 text-loss" />;
      default: return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const senderLabel = (type: string) => {
    const map: Record<string, string> = {
      alerts: "🔔 Alerts",
      hello: "👋 Hello",
      support: "🛟 Support",
      info: "ℹ️ Info",
      custom: "✉️ Custom",
    };
    return map[type] || type;
  };

  const sentCount = logs.filter(l => l.status === "sent").length;
  const failedCount = logs.filter(l => l.status === "failed").length;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors"
      >
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <Mail className="w-5 h-5 text-primary" />
          Email Delivery Log
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{logs.length}</span>
        </h2>
        <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="p-4 space-y-4">
          {/* Stats row */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 text-sm">
              <CheckCircle2 className="w-4 h-4 text-profit" />
              <span className="text-muted-foreground">Sent:</span>
              <span className="font-semibold text-foreground">{sentCount}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <XCircle className="w-4 h-4 text-loss" />
              <span className="text-muted-foreground">Failed:</span>
              <span className="font-semibold text-foreground">{failedCount}</span>
            </div>
            <Button size="sm" variant="ghost" onClick={() => { setPage(0); fetchLogs(); }} className="ml-auto">
              <RefreshCw className="w-4 h-4 mr-1" /> Refresh
            </Button>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(0); }}
                placeholder="Search email or subject..."
                className="pl-9 h-8 text-sm"
              />
            </div>
            {["sent", "failed"].map(s => (
              <button
                key={s}
                onClick={() => { setStatusFilter(statusFilter === s ? null : s); setPage(0); }}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
                  statusFilter === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"
                )}
              >
                {s === "sent" ? "✅ Sent" : "❌ Failed"}
              </button>
            ))}
          </div>

          {/* Logs table */}
          {loading ? (
            <p className="text-center text-muted-foreground text-sm py-4">Loading...</p>
          ) : logs.length === 0 ? (
            <p className="text-center text-muted-foreground text-sm py-4">No email logs found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-xs">
                    <th className="text-left py-2 px-2">Status</th>
                    <th className="text-left py-2 px-2">Recipient</th>
                    <th className="text-left py-2 px-2">Subject</th>
                    <th className="text-left py-2 px-2">Sender</th>
                    <th className="text-left py-2 px-2">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                      <td className="py-2 px-2">{statusIcon(log.status)}</td>
                      <td className="py-2 px-2 text-foreground font-mono text-xs max-w-[200px] truncate">{log.recipient_email}</td>
                      <td className="py-2 px-2 text-foreground max-w-[250px] truncate">{log.subject}</td>
                      <td className="py-2 px-2 text-muted-foreground text-xs">{senderLabel(log.sender_type)}</td>
                      <td className="py-2 px-2 text-muted-foreground text-xs whitespace-nowrap">
                        {format(new Date(log.created_at), "MMM d, HH:mm")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!loading && logs.length > 0 && (
            <div className="flex items-center justify-between">
              <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">Page {page + 1}</span>
              <Button size="sm" variant="outline" disabled={logs.length < PAGE_SIZE} onClick={() => setPage(p => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EmailLogsSection;
