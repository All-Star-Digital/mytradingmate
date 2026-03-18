import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Mail, ChevronDown, Send, Loader2, Clock, Reply, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { format, formatDistanceToNow } from "date-fns";

interface Submission {
  id: string;
  user_id: string;
  category: string;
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
  created_at: string;
}

interface SubmissionReply {
  id: string;
  submission_id: string;
  user_id: string;
  message: string;
  is_admin: boolean;
  created_at: string;
}

const STATUS_OPTIONS = [
  { value: "open", label: "Open", color: "bg-yellow-500/15 text-yellow-600" },
  { value: "in_progress", label: "In Progress", color: "bg-primary/15 text-primary" },
  { value: "resolved", label: "Resolved", color: "bg-emerald-500/15 text-emerald-600" },
  { value: "closed", label: "Closed", color: "bg-muted text-muted-foreground" },
];

const EmailSupportSection = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [replies, setReplies] = useState<Record<string, SubmissionReply[]>>({});
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const [{ data: subs }, { data: reps }] = await Promise.all([
      supabase
        .from("contact_admin_submissions")
        .select("*")
        .or("category.eq.other,menu_section.eq.website")
        .order("created_at", { ascending: false }),
      supabase
        .from("admin_submission_replies" as any)
        .select("*")
        .order("created_at", { ascending: true }),
    ]);
    if (subs) setSubmissions(subs as any);
    if (reps) {
      const grouped: Record<string, SubmissionReply[]> = {};
      (reps as any[]).forEach((r: SubmissionReply) => {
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

    // Save reply to DB
    await supabase.from("admin_submission_replies" as any).insert({
      submission_id: submissionId,
      user_id: user.id,
      message: replyText.trim(),
      is_admin: true,
    } as any);

    // Send in-app notification (only for real users, not placeholder)
    if (targetUserId !== "00000000-0000-0000-0000-000000000000") {
      await supabase.from("notifications").insert({
        user_id: targetUserId,
        title: "📩 Support Response",
        message: replyText.trim().slice(0, 200),
      });
    }

    // Send email reply via support@
    if (submission?.email) {
      const html = `
        <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
          <div style="text-align:center;margin-bottom:24px;">
            <img src="https://mytradingmate.lovable.app/icon-192.png" alt="My Trading Mate" width="48" height="48" style="border-radius:12px;" />
          </div>
          <h2 style="color:#1a1a1a;margin-bottom:16px;font-size:18px;">📩 Response to Your Enquiry</h2>
          <p style="color:#555;font-size:14px;margin-bottom:8px;">Regarding: <strong>${submission.subject || 'Your enquiry'}</strong></p>
          <div style="background:#f9fafb;border-radius:8px;padding:16px;margin:16px 0;border-left:4px solid #0066ff;">
            <p style="color:#333;font-size:15px;line-height:1.6;white-space:pre-wrap;">${replyText.trim()}</p>
          </div>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
          <p style="color:#888;font-size:13px;">— My Trading Mate Support Team</p>
          <p style="color:#aaa;font-size:11px;margin-top:8px;">support@mytradingmate.app</p>
        </div>`;

      const { error: emailError } = await supabase.functions.invoke("send-resend-email", {
        body: {
          to: submission.email,
          subject: `Re: ${submission.subject || 'Your enquiry'}`,
          html,
          sender_type: "support",
        },
      });

      if (emailError) {
        toast({ title: "Reply saved but email failed", description: "The reply was logged but the email couldn't be sent.", variant: "destructive" });
      }
    }

    setReplyText("");
    await fetchRepliesForSubmission(submissionId);
    toast({ title: "Reply sent ✅", description: "Response logged and email sent to the user." });
    setSendingReply(false);
  };

  const updateStatus = async (submissionId: string, newStatus: string) => {
    setUpdatingStatus(submissionId);
    await supabase.from("contact_admin_submissions").update({ status: newStatus } as any).eq("id", submissionId);
    setSubmissions(prev => prev.map(s => s.id === submissionId ? { ...s, status: newStatus } : s));
    setUpdatingStatus(null);
  };

  if (loading) return <p className="text-muted-foreground text-sm p-4">Loading email support...</p>;

  const totalOpen = submissions.filter(s => s.status === "open").length;
  const totalInProgress = submissions.filter(s => s.status === "in_progress").length;
  const totalResolved = submissions.filter(s => s.status === "resolved" || s.status === "closed").length;

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
        <Mail className="w-5 h-5 text-primary" />
        Email Support
      </h2>
      <p className="text-xs text-muted-foreground -mt-4">Emails sent to support@mytradingmate.app & website enquiries. Reply directly via email.</p>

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

      {/* Submissions list */}
      {submissions.length === 0 ? (
        <div className="text-center py-12 border border-border/30 rounded-xl bg-muted/10">
          <Mail className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No email support enquiries yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Emails to support@mytradingmate.app and website contact form submissions will appear here.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden divide-y divide-border">
          {submissions.map(sub => {
            const isExpanded = expandedId === sub.id;
            const subReplies = replies[sub.id] || [];
            const statusConfig = STATUS_OPTIONS.find(s => s.value === sub.status) || STATUS_OPTIONS[0];
            const hasAdminReply = subReplies.some(r => r.is_admin);
            const isWebsite = sub.menu_section === "website";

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
                        {sub.subject || sub.notes?.slice(0, 60) || "No subject"}
                      </span>
                      {isWebsite && (
                        <Badge variant="outline" className="text-[9px] py-0 border-sky-500/30 text-sky-500">Website</Badge>
                      )}
                      {hasAdminReply && (
                        <Badge variant="outline" className="text-[9px] py-0 border-emerald-500/30 text-emerald-500 gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Replied
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                      <p className="text-xs text-muted-foreground">
                        {sub.full_name || sub.email || "Unknown"}
                      </p>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {format(new Date(sub.created_at), "MMM d, yyyy · h:mm a")}
                      </span>
                      <span className="text-[10px] text-muted-foreground/60">
                        {formatDistanceToNow(new Date(sub.created_at), { addSuffix: true })}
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
                      <span>📅 Received: <strong className="text-foreground">{format(new Date(sub.created_at), "EEEE, MMM d yyyy · h:mm:ss a")}</strong></span>
                      <span>⏳ Age: <strong className="text-foreground">{formatDistanceToNow(new Date(sub.created_at), { addSuffix: true })}</strong></span>
                      {sub.email && <span>✉️ From: <strong className="text-foreground">{sub.email}</strong></span>}
                    </div>

                    {/* Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      {sub.notes && (
                        <div className="sm:col-span-2">
                          <label className="text-xs font-medium text-muted-foreground">Message</label>
                          <p className="text-foreground mt-1 whitespace-pre-wrap bg-card border border-border/30 rounded-lg p-3">{sub.notes}</p>
                        </div>
                      )}
                      {sub.full_name && <div><label className="text-xs font-medium text-muted-foreground">Name</label><p className="text-foreground">{sub.full_name}</p></div>}
                      {sub.email && <div><label className="text-xs font-medium text-muted-foreground">Email</label><p className="text-foreground">{sub.email}</p></div>}
                      {sub.phone && <div><label className="text-xs font-medium text-muted-foreground">Phone</label><p className="text-foreground">{sub.phone}</p></div>}
                      {sub.company && <div><label className="text-xs font-medium text-muted-foreground">Company</label><p className="text-foreground">{sub.company}</p></div>}
                      {sub.location_country && <div><label className="text-xs font-medium text-muted-foreground">Location</label><p className="text-foreground">{sub.location_state ? `${sub.location_state}, ` : ''}{sub.location_country}</p></div>}
                    </div>

                    {/* Reply thread */}
                    <div className="border-t border-border pt-3">
                      <h4 className="text-xs font-semibold text-muted-foreground mb-2 flex items-center gap-1.5">
                        <Reply className="w-3.5 h-3.5" />
                        Conversation ({subReplies.length} {subReplies.length === 1 ? 'reply' : 'replies'})
                      </h4>
                      {subReplies.length === 0 && (
                        <p className="text-xs text-muted-foreground italic">No replies yet. Reply below to respond via email.</p>
                      )}
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {subReplies.map(r => (
                          <div key={r.id} className={cn("p-2.5 rounded-lg text-sm", r.is_admin ? "bg-primary/10 ml-4" : "bg-muted mr-4")}>
                            <div className="flex items-center gap-2 mb-1">
                              <span className={cn("text-xs font-bold", r.is_admin ? "text-primary" : "text-foreground")}>
                                {r.is_admin ? "Admin (You)" : "User"}
                              </span>
                              <span className="text-[10px] text-muted-foreground">{format(new Date(r.created_at), "MMM d, yyyy · h:mm a")}</span>
                              {r.is_admin && <Badge variant="outline" className="text-[8px] py-0 border-primary/30 text-primary">Sent via email</Badge>}
                            </div>
                            <p className="text-foreground whitespace-pre-wrap">{r.message}</p>
                          </div>
                        ))}
                      </div>

                      {/* Reply box */}
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail className="w-3 h-3" />
                          Reply will be sent to <strong className="text-foreground">{sub.email || "no email"}</strong> from support@mytradingmate.app
                        </div>
                        <div className="flex gap-2">
                          <Textarea
                            ref={replyRef}
                            placeholder="Write your reply... (will be sent via email)"
                            value={replyText}
                            onChange={e => setReplyText(e.target.value)}
                            rows={3}
                            className="resize-none flex-1 text-sm"
                            maxLength={2000}
                          />
                          <Button
                            size="sm"
                            onClick={() => sendReply(sub.id, sub.user_id)}
                            disabled={sendingReply || !replyText.trim() || !sub.email}
                            className="self-end gap-1.5"
                          >
                            {sendingReply ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> Send</>}
                          </Button>
                        </div>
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
};

export default EmailSupportSection;
