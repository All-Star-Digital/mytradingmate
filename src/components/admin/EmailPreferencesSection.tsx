import { useState } from "react";
import { Mail, ChevronDown, Check, X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface UserEmailPrefs {
  id: string;
  email: string;
  displayName: string;
  emailReminders: boolean;
  emailWeeklySummary: boolean;
  emailSupportReplies: boolean;
  emailWelcome: boolean;
  emailDripCampaign: boolean;
}

interface EmailPreferencesSectionProps {
  users: UserEmailPrefs[];
}

const PREF_LABELS = [
  { key: "emailReminders", label: "⏰ Reminders", short: "Rem" },
  { key: "emailWeeklySummary", label: "📈 Weekly", short: "Wkly" },
  { key: "emailSupportReplies", label: "💬 Support", short: "Sup" },
  { key: "emailWelcome", label: "🎉 Welcome", short: "Welc" },
  { key: "emailDripCampaign", label: "🚀 Trial Tips", short: "Drip" },
] as const;

const EmailPreferencesSection = ({ users }: EmailPreferencesSectionProps) => {
  const [expanded, setExpanded] = useState(true);
  const [unsubTarget, setUnsubTarget] = useState<UserEmailPrefs | null>(null);
  const [showSorry, setShowSorry] = useState(false);

  const subscribedAll = users.filter(u =>
    u.emailReminders && u.emailWeeklySummary && u.emailSupportReplies && u.emailWelcome && u.emailDripCampaign
  ).length;

  const unsubAll = users.filter(u =>
    !u.emailReminders && !u.emailWeeklySummary && !u.emailSupportReplies && !u.emailWelcome && !u.emailDripCampaign
  ).length;

  const partial = users.length - subscribedAll - unsubAll;

  const handleUnsubscribeConfirm = async () => {
    if (!unsubTarget) return;
    // Unsubscribe all email prefs for this user via admin-stats edge function
    const { error } = await supabase
      .from("profiles")
      .update({
        email_reminders: false,
        email_weekly_summary: false,
        email_support_replies: false,
        email_welcome: false,
        email_drip_campaign: false,
      } as any)
      .eq("user_id", unsubTarget.id);

    if (error) {
      toast.error("Failed to unsubscribe user");
    } else {
      setUnsubTarget(null);
      setShowSorry(true);
    }
  };

  return (
    <>
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors"
        >
          <h2 className="font-semibold text-foreground flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" />
            Email Notification Preferences
            <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{users.length}</span>
          </h2>
          <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
        </button>

        {expanded && (
          <div className="p-4 space-y-4">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <Check className="w-5 h-5 mx-auto mb-1 text-accent" />
                <p className="text-xl font-bold text-foreground">{subscribedAll}</p>
                <p className="text-xs text-muted-foreground">Fully Subscribed</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <AlertTriangle className="w-5 h-5 mx-auto mb-1 text-yellow-500" />
                <p className="text-xl font-bold text-foreground">{partial}</p>
                <p className="text-xs text-muted-foreground">Partial</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <X className="w-5 h-5 mx-auto mb-1 text-destructive" />
                <p className="text-xl font-bold text-foreground">{unsubAll}</p>
                <p className="text-xs text-muted-foreground">Fully Unsubscribed</p>
              </div>
            </div>

            {/* Table */}
            {users.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No users found</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left px-3 py-2 font-medium">User</th>
                      {PREF_LABELS.map(p => (
                        <th key={p.key} className="text-center px-2 py-2 font-medium whitespace-nowrap">{p.short}</th>
                      ))}
                      <th className="text-center px-3 py-2 font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => {
                      const allOff = !u.emailReminders && !u.emailWeeklySummary && !u.emailSupportReplies && !u.emailWelcome && !u.emailDripCampaign;
                      return (
                        <tr key={u.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-foreground text-xs">{u.email}</p>
                            {u.displayName && <p className="text-[10px] text-muted-foreground">{u.displayName}</p>}
                          </td>
                          {PREF_LABELS.map(p => {
                            const val = u[p.key as keyof UserEmailPrefs] as boolean;
                            return (
                              <td key={p.key} className="text-center px-2 py-2.5">
                                {val ? (
                                  <Check className="w-4 h-4 text-accent mx-auto" />
                                ) : (
                                  <X className="w-4 h-4 text-destructive/50 mx-auto" />
                                )}
                              </td>
                            );
                          })}
                          <td className="text-center px-3 py-2.5">
                            {!allOff && (
                              <button
                                onClick={() => setUnsubTarget(u)}
                                className="text-[10px] px-2 py-1 rounded bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors font-medium"
                              >
                                Unsubscribe All
                              </button>
                            )}
                            {allOff && (
                              <span className="text-[10px] text-muted-foreground">Unsubscribed</span>
                            )}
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
      </div>

      {/* Confirmation Dialog — "Are you sure?" */}
      <AlertDialog open={!!unsubTarget && !showSorry} onOpenChange={(o) => { if (!o) setUnsubTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>⚠️ Unsubscribe from all emails?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to unsubscribe <strong>{unsubTarget?.email}</strong> from all email notifications? They will no longer receive reminders, weekly summaries, support replies, or trial tips.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleUnsubscribeConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Yes, Unsubscribe
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* "Sorry to see you go" Dialog */}
      <AlertDialog open={showSorry} onOpenChange={(o) => { if (!o) setShowSorry(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>😢 Sorry to see you go</AlertDialogTitle>
            <AlertDialogDescription>
              All email notifications have been disabled for this user. They can re-enable them anytime from Account Settings → Notifications.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => { setShowSorry(false); window.location.reload(); }}>
              Got it
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default EmailPreferencesSection;
