import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Inbox, Mail, MailOpen, Clock } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface InboxMessage {
  id: string;
  message_id: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  subject: string;
  body: string;
}

const UserInbox = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<InboxMessage | null>(null);

  useEffect(() => {
    if (!user) return;
    fetchMessages();

    const channel = supabase
      .channel(`inbox-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_message_recipients", filter: `user_id=eq.${user.id}` },
        () => fetchMessages()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const fetchMessages = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("admin_message_recipients")
      .select("id, message_id, is_read, read_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (data && data.length > 0) {
      // Fetch message details
      const messageIds = data.map((d: any) => d.message_id);
      const { data: msgData } = await supabase
        .from("admin_messages")
        .select("id, subject, body")
        .in("id", messageIds);

      const msgMap = new Map((msgData || []).map((m: any) => [m.id, m]));
      const combined: InboxMessage[] = data.map((d: any) => {
        const msg = msgMap.get(d.message_id) || { subject: "Message", body: "" };
        return { ...d, subject: (msg as any).subject, body: (msg as any).body };
      });
      setMessages(combined);
    } else {
      setMessages([]);
    }
  };

  const markAsRead = async (msg: InboxMessage) => {
    setSelectedMessage(msg);
    if (!msg.is_read) {
      await (supabase.from("admin_message_recipients") as any)
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("id", msg.id);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_read: true, read_at: new Date().toISOString() } : m))
      );
    }
  };

  const unreadCount = messages.filter((m) => !m.is_read).length;

  if (!user) return null;

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative h-9 w-9">
            <Inbox className="w-[18px] h-[18px] text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground text-[9px] font-bold rounded-full flex items-center justify-center min-w-[18px] px-1">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-80 p-0"
          align="end"
          side="bottom"
          sideOffset={8}
          collisionPadding={8}
        >
          <div className="p-3 border-b border-border">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Inbox className="w-4 h-4 text-primary" /> Inbox
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-[9px] px-1.5 py-0">{unreadCount} new</Badge>
              )}
            </h3>
          </div>
          <ScrollArea className="max-h-80">
            {messages.length === 0 ? (
              <div className="text-center py-8">
                <Mail className="w-6 h-6 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No messages yet</p>
              </div>
            ) : (
              <div className="p-1">
                {messages.map((msg) => (
                  <button
                    key={msg.id}
                    onClick={() => { markAsRead(msg); setOpen(false); }}
                    className={cn(
                      "w-full text-left p-3 rounded-lg hover:bg-muted/30 transition-colors",
                      !msg.is_read && "bg-primary/5"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {msg.is_read ? (
                        <MailOpen className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                      ) : (
                        <Mail className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className={cn("text-xs truncate", !msg.is_read ? "font-semibold text-foreground" : "text-foreground")}>
                          {msg.subject}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate mt-0.5">{msg.body}</p>
                        <p className="text-[9px] text-muted-foreground/60 mt-1 flex items-center gap-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          {format(new Date(msg.created_at), "dd MMM yyyy HH:mm")}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      {/* Full message dialog */}
      <Dialog open={!!selectedMessage} onOpenChange={() => setSelectedMessage(null)}>
        <DialogContent className="max-w-md">
          {selectedMessage && (
            <>
              <DialogHeader>
                <DialogTitle className="text-sm flex items-center gap-2">
                  <Mail className="w-4 h-4 text-primary" /> {selectedMessage.subject}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {format(new Date(selectedMessage.created_at), "dd MMMM yyyy 'at' HH:mm")}
                </p>
                <div className="p-4 bg-muted/20 rounded-lg border border-border/20">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{selectedMessage.body}</p>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default UserInbox;
