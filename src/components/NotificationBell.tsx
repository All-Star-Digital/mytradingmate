import { useState, useEffect } from "react";
import { Bell, Bookmark, Check, CheckCircle2, Clock, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

interface Notification {
  id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

const SNOOZE_OPTIONS = [
  { label: "1 hour", hours: 1 },
  { label: "2 hours", hours: 2 },
  { label: "4 hours", hours: 4 },
  { label: "Tomorrow", hours: 24 },
];

const SAVED_KEY = "saved-notifications";

const NotificationBell = () => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(SAVED_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch { return new Set(); }
  });
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    localStorage.setItem(SAVED_KEY, JSON.stringify([...savedIds]));
  }, [savedIds]);

  useEffect(() => {
    if (!user) return;
    fetchNotifications();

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
      .limit(50);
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
    setSavedIds(prev => { const next = new Set(prev); next.delete(id); return next; });
  };

  const toggleSave = (id: string) => {
    setSavedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); toast.success("Removed from saved"); }
      else { next.add(id); toast.success("Message saved 🔖"); }
      return next;
    });
  };

  const confirmCompletion = async (n: Notification) => {
    await markRead(n.id);
    if (user) {
      await supabase.from("goal_reminders" as any)
        .update({ is_sent: true, is_recurring: false } as any)
        .eq("user_id", user.id)
        .eq("is_sent", false)
        .eq("message", n.message);
    }
    toast.success("Goal confirmed complete! Reminders stopped ✅");
  };

  const snoozeReminder = async (n: Notification, hours: number) => {
    await markRead(n.id);
    if (user) {
      await supabase.from("goal_reminders" as any)
        .update({ is_sent: true } as any)
        .eq("user_id", user.id)
        .eq("is_sent", false)
        .eq("message", n.message);

      const snoozeAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
      
      const { data: origReminders } = await supabase.from("goal_reminders" as any)
        .select("*")
        .eq("user_id", user.id)
        .eq("message", n.message)
        .order("created_at", { ascending: false })
        .limit(1);

      const orig = origReminders?.[0] as any;
      await supabase.from("goal_reminders" as any).insert({
        user_id: user.id,
        reminder_type: orig?.reminder_type || "daily",
        remind_at: snoozeAt,
        message: n.message,
        is_sent: false,
        is_recurring: orig?.is_recurring ?? true,
        recurrence_interval_hours: orig?.recurrence_interval_hours || null,
        recurrence_interval_days: orig?.recurrence_interval_days || null,
        source_id: orig?.source_id || null,
      });
    }
    const label = hours >= 24 ? "tomorrow" : `in ${hours}h`;
    toast.success(`Snoozed! You'll be reminded ${label} 😴`);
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

  const savedNotifications = notifications.filter(n => savedIds.has(n.id));
  const displayedNotifications = activeTab === "saved" ? savedNotifications : notifications;

  const renderNotification = (n: Notification) => (
    <div
      key={n.id}
      className={`px-4 py-3 border-b border-border last:border-0 flex items-start gap-2 ${
        !n.is_read ? "bg-primary/5" : ""
      }`}
    >
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-foreground">{n.title}</p>
        <p className="text-[10px] text-muted-foreground mt-0.5 break-words">{n.message}</p>
        <p className="text-[10px] text-muted-foreground/60 mt-1">{formatTime(n.created_at)}</p>
      </div>
      <div className="flex flex-col items-center gap-0.5 shrink-0">
        {!n.is_read && isGoalReminder(n) && (
          <>
            <button onClick={() => confirmCompletion(n)} className="p-1 text-emerald-500 hover:bg-emerald-500/10 rounded" title="Confirm completed – stop reminders">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
            <Popover>
              <PopoverTrigger asChild>
                <button className="p-1 text-amber-500 hover:bg-amber-500/10 rounded" title="Snooze reminder">
                  <Clock className="w-3.5 h-3.5" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-36 p-1" align="end" side="bottom">
                <p className="text-[10px] font-semibold text-muted-foreground px-2 py-1">Snooze for...</p>
                {SNOOZE_OPTIONS.map(opt => (
                  <Button
                    key={opt.hours}
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-xs h-7"
                    onClick={() => snoozeReminder(n, opt.hours)}
                  >
                    😴 {opt.label}
                  </Button>
                ))}
              </PopoverContent>
            </Popover>
          </>
        )}
        <button
          onClick={() => toggleSave(n.id)}
          className={`p-1 rounded transition-colors ${savedIds.has(n.id) ? "text-primary hover:bg-primary/10" : "text-muted-foreground hover:text-primary hover:bg-primary/10"}`}
          title={savedIds.has(n.id) ? "Unsave" : "Save message"}
        >
          <Bookmark className={`w-3 h-3 ${savedIds.has(n.id) ? "fill-current" : ""}`} />
        </button>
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
  );

  return (
    <div className="relative">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button className="relative p-2 text-muted-foreground hover:text-foreground rounded-lg transition-colors hover:bg-accent">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground text-[10px] font-bold rounded-full flex items-center justify-center min-w-[18px] px-1">
                {unreadCount}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="w-80 p-0 overflow-hidden"
          align="end"
          side="bottom"
          sideOffset={8}
          collisionPadding={16}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h4 className="text-sm font-semibold text-foreground">Notifications</h4>
            {unreadCount > 0 && (
              <button onClick={markAllRead} className="text-[10px] text-primary hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full rounded-none border-b border-border bg-transparent h-8">
              <TabsTrigger value="all" className="text-[11px] flex-1 h-7 data-[state=active]:bg-muted rounded-none data-[state=active]:shadow-none">
                All ({notifications.length})
              </TabsTrigger>
              <TabsTrigger value="saved" className="text-[11px] flex-1 h-7 data-[state=active]:bg-muted rounded-none data-[state=active]:shadow-none">
                🔖 Saved ({savedNotifications.length})
              </TabsTrigger>
            </TabsList>
            <TabsContent value={activeTab} className="mt-0">
              <ScrollArea className="max-h-[60vh]">
                {displayedNotifications.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-6">
                    {activeTab === "saved" ? "No saved messages" : "No notifications"}
                  </p>
                ) : (
                  displayedNotifications.map(renderNotification)
                )}
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </PopoverContent>
      </Popover>
      <DeleteConfirmDialog open={notifDeleteConfirm.isOpen} onOpenChange={() => notifDeleteConfirm.cancelDelete()} onConfirm={() => notifDeleteConfirm.confirmDelete(deleteNotification)} title="Delete Notification" description="Are you sure you want to delete this notification? This action cannot be undone." />
    </div>
  );
};

export default NotificationBell;
