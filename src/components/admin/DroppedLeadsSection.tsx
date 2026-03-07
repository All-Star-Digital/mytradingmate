import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  UserX, Mail, Send, X, Loader2, CheckCircle2, Users,
  ChevronDown, Search, RefreshCw, Sparkles, ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { format } from "date-fns";

interface DroppedLead {
  id: string;
  email: string;
  full_name: string;
  subscribed_at: string;
  source: "newsletter" | "funnel";
  utm_source?: string;
  utm_campaign?: string;
}

interface Campaign {
  id: string;
  name: string;
  icon: string;
  steps: { id: string; title: string; message: string; day_number: number }[];
}

const DroppedLeadsSection = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<DroppedLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Email compose
  const [showCompose, setShowCompose] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [sending, setSending] = useState(false);

  // Campaign sequence picker
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [showSequencePicker, setShowSequencePicker] = useState(false);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [sendingSequence, setSendingSequence] = useState(false);

  useEffect(() => {
    fetchDroppedLeads();
    fetchCampaigns();
  }, []);

  const fetchDroppedLeads = async () => {
    setLoading(true);
    try {
      // Get all newsletter subscribers
      const { data: subscribers } = await supabase
        .from("newsletter_subscribers")
        .select("*")
        .eq("is_active", true)
        .order("subscribed_at", { ascending: false });

      // Get all trial signup emails
      const { data: trialSignups } = await supabase
        .from("trial_signups")
        .select("email");

      const trialEmails = new Set((trialSignups || []).map((t: any) => t.email?.toLowerCase()));

      // Also get funnel newsletter_signup events with metadata containing email
      const { data: funnelEvents } = await supabase
        .from("funnel_events")
        .select("*")
        .eq("event_type", "newsletter_signup")
        .order("created_at", { ascending: false });

      // Build leads from newsletter_subscribers not in trial_signups
      const leadMap = new Map<string, DroppedLead>();

      (subscribers || []).forEach((sub: any) => {
        const email = sub.email?.toLowerCase();
        if (email && !trialEmails.has(email) && !leadMap.has(email)) {
          leadMap.set(email, {
            id: sub.id,
            email: sub.email,
            full_name: sub.full_name || "",
            subscribed_at: sub.subscribed_at,
            source: "newsletter",
          });
        }
      });

      // Add funnel events (email in metadata) not already captured
      (funnelEvents || []).forEach((ev: any) => {
        const meta = ev.metadata as any;
        const email = (meta?.email || "")?.toLowerCase();
        if (email && !trialEmails.has(email) && !leadMap.has(email)) {
          leadMap.set(email, {
            id: ev.id,
            email: meta.email,
            full_name: meta.name || meta.full_name || "",
            subscribed_at: ev.created_at,
            source: "funnel",
            utm_source: ev.utm_source || undefined,
            utm_campaign: ev.utm_campaign || undefined,
          });
        }
      });

      setLeads(Array.from(leadMap.values()));
    } catch {
      toast.error("Failed to load dropped leads");
    }
    setLoading(false);
  };

  const fetchCampaigns = async () => {
    const { data } = await supabase
      .from("admin_campaigns")
      .select("id, name, icon, steps")
      .order("created_at", { ascending: false });
    if (data) {
      setCampaigns(
        (data as any[]).map((c) => ({
          ...c,
          steps: Array.isArray(c.steps) ? c.steps : [],
        }))
      );
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === filteredLeads.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredLeads.map((l) => l.id)));
    }
  };

  const selectedLeads = leads.filter((l) => selectedIds.has(l.id));

  const filteredLeads = leads.filter(
    (l) =>
      l.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.full_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Send manual email to selected leads
  const handleSendEmail = async () => {
    if (!emailSubject.trim() || !emailBody.trim() || selectedLeads.length === 0) {
      toast.error("Fill in subject, body, and select at least one lead");
      return;
    }
    setSending(true);
    let successCount = 0;
    let failCount = 0;

    for (const lead of selectedLeads) {
      try {
        const { error } = await supabase.functions.invoke("send-resend-email", {
          body: {
            to: lead.email,
            subject: emailSubject,
            html: `<div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;">
              <p style="font-size:16px;line-height:1.6;color:#1a1a1a;">${emailBody.replace(/\n/g, "<br/>")}</p>
            </div>`,
            sender_type: "hello",
          },
        });
        if (error) throw error;
        successCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) toast.success(`Sent to ${successCount} lead(s)`);
    if (failCount > 0) toast.error(`Failed for ${failCount} lead(s)`);
    setSending(false);
    setShowCompose(false);
    setEmailSubject("");
    setEmailBody("");
  };

  // Send campaign sequence step 1 to selected leads
  const handleSendSequenceStep = async () => {
    const campaign = campaigns.find((c) => c.id === selectedCampaignId);
    if (!campaign || campaign.steps.length === 0 || selectedLeads.length === 0) {
      toast.error("Select a campaign with steps and at least one lead");
      return;
    }

    const firstStep = campaign.steps.sort((a, b) => a.day_number - b.day_number)[0];
    setSendingSequence(true);
    let successCount = 0;
    let failCount = 0;

    for (const lead of selectedLeads) {
      try {
        const personalizedMessage = firstStep.message
          .replace(/\{name\}/gi, lead.full_name || "there")
          .replace(/\{email\}/gi, lead.email);

        const { error } = await supabase.functions.invoke("send-resend-email", {
          body: {
            to: lead.email,
            subject: firstStep.title,
            html: `<div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;">
              <p style="font-size:16px;line-height:1.6;color:#1a1a1a;">${personalizedMessage.replace(/\n/g, "<br/>")}</p>
            </div>`,
            sender_type: "hello",
          },
        });
        if (error) throw error;
        successCount++;
      } catch {
        failCount++;
      }
    }

    if (successCount > 0) toast.success(`Sequence step sent to ${successCount} lead(s)`);
    if (failCount > 0) toast.error(`Failed for ${failCount} lead(s)`);
    setSendingSequence(false);
    setShowSequencePicker(false);
  };

  return (
    <div className="p-4 space-y-4">
      {/* Stats bar */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 bg-destructive/10 px-3 py-1.5 rounded-full">
          <UserX className="w-4 h-4 text-destructive" />
          <span className="text-sm font-bold text-destructive">{leads.length}</span>
          <span className="text-xs text-muted-foreground">dropped leads</span>
        </div>
        <Button size="sm" variant="ghost" onClick={fetchDroppedLeads} className="h-7 text-xs gap-1">
          <RefreshCw className="w-3 h-3" /> Refresh
        </Button>
      </div>

      {/* Search + Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name or email..."
            className="pl-8 h-8 text-sm"
          />
        </div>
        {selectedIds.size > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{selectedIds.size} selected</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { setShowCompose(true); setShowSequencePicker(false); }}
              className="h-7 text-xs gap-1"
            >
              <Mail className="w-3 h-3" /> Email
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { setShowSequencePicker(true); setShowCompose(false); }}
              className="h-7 text-xs gap-1"
            >
              <ArrowRight className="w-3 h-3" /> Send Sequence
            </Button>
          </div>
        )}
      </div>

      {/* Sequence picker */}
      {showSequencePicker && (
        <div className="border border-primary/20 bg-primary/5 rounded-xl p-4 space-y-3 animate-fade-in">
          <p className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            Send Campaign Sequence to {selectedIds.size} Lead(s)
          </p>
          <p className="text-xs text-muted-foreground">
            Select a campaign below. The first step email will be sent to all selected leads.
            Use <code className="text-primary">{"{name}"}</code> and <code className="text-primary">{"{email}"}</code> placeholders in your campaign steps for personalization.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
            {campaigns.filter((c) => c.steps.length > 0).map((camp) => (
              <button
                key={camp.id}
                onClick={() => setSelectedCampaignId(camp.id)}
                className={cn(
                  "text-left p-3 rounded-lg border transition-colors",
                  selectedCampaignId === camp.id
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card hover:border-primary/30"
                )}
              >
                <p className="text-sm font-medium text-foreground">
                  {camp.icon} {camp.name}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {camp.steps.length} steps — First: "{camp.steps.sort((a, b) => a.day_number - b.day_number)[0]?.title}"
                </p>
              </button>
            ))}
          </div>
          {campaigns.filter((c) => c.steps.length > 0).length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-2">
              No campaigns with steps found. Create a campaign with email steps first.
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleSendSequenceStep}
              disabled={!selectedCampaignId || sendingSequence}
              className="gap-1.5 h-8 text-xs"
            >
              {sendingSequence ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {sendingSequence ? "Sending…" : "Send First Step"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowSequencePicker(false)} className="h-8 text-xs">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Email compose */}
      {showCompose && (
        <div className="border border-primary/20 bg-primary/5 rounded-xl p-4 space-y-3 animate-fade-in">
          <p className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Mail className="w-4 h-4 text-primary" />
            Compose Email to {selectedIds.size} Lead(s)
          </p>
          <Input
            value={emailSubject}
            onChange={(e) => setEmailSubject(e.target.value)}
            placeholder="Subject line"
            className="text-sm h-9"
          />
          <Textarea
            value={emailBody}
            onChange={(e) => setEmailBody(e.target.value)}
            placeholder="Email body (plain text, newlines preserved)..."
            className="text-sm min-h-[100px]"
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleSendEmail}
              disabled={sending || !emailSubject.trim() || !emailBody.trim()}
              className="gap-1.5 h-8 text-xs"
            >
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {sending ? "Sending…" : "Send Email"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShowCompose(false)} className="h-8 text-xs">
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Leads table */}
      {loading ? (
        <div className="text-center py-6 text-muted-foreground text-sm">Loading dropped leads...</div>
      ) : filteredLeads.length === 0 ? (
        <div className="text-center py-6 text-muted-foreground text-sm">
          {searchTerm ? "No leads match your search." : "🎉 No dropped leads — everyone signed up!"}
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="px-3 py-2 text-left w-8">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === filteredLeads.length && filteredLeads.length > 0}
                    onChange={selectAll}
                    className="rounded border-border"
                  />
                </th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Name</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Email</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground hidden sm:table-cell">Source</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground hidden md:table-cell">UTM</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Captured</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeads.map((lead) => (
                <tr
                  key={lead.id}
                  className={cn(
                    "border-b border-border/50 hover:bg-muted/30 transition-colors",
                    selectedIds.has(lead.id) && "bg-primary/5"
                  )}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(lead.id)}
                      onChange={() => toggleSelect(lead.id)}
                      className="rounded border-border"
                    />
                  </td>
                  <td className="px-3 py-2 text-foreground font-medium truncate max-w-[120px]">
                    {lead.full_name || <span className="text-muted-foreground italic">—</span>}
                  </td>
                  <td className="px-3 py-2 text-foreground font-mono text-xs truncate max-w-[180px]">
                    {lead.email}
                  </td>
                  <td className="px-3 py-2 hidden sm:table-cell">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-bold",
                        lead.source === "funnel"
                          ? "bg-primary/10 text-primary"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {lead.source === "funnel" ? "Landing Page" : "Newsletter"}
                    </span>
                  </td>
                  <td className="px-3 py-2 hidden md:table-cell text-[10px] text-muted-foreground truncate max-w-[120px]">
                    {lead.utm_campaign || lead.utm_source || "—"}
                  </td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">
                    {format(new Date(lead.subscribed_at), "MMM d, yyyy")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default DroppedLeadsSection;
