import { useState, useEffect } from "react";
import { Bell, Check, CheckCircle2, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { toast } from "sonner";

interface Notification {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

const NotificationBell = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetchNotifications();

    // Realtime subscription
    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
        (payload) => {
          setNotifications(prev => [payload.new as Notification, ...prev]);
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const fetchNotifications = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setNotifications(data as unknown as Notification[]);
  };

  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ is_read: true } as never).eq("id", id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllRead = async () => {
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id);
    if (unreadIds.length === 0) return;
    await supabase.from("notifications").update({ is_read: true } as never).in("id", unreadIds);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const notifDeleteConfirm = useDeleteConfirm();

  const deleteNotification = async (id: string) => {
    await supabase.from("notifications").delete().eq("id", id);
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Confirm completion: mark notification read + stop all recurring reminders with matching source
  const confirmCompletion = async (n: Notification) => {
    // Extract source pattern from message to find matching reminders
    await markRead(n.id);
    if (user) {
      // Stop all unsent recurring reminders for this user
      // Match by message content since notifications don't carry source_id
      await supabase.from("goal_reminders" as any)
        .update({ is_sent: true, is_recurring: false } as any)
        .eq("user_id", user.id)
        .eq("is_sent", false)
        .eq("message", n.message);
    }
    toast.success("Goal confirmed complete! Reminders stopped ✅");
  };

  const isGoalReminder = (n: Notification) => {
    return n.title.includes("Action Required") || n.title.includes("Goal Reminder") || n.title.includes("Weekly Goal") || n.title.includes("Plan Tomorrow");
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 text-muted-foreground hover:text-foreground rounded-lg transition-colors hover:bg-accent"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center min-w-[18px] px-1">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-80 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <h4 className="text-sm font-semibold text-foreground">Notifications</h4>
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="text-[10px] text-primary hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">No notifications</p>
              ) : (
                notifications.map(n => (
                  <div
                    key={n.id}
                    className={`px-4 py-3 border-b border-border last:border-0 flex items-start gap-2 ${
                      !n.is_read ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground">{n.title}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">{n.message}</p>
                      <p className="text-[10px] text-muted-foreground/60 mt-1">{formatTime(n.created_at)}</p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {!n.is_read && isGoalReminder(n) && (
                        <button onClick={() => confirmCompletion(n)} className="p-1 text-emerald-500 hover:bg-emerald-500/10 rounded" title="Confirm completed – stop reminders">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!n.is_read && (
                        <button onClick={() => markRead(n.id)} className="p-1 text-primary hover:bg-primary/10 rounded" title="Mark read">
                          <Check className="w-3 h-3" />
                        </button>
                      )}
                      <button onClick={() => notifDeleteConfirm.requestDelete(n.id)} className="p-1 text-muted-foreground hover:text-loss hover:bg-loss/10 rounded" title="Delete">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
      <DeleteConfirmDialog open={notifDeleteConfirm.isOpen} onOpenChange={() => notifDeleteConfirm.cancelDelete()} onConfirm={() => notifDeleteConfirm.confirmDelete(deleteNotification)} title="Delete Notification" description="Are you sure you want to delete this notification? This action cannot be undone." />
    </div>
  );
};

export default NotificationBell;
