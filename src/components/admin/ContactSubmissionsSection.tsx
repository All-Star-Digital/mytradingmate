import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { AlertTriangle, Lightbulb, Users, MessageCircle, ChevronDown, Send, Loader2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { format, formatDistanceToNow, differenceInMinutes, differenceInHours, differenceInDays } from "date-fns";

interface Submission {
  id: string;
  user_id: string;
  category: string;
  priority: string;
  subject: string;
  notes: string;
  full_name: string;
  email: string;
  phone: string;
  company: string;
  website: string;
  location_country: string;
  location_state: string;
  menu_section: string;
  status: string;
  attachment_urls: any;
  created_at: string;
}

interface Reply {
  id: string;
  submission_id: string;
  user_id: string;
  message: string;
  is_admin: boolean;
  created_at: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; icon: any; color: string }> = {
  bug_report: { label: "🚨 Bug Reports", icon: AlertTriangle, color: "text-destructive" },
  feature_suggestion: { label: "💡 Feature Suggestions", icon: Lightbulb, color: "text-yellow-500" },
  become_referrer: { label: "🤝 Referrer Requests", icon: Users, color: "text-primary" },
  other: { label: "✉️ Other Enquiries", icon: MessageCircle, color: "text-muted-foreground" },
};

const STATUS_OPTIONS = [
  { value: "open", label: "Open", color: "bg-yellow-500/15 text-yellow-600" },
  { value: "in_progress", label: "In Progress", color: "bg-primary/15 text-primary" },
  { value: "resolved", label: "Resolved", color: "bg-emerald-500/15 text-emerald-600" },
  { value: "closed", label: "Closed", color: "bg-muted text-muted-foreground" },
];

const formatResponseTime = (createdAt: string, firstReplyAt: string | null): string => {
  if (!firstReplyAt) return "Awaiting response";
  const mins = differenceInMinutes(new Date(firstReplyAt), new Date(createdAt));
  if (mins < 60) return `${mins}m`;
  const hrs = differenceInHours(new Date(firstReplyAt), new Date(createdAt));
  if (hrs < 24) return `${hrs}h ${mins % 60}m`;
  const days = differenceInDays(new Date(firstReplyAt), new Date(createdAt));
  return `${days}d ${hrs % 24}h`;
};

const ContactSubmissionsSection = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [replies, setReplies] = useState<Record<string, Reply[]>>({});
  const [allReplies, setAllReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const fetchSubmissions = async () => {
    setLoading(true);
    const [{ data: subs }, { data: reps }] = await Promise.all([
      supabase.from("contact_admin_submissions").select("*").order("created_at", { ascending: false }),
      supabase.from("admin_submission_replies" as any).select("*").order("created_at", { ascending: true }),
    ]);
    if (subs) setSubmissions(subs as any);
    if (reps) {
      setAllReplies(reps as any);
      const grouped: Record<string, Reply[]> = {};
      (reps as any[]).forEach((r: Reply) => {
        if (!grouped[r.submission_id]) grouped[r.submission_id] = [];
        grouped[r.submission_id].push(r);
      });
      setReplies(grouped);
    }
    setLoading(false);
  };

  const fetchRepliesForSubmission = async (submissionId: string) => {
    const { data } = await supabase
      .from("admin_submission_replies" as any)
      .select("*")
      .eq("submission_id", submissionId)
      .order("created_at", { ascending: true });
    if (data) setReplies(prev => ({ ...prev, [submissionId]: data as any }));
  };

  const handleExpand = async (id: string) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    setReplyText("");
    if (!replies[id]) await fetchRepliesForSubmission(id);
  };

  const sendReply = async (submissionId: string, targetUserId: string) => {
    if (!replyText.trim() || !user) return;
    setSendingReply(true);

    const submission = submissions.find(s => s.id === submissionId);

    await supabase.from("admin_submission_replies" as any).insert({
      submission_id: submissionId, user_id: user.id, message: replyText.trim(), is_admin: true,
    } as any);
    await supabase.from("notifications").insert({
      user_id: targetUserId, title: "📩 Admin Response", message: replyText.trim().slice(0, 200),
    });

    // Send email notification via support@ (if user opted in)
    if (submission?.email) {
      const { data: profile } = await supabase.from("profiles").select("email_support_replies").eq("user_id", targetUserId).single();
      if ((profile as any)?.email_support_replies !== false) {
        const html = `
          <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
            <h2 style="color:#1a1a1a;margin-bottom:16px;">📩 Response to Your Submission</h2>
            <p style="color:#555;font-size:14px;margin-bottom:8px;">Regarding: <strong>${submission.subject || 'Your enquiry'}</strong></p>
            <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:16px 0;">
              <p style="color:#333;font-size:15px;line-height:1.6;white-space:pre-wrap;">${replyText.trim()}</p>
            </div>
            <p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate Support Team</p>
          </div>`;
        await supabase.functions.invoke("send-resend-email", {
          body: { to: submission.email, subject: `Re: ${submission.subject || 'Your enquiry'}`, html, sender_type: "support" },
        });
      }
    }

    setReplyText("");
    await fetchRepliesForSubmission(submissionId);
    toast({ title: "Reply sent", description: "User has been notified via app and email." });
    setSendingReply(false);
  };

  const updateStatus = async (submissionId: string, newStatus: string) => {
    setUpdatingStatus(submissionId);
    await supabase.from("contact_admin_submissions").update({ status: newStatus } as any).eq("id", submissionId);
    setSubmissions(prev => prev.map(s => s.id === submissionId ? { ...s, status: newStatus } : s));
    setUpdatingStatus(null);
  };

  const getFirstAdminReply = (submissionId: string): string | null => {
    const subReplies = replies[submissionId] || [];
    const adminReply = subReplies.find(r => r.is_admin);
    return adminReply?.created_at || null;
  };

  const grouped = Object.entries(CATEGORY_CONFIG).map(([key, config]) => ({
    key, ...config,
    items: submissions.filter(s => s.category === key),
  }));

  if (loading) return <p className="text-muted-foreground text-sm p-4">Loading submissions...</p>;

  // Summary stats
  const totalOpen = submissions.filter(s => s.status === "open").length;
  const totalInProgress = submissions.filter(s => s.status === "in_progress").length;
  const totalResolved = submissions.filter(s => s.status === "resolved" || s.status === "closed").length;

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
        <MessageCircle className="w-5 h-5 text-primary" />
        Contact Admin Submissions
      </h2>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-2xl font-bold text-foreground">{submissions.length}</p>
          <p className="text-xs text-muted-foreground">Total</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-2xl font-bold text-yellow-600">{totalOpen}</p>
          <p className="text-xs text-muted-foreground">Waiting</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-2xl font-bold text-primary">{totalInProgress}</p>
          <p className="text-xs text-muted-foreground">In Progress</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-3 text-center">
          <p className="text-2xl font-bold text-emerald-600">{totalResolved}</p>
          <p className="text-xs text-muted-foreground">Completed</p>
        </div>
      </div>

      {grouped.map(({ key, label, icon: Icon, color, items }) => {
        const openCount = items.filter(i => i.status === "open" || i.status === "in_progress").length;
        return (
          <div key={key} className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon className={cn("w-5 h-5", color)} />
                <span className="font-semibold text-foreground">{label}</span>
                <span className="text-xs text-muted-foreground">({items.length})</span>
              </div>
              {openCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-yellow-500/15 text-yellow-600">
                  {openCount} waiting
                </span>
              )}
            </div>

            {items.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">No submissions yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {items.map(sub => {
                  const isExpanded = expandedId === sub.id;
                  const subReplies = replies[sub.id] || [];
                  const statusConfig = STATUS_OPTIONS.find(s => s.value === sub.status) || STATUS_OPTIONS[0];
                  const firstAdminReply = getFirstAdminReply(sub.id);
                  const responseTime = formatResponseTime(sub.created_at, firstAdminReply);
                  const isWaiting = !firstAdminReply;

                  return (
                    <div key={sub.id}>
                      <div
                        className="p-4 hover:bg-muted/30 cursor-pointer transition-colors flex items-center gap-3"
                        onClick={() => handleExpand(sub.id)}
                      >
                        <ChevronDown className={cn("w-4 h-4 text-muted-foreground shrink-0 transition-transform", isExpanded && "rotate-180")} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-foreground text-sm truncate">
                              {sub.subject || sub.notes.slice(0, 60) || "No subject"}
                            </span>
                            {sub.priority === "high" && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-destructive/15 text-destructive">HIGH</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                            <p className="text-xs text-muted-foreground">
                              {sub.full_name || sub.email || sub.user_id.slice(0, 8)}
                            </p>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {format(new Date(sub.created_at), "MMM d, yyyy · h:mm a")}
                            </span>
                            <span className={cn("text-[10px] font-semibold flex items-center gap-1 px-1.5 py-0.5 rounded", isWaiting ? "bg-yellow-500/15 text-yellow-600" : "bg-emerald-500/15 text-emerald-600")}>
                              ⏱ {responseTime}
                            </span>
                          </div>
                        </div>
                        <select
                          value={sub.status}
                          onClick={e => e.stopPropagation()}
                          onChange={e => { e.stopPropagation(); updateStatus(sub.id, e.target.value); }}
                          disabled={updatingStatus === sub.id}
                          className={cn("px-2 py-1 rounded-md text-xs font-bold border-0 focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer", statusConfig.color)}
                        >
                          {STATUS_OPTIONS.map(s => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                      </div>

                      {isExpanded && (
                        <div className="px-6 pb-4 space-y-4 bg-muted/10">
                          {/* Timing info */}
                          <div className="flex items-center gap-4 text-xs text-muted-foreground bg-muted/30 rounded-lg px-3 py-2 flex-wrap">
                            <span>📅 Submitted: <strong className="text-foreground">{format(new Date(sub.created_at), "EEEE, MMM d yyyy · h:mm:ss a")}</strong></span>
                            <span>⏳ Age: <strong className="text-foreground">{formatDistanceToNow(new Date(sub.created_at), { addSuffix: true })}</strong></span>
                            {firstAdminReply && (
                              <span>✅ First response: <strong className="text-foreground">{format(new Date(firstAdminReply), "MMM d · h:mm a")} ({formatResponseTime(sub.created_at, firstAdminReply)})</strong></span>
                            )}
                          </div>

                          {/* Details */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            {sub.notes && <div className="sm:col-span-2"><label className="text-xs font-medium text-muted-foreground">Notes</label><p className="text-foreground mt-1 whitespace-pre-wrap">{sub.notes}</p></div>}
                            {sub.full_name && <div><label className="text-xs font-medium text-muted-foreground">Name</label><p className="text-foreground">{sub.full_name}</p></div>}
                            {sub.email && <div><label className="text-xs font-medium text-muted-foreground">Email</label><p className="text-foreground">{sub.email}</p></div>}
                            {sub.phone && <div><label className="text-xs font-medium text-muted-foreground">Phone</label><p className="text-foreground">{sub.phone}</p></div>}
                            {sub.company && <div><label className="text-xs font-medium text-muted-foreground">Company</label><p className="text-foreground">{sub.company}</p></div>}
                            {sub.website && <div><label className="text-xs font-medium text-muted-foreground">Website</label><p className="text-foreground">{sub.website}</p></div>}
                            {sub.location_country && <div><label className="text-xs font-medium text-muted-foreground">Location</label><p className="text-foreground">{sub.location_state ? `${sub.location_state}, ` : ''}{sub.location_country}</p></div>}
                            {sub.menu_section && <div><label className="text-xs font-medium text-muted-foreground">Menu Section</label><p className="text-foreground">{sub.menu_section}</p></div>}
                            {Array.isArray(sub.attachment_urls) && sub.attachment_urls.length > 0 && (
                              <div className="sm:col-span-2">
                                <label className="text-xs font-medium text-muted-foreground">Attachments ({sub.attachment_urls.length})</label>
                                <div className="flex gap-2 mt-1 flex-wrap">
                                  {(sub.attachment_urls as string[]).map((url, i) => (
                                    <a key={i} href={supabase.storage.from("contact-screenshots").getPublicUrl(url).data.publicUrl} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded bg-primary/10 text-primary text-xs hover:bg-primary/20">
                                      📎 Attachment {i + 1}
                                    </a>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Thread */}
                          <div className="border-t border-border pt-3">
                            <h4 className="text-xs font-semibold text-muted-foreground mb-2">Conversation ({subReplies.length} {subReplies.length === 1 ? 'reply' : 'replies'})</h4>
                            {subReplies.length === 0 && (
                              <p className="text-xs text-muted-foreground italic">No replies yet.</p>
                            )}
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                              {subReplies.map(r => (
                                <div key={r.id} className={cn("p-2.5 rounded-lg text-sm", r.is_admin ? "bg-primary/10 ml-4" : "bg-muted mr-4")}>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className={cn("text-xs font-bold", r.is_admin ? "text-primary" : "text-foreground")}>
                                      {r.is_admin ? "Admin" : "User"}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">{format(new Date(r.created_at), "MMM d, yyyy · h:mm a")}</span>
                                  </div>
                                  <p className="text-foreground whitespace-pre-wrap">{r.message}</p>
                                </div>
                              ))}
                            </div>

                            {/* Reply box */}
                            <div className="mt-3 flex gap-2">
                              <Textarea
                                ref={replyRef}
                                placeholder="Write a reply to the user..."
                                value={replyText}
                                onChange={e => setReplyText(e.target.value)}
                                rows={2}
                                className="resize-none flex-1 text-sm"
                                maxLength={2000}
                              />
                              <Button
                                size="sm"
                                onClick={() => sendReply(sub.id, sub.user_id)}
                                disabled={sendingReply || !replyText.trim()}
                                className="self-end"
                              >
                                {sendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default ContactSubmissionsSection;
