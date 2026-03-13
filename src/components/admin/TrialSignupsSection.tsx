import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Users, Clock, CheckCircle, UserPlus, Mail, Send, X, Loader2, Zap, ChevronDown, ChevronRight, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { differenceInHours, differenceInDays, format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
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
  last_drip_day: number;
  created_at: string;
}

interface EmailLog {
  id: string;
  recipient_email: string;
  subject: string;
  sender_type: string;
  status: string;
  created_at: string;
}

const TrialSignupsSection = () => {
  const [signups, setSignups] = useState<TrialSignup[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeStatFilter, setActiveStatFilter] = useState<string | null>(null);

  // Expanded row for email history
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);
  const [userEmails, setUserEmails] = useState<EmailLog[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [resendingId, setResendingId] = useState<string | null>(null);

  // Follow-up email state
  const [emailTarget, setEmailTarget] = useState<TrialSignup | null>(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [sending, setSending] = useState(false);
  const [triggeringDrip, setTriggeringDrip] = useState(false);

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

  const toggleEmailHistory = async (signup: TrialSignup) => {
    if (expandedUserId === signup.id) {
      setExpandedUserId(null);
      return;
    }
    setExpandedUserId(signup.id);
    setLoadingEmails(true);
    const { data } = await supabase
      .from("email_send_logs")
      .select("id, recipient_email, subject, sender_type, status, created_at")
      .eq("recipient_email", signup.email)
      .order("created_at", { ascending: true });
    setUserEmails((data as EmailLog[]) || []);
    setLoadingEmails(false);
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
    { label: "Total Signups", value: signups.length, icon: UserPlus, color: "text-primary", filterKey: "total" },
    { label: "Active Trials", value: activeTrials.length, icon: Clock, color: "text-yellow-500", filterKey: "active" },
    { label: "Expired", value: expiredTrials.length, icon: Users, color: "text-muted-foreground", filterKey: "expired" },
    { label: "Converted", value: converted.length, icon: CheckCircle, color: "text-accent", filterKey: "converted" },
  ];

  const getFilteredUsers = (): TrialSignup[] => {
    switch (activeStatFilter) {
      case "active": return activeTrials;
      case "expired": return expiredTrials;
      case "converted": return converted;
      case "total": return signups;
      default: return [];
    }
  };

  const triggerDripNow = async () => {
    setTriggeringDrip(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-trial-drip", { body: {} });
      if (error) throw error;
      toast.success(`Drip sent! ${data?.notificationsSent || 0} notifications, ${data?.emailsSent || 0} emails ✅`);
      fetchSignups();
    } catch (err: any) {
      console.error("Drip trigger error:", err);
      toast.error("Failed to trigger drip emails");
    }
    setTriggeringDrip(false);
  };

  const openFollowUp = (s: TrialSignup) => {
    const firstName = (s.full_name || "").split(" ")[0] || "there";
    setEmailTarget(s);
    setEmailSubject(`Hey ${firstName}, checking in on your trial!`);
    setEmailBody(`Hi ${firstName},\n\nJust wanted to check in and see how your trial is going. Is there anything we can help you with?\n\nBest,\nMy Trading Mate`);
  };

  const closeFollowUp = () => {
    setEmailTarget(null);
    setEmailSubject("");
    setEmailBody("");
  };

  const sendFollowUp = async () => {
    if (!emailTarget || !emailSubject.trim() || !emailBody.trim()) {
      toast.error("Subject and body are required");
      return;
    }
    setSending(true);
    try {
      const html = `
        <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
          <h2 style="color:#1a1a1a;margin-bottom:16px;">${emailSubject}</h2>
          <div style="color:#555;font-size:16px;line-height:1.6;white-space:pre-line;">${emailBody}</div>
          <div style="margin-top:24px;">
            <a href="https://mytradingmate.lovable.app" 
               style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
              Open My Trading Mate
            </a>
          </div>
          <p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate</p>
        </div>`;

      const { data, error } = await supabase.functions.invoke("send-resend-email", {
        body: {
          to: emailTarget.email,
          subject: emailSubject,
          html,
          sender_type: "hello",
        },
      });

      if (error) throw error;
      toast.success(`Follow-up sent to ${emailTarget.email} ✅`);
      closeFollowUp();
    } catch (err: any) {
      console.error("Follow-up email error:", err);
      toast.error("Failed to send follow-up email");
    }
    setSending(false);
  };

  return (
    <div className="p-4 space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <button
            key={s.label}
            onClick={() => setActiveStatFilter(activeStatFilter === s.filterKey ? null : s.filterKey)}
            className={cn(
              "bg-muted/50 rounded-lg p-3 text-center transition-all cursor-pointer hover:ring-2 hover:ring-primary/30",
              activeStatFilter === s.filterKey && "ring-2 ring-primary bg-primary/10"
            )}
          >
            <s.icon className={cn("w-5 h-5 mx-auto mb-1", s.color)} />
            <p className="text-xl font-bold text-foreground">{loading ? "—" : s.value}</p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Filtered user list panel */}
      {activeStatFilter && (
        <div className="border border-border rounded-xl overflow-hidden animate-fade-in">
          <div className="flex items-center justify-between px-4 py-2.5 bg-muted/40 border-b border-border">
            <p className="text-sm font-semibold text-foreground">
              {stats.find(s => s.filterKey === activeStatFilter)?.label} ({getFilteredUsers().length})
            </p>
            <button onClick={() => setActiveStatFilter(null)} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          {getFilteredUsers().length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No users in this category.</p>
          ) : (
            <div className="max-h-[280px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground text-xs sticky top-0 bg-card">
                    <th className="text-left py-2 px-4">Name</th>
                    <th className="text-left py-2 px-4">Email</th>
                    <th className="text-left py-2 px-4">Trial Start</th>
                    <th className="text-left py-2 px-4">Trial End</th>
                    <th className="text-left py-2 px-4">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {getFilteredUsers().map(u => {
                    const status = getTrialStatus(u);
                    return (
                      <tr key={u.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="py-2 px-4 text-foreground font-medium">{u.full_name || "—"}</td>
                        <td className="py-2 px-4 text-foreground font-mono text-xs">{u.email}</td>
                        <td className="py-2 px-4 text-muted-foreground text-xs whitespace-nowrap">{format(new Date(u.trial_start), "MMM d, yyyy")}</td>
                        <td className="py-2 px-4 text-muted-foreground text-xs whitespace-nowrap">{format(new Date(u.trial_end), "MMM d, yyyy")}</td>
                        <td className="py-2 px-4">
                          <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-semibold", status.color)}>{status.label}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Send Drip Now */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          onClick={triggerDripNow}
          disabled={triggeringDrip}
          className="gap-1.5 h-8 text-xs"
        >
          {triggeringDrip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
          {triggeringDrip ? "Sending Drips..." : "Send Drip Emails Now"}
        </Button>
        <span className="text-[10px] text-muted-foreground">Sends the next pending drip day to all eligible trial users</span>
      </div>

      {/* Follow-up email compose */}
      {emailTarget && (
        <div className="border border-primary/30 rounded-xl p-4 space-y-3 bg-primary/5 animate-fade-in">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Mail className="w-4 h-4 text-primary" />
              Follow-up Email to {emailTarget.full_name || emailTarget.email}
            </p>
            <button onClick={closeFollowUp} className="text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">To</label>
            <p className="text-sm text-foreground">{emailTarget.email}</p>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Subject</label>
            <Input value={emailSubject} onChange={e => setEmailSubject(e.target.value)} className="text-sm" />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Message</label>
            <Textarea value={emailBody} onChange={e => setEmailBody(e.target.value)} className="text-sm min-h-[120px]" />
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={sendFollowUp} disabled={sending} className="gap-1.5 h-8 text-xs">
              {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              {sending ? "Sending..." : "Send Follow-up"}
            </Button>
            <Button size="sm" variant="ghost" onClick={closeFollowUp} className="h-8 text-xs">Cancel</Button>
          </div>
        </div>
      )}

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
                <th className="text-left px-3 py-2 font-medium w-8"></th>
                <th className="text-left px-3 py-2 font-medium">Name</th>
                <th className="text-left px-3 py-2 font-medium">Email</th>
                <th className="text-left px-3 py-2 font-medium">Phone</th>
                <th className="text-left px-3 py-2 font-medium">Signed Up</th>
                <th className="text-left px-3 py-2 font-medium">Drip Day</th>
                <th className="text-left px-3 py-2 font-medium">Trial Status</th>
                <th className="text-left px-3 py-2 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {signups.map((s) => {
                const status = getTrialStatus(s);
                const isExpanded = expandedUserId === s.id;
                return (
                  <>
                    <tr key={s.id} className={cn("border-b border-border/50 hover:bg-muted/20 transition-colors cursor-pointer", isExpanded && "bg-muted/30")} onClick={() => toggleEmailHistory(s)}>
                      <td className="px-3 py-2.5">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-primary" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-foreground">{s.full_name || "—"}</td>
                      <td className="px-3 py-2.5 text-foreground">{s.email}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {s.phone ? `${s.country_code} ${s.phone}` : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {format(new Date(s.created_at), "MMM d, yyyy h:mm a")}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-muted text-foreground">
                          Day {s.last_drip_day || 0}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={cn("px-2 py-0.5 rounded-full text-xs font-bold", status.color)}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5" onClick={e => e.stopPropagation()}>
                        <button
                          onClick={() => openFollowUp(s)}
                          className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 font-medium transition-colors"
                          title="Send follow-up email"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Follow up
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${s.id}-emails`} className="bg-muted/20">
                        <td colSpan={8} className="px-6 py-3">
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-primary" />
                              Emails sent to {s.full_name || s.email}
                            </p>
                            {loadingEmails ? (
                              <p className="text-xs text-muted-foreground">Loading email history...</p>
                            ) : userEmails.length === 0 ? (
                              <p className="text-xs text-muted-foreground">No emails sent yet</p>
                            ) : (
                              <div className="space-y-1">
                                {userEmails.map((log) => (
                                  <div
                                    key={log.id}
                                    className="flex items-center gap-3 p-2 rounded-lg bg-card border border-border/50 text-xs"
                                  >
                                    {log.status === "sent" ? (
                                      <CheckCircle className="w-3.5 h-3.5 text-profit shrink-0" />
                                    ) : (
                                      <X className="w-3.5 h-3.5 text-destructive shrink-0" />
                                    )}
                                    <span className="text-foreground font-medium truncate flex-1">{log.subject}</span>
                                    <span className="text-muted-foreground shrink-0">
                                      {format(new Date(log.created_at), "MMM d, HH:mm")}
                                    </span>
                                    <span className={cn(
                                      "px-1.5 py-0.5 rounded text-[10px] font-medium shrink-0",
                                      log.status === "sent" ? "bg-profit/10 text-profit" : "bg-destructive/10 text-destructive"
                                    )}>
                                      {log.status}
                                    </span>
                                    {log.status === "failed" && (
                                      <button
                                        disabled={resendingId === log.id}
                                        onClick={async (e) => {
                                          e.stopPropagation();
                                          setResendingId(log.id);
                                          try {
                                            const { error } = await supabase.functions.invoke("send-resend-email", {
                                              body: {
                                                to: log.recipient_email,
                                                subject: log.subject,
                                                html: `<div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;"><h2 style="color:#1a1a1a;margin-bottom:16px;">${log.subject}</h2><p style="color:#555;font-size:16px;line-height:1.6;">This is a resend of a previously failed email.</p><div style="margin-top:24px;"><a href="https://mytradingmate.lovable.app" style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">Open My Trading Mate</a></div><p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate</p></div>`,
                                                sender_type: log.sender_type || "hello",
                                              },
                                            });
                                            if (error) throw error;
                                            toast.success(`Resent to ${log.recipient_email} ✅`);
                                            // Refresh email list
                                            const current = signups.find(su => su.id === expandedUserId);
                                            if (current) toggleEmailHistory(current);
                                          } catch (err) {
                                            console.error("Resend error:", err);
                                            toast.error("Failed to resend email");
                                          }
                                          setResendingId(null);
                                        }}
                                        className="flex items-center gap-1 px-2 py-1 rounded-md bg-primary/10 text-primary hover:bg-primary/20 font-medium transition-colors shrink-0"
                                        title="Resend this email"
                                      >
                                        {resendingId === log.id ? (
                                          <Loader2 className="w-3 h-3 animate-spin" />
                                        ) : (
                                          <RotateCw className="w-3 h-3" />
                                        )}
                                        Resend
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Drip Notification Flow */}
      <DripNotificationFlow />
    </div>
  );
};

export default TrialSignupsSection;
