import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, RefreshCw, Mail, AlertCircle, CheckCircle, Clock, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface EmailLog {
  id: string;
  recipient_email: string;
  subject: string;
  sender_type: string;
  email_category: string;
  status: string;
  error_message: string;
  resend_id: string;
  created_at: string;
}

type StatusFilter = "all" | "sent" | "failed" | "pending";

const AllEmailCopiesSection = () => {
  const [emails, setEmails] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const fetchEmails = async () => {
    setLoading(true);
    let query = supabase
      .from("email_send_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (statusFilter !== "all") {
      if (statusFilter === "failed") {
        query = query.in("status", ["failed", "dlq"]);
      } else {
        query = query.eq("status", statusFilter);
      }
    }

    const { data } = await query;
    setEmails((data as EmailLog[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchEmails(); }, [statusFilter, page]);

  const filtered = emails.filter(e =>
    e.recipient_email?.toLowerCase().includes(search.toLowerCase()) ||
    e.subject?.toLowerCase().includes(search.toLowerCase()) ||
    e.sender_type?.toLowerCase().includes(search.toLowerCase()) ||
    e.email_category?.toLowerCase().includes(search.toLowerCase())
  );

  const statusBadge = (status: string) => {
    const map: Record<string, { class: string; icon: typeof CheckCircle; label: string }> = {
      sent: { class: "bg-emerald-500/15 text-emerald-400", icon: CheckCircle, label: "Sent" },
      pending: { class: "bg-amber-500/15 text-amber-400", icon: Clock, label: "Pending" },
      failed: { class: "bg-destructive/15 text-destructive", icon: AlertCircle, label: "Failed" },
      dlq: { class: "bg-destructive/15 text-destructive", icon: AlertCircle, label: "Failed (DLQ)" },
      suppressed: { class: "bg-muted text-muted-foreground", icon: AlertCircle, label: "Suppressed" },
      bounced: { class: "bg-destructive/15 text-destructive", icon: AlertCircle, label: "Bounced" },
    };
    const s = map[status] || { class: "bg-muted text-muted-foreground", icon: Mail, label: status };
    const Icon = s.icon;
    return (
      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1", s.class)}>
        <Icon className="w-3 h-3" /> {s.label}
      </span>
    );
  };

  const filters: { key: StatusFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "sent", label: "Sent" },
    { key: "pending", label: "Pending" },
    { key: "failed", label: "Failed" },
  ];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {filters.map(f => (
          <button
            key={f.key}
            onClick={() => { setStatusFilter(f.key); setPage(0); }}
            className={cn(
              "px-4 py-2 rounded-xl border text-sm font-medium transition-all",
              statusFilter === f.key
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Search + Refresh */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by recipient, subject, sender..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 rounded-lg border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button onClick={fetchEmails} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors" title="Refresh">
          <RefreshCw className={cn("w-4 h-4 text-muted-foreground", loading && "animate-spin")} />
        </button>
        <span className="text-xs text-muted-foreground">
          {filtered.length} email{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Table */}
      <div className="border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b border-border">
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Recipient</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Subject</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Sender</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Category</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Status</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Date</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No emails found</td></tr>
            ) : (
              filtered.map(email => (
                <>
                  <tr
                    key={email.id}
                    onClick={() => setExpandedId(expandedId === email.id ? null : email.id)}
                    className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-2.5 text-foreground font-medium truncate max-w-[180px]">{email.recipient_email}</td>
                    <td className="px-4 py-2.5 text-muted-foreground truncate max-w-[200px]">{email.subject || "—"}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                        {email.sender_type || "—"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground text-xs">{email.email_category || "—"}</td>
                    <td className="px-4 py-2.5">{statusBadge(email.status)}</td>
                    <td className="px-4 py-2.5 text-muted-foreground text-xs whitespace-nowrap">
                      {format(new Date(email.created_at), "dd MMM yyyy, HH:mm")}
                    </td>
                    <td className="px-2 py-2.5">
                      <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", expandedId === email.id && "rotate-180")} />
                    </td>
                  </tr>
                  {expandedId === email.id && (
                    <tr key={`${email.id}-details`} className="bg-muted/20">
                      <td colSpan={7} className="px-6 py-4 space-y-2 text-xs">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <span className="text-muted-foreground">Resend ID:</span>
                            <p className="text-foreground font-mono mt-0.5">{email.resend_id || "—"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Sender Type:</span>
                            <p className="text-foreground mt-0.5">{email.sender_type || "—"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Category:</span>
                            <p className="text-foreground mt-0.5">{email.email_category || "—"}</p>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Status:</span>
                            <p className="text-foreground mt-0.5">{email.status}</p>
                          </div>
                        </div>
                        {email.error_message && (
                          <div className="mt-2 p-2 rounded-lg bg-destructive/10 border border-destructive/20">
                            <span className="text-destructive font-medium">Error: </span>
                            <span className="text-destructive/80">{email.error_message}</span>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setPage(p => Math.max(0, p - 1))}
          disabled={page === 0}
          className="px-3 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
        >
          Previous
        </button>
        <span className="text-xs text-muted-foreground">Page {page + 1}</span>
        <button
          onClick={() => setPage(p => p + 1)}
          disabled={emails.length < PAGE_SIZE}
          className="px-3 py-1.5 rounded-lg border border-border text-sm text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default AllEmailCopiesSection;
