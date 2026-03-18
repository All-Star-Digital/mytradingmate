import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Search, RefreshCw, Trash2, Mail, CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import { toast } from "sonner";

interface Subscriber {
  id: string;
  full_name: string;
  email: string;
  source: string;
  is_active: boolean;
  subscribed_at: string;
}

type VerificationTab = "verification_sent" | "verification_verified";

const EmailVerificationSection = () => {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<VerificationTab>("verification_sent");
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchSubscribers = async () => {
    setLoading(true);
    const { data } = await (supabase.from("newsletter_subscribers") as any)
      .select("*")
      .eq("source", activeTab)
      .order("subscribed_at", { ascending: false });
    setSubscribers((data as Subscriber[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchSubscribers(); }, [activeTab]);

  const handleDelete = async () => {
    if (!deleteId) return;
    await supabase.from("newsletter_subscribers").delete().eq("id", deleteId);
    toast.success("Entry removed");
    setDeleteId(null);
    fetchSubscribers();
  };

  const filtered = subscribers.filter(s =>
    s.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
  );

  const tabs: { key: VerificationTab; label: string; icon: typeof Mail; color: string }[] = [
    { key: "verification_sent", label: "Verification Sent", icon: Clock, color: "text-amber-400" },
    { key: "verification_verified", label: "Verified Emails", icon: CheckCircle, color: "text-emerald-400" },
  ];

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-wrap gap-3">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-medium transition-all",
              activeTab === tab.key
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-muted-foreground/30"
            )}
          >
            <tab.icon className={cn("w-4 h-4", activeTab === tab.key ? "text-primary" : tab.color)} />
            {tab.label}
            {activeTab === tab.key && (
              <span className="bg-primary/20 text-primary text-xs px-1.5 py-0.5 rounded-full ml-1">
                {subscribers.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search + Refresh */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full h-9 rounded-lg border border-border bg-background pl-9 pr-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
        <button onClick={fetchSubscribers} className="p-2 rounded-lg border border-border hover:bg-muted transition-colors" title="Refresh">
          <RefreshCw className={cn("w-4 h-4 text-muted-foreground", loading && "animate-spin")} />
        </button>
      </div>

      {/* Table */}
      <div className="border border-border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/50 border-b border-border">
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Name</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Email</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Status</th>
              <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Date</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">No entries found</td></tr>
            ) : (
              filtered.map(sub => (
                <tr key={sub.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-2.5 font-medium text-foreground">{sub.full_name || "—"}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{sub.email}</td>
                  <td className="px-4 py-2.5">
                    <span className={cn(
                      "text-xs px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1",
                      activeTab === "verification_sent"
                        ? "bg-amber-500/15 text-amber-400"
                        : "bg-emerald-500/15 text-emerald-400"
                    )}>
                      {activeTab === "verification_sent" ? (
                        <><Clock className="w-3 h-3" /> Pending</>
                      ) : (
                        <><CheckCircle className="w-3 h-3" /> Verified</>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground text-xs">
                    {format(new Date(sub.subscribed_at), "dd MMM yyyy, HH:mm")}
                  </td>
                  <td className="px-2 py-2.5">
                    <button onClick={() => setDeleteId(sub.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <DeleteConfirmDialog
        open={!!deleteId}
        onOpenChange={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Remove Entry"
        description="This will permanently remove this entry from the list."
      />
    </div>
  );
};

export default EmailVerificationSection;
