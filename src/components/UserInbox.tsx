import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Inbox, Mail, MailOpen, Clock, Send, Plus, Reply } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface InboxMessage {
  id: string;
  message_id: string;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  subject: string;
  body: string;
  sender_id?: string;
}

interface MessageReply {
  id: string;
  body: string;
  is_admin: boolean;
  created_at: string;
}

const UserInbox = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<InboxMessage | null>(null);
  const [replies, setReplies] = useState<MessageReply[]>([]);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Compose state
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeSending, setComposeSending] = useState(false);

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
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_message_replies" },
        () => { if (selectedMessage) fetchReplies(selectedMessage.message_id); }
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
      const messageIds = data.map((d: any) => d.message_id);
      const { data: msgData } = await supabase
        .from("admin_messages")
        .select("id, subject, body, sender_id")
        .in("id", messageIds);

      const msgMap = new Map((msgData || []).map((m: any) => [m.id, m]));
      const combined: InboxMessage[] = data.map((d: any) => {
        const msg = msgMap.get(d.message_id) || { subject: "Message", body: "", sender_id: "" };
        return { ...d, subject: (msg as any).subject, body: (msg as any).body, sender_id: (msg as any).sender_id };
      });
      setMessages(combined);
    } else {
      setMessages([]);
    }
  };

  const fetchReplies = async (messageId: string) => {
    const { data } = await supabase
      .from("admin_message_replies")
      .select("id, body, is_admin, created_at")
      .eq("message_id", messageId)
      .order("created_at", { ascending: true });
    setReplies((data as MessageReply[]) || []);
  };

  const markAsRead = async (msg: InboxMessage) => {
    setSelectedMessage(msg);
    fetchReplies(msg.message_id);
    setReplyText("");
    if (!msg.is_read) {
      await (supabase.from("admin_message_recipients") as any)
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq("id", msg.id);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, is_read: true, read_at: new Date().toISOString() } : m))
      );
    }
  };

  const sendReply = async () => {
    if (!user || !selectedMessage || !replyText.trim()) return;
    setSendingReply(true);
    const { error } = await supabase.from("admin_message_replies").insert({
      message_id: selectedMessage.message_id,
      sender_id: user.id,
      body: replyText.trim(),
      is_admin: false,
    } as any);
    if (error) {
      toast.error("Failed to send reply");
    } else {
      toast.success("Reply sent");
      setReplyText("");
      fetchReplies(selectedMessage.message_id);
    }
    setSendingReply(false);
  };

  const sendNewMessage = async () => {
    if (!user || !composeSubject.trim() || !composeBody.trim()) return;
    setComposeSending(true);
    const { error } = await supabase.from("admin_messages").insert({
      sender_id: user.id,
      subject: composeSubject.trim(),
      body: composeBody.trim(),
      is_bulk: false,
    } as any);
    if (error) {
      toast.error("Failed to send message");
    } else {
      // Send email alert
      supabase.functions.invoke("send-submission-alert", {
        body: {
          type: "in_app_message",
          subject: composeSubject.trim(),
          details: { Message: composeBody.trim().slice(0, 500) },
        },
      }).catch(() => {});

      toast.success("Message sent to admin");
      setComposeSubject("");
      setComposeBody("");
      setComposeOpen(false);
    }
    setComposeSending(false);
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
        <PopoverContent className="w-80 p-0" align="end" side="bottom" sideOffset={8} collisionPadding={8}>
          <div className="p-3 border-b border-border flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
              <Inbox className="w-4 h-4 text-primary" /> Inbox
              {unreadCount > 0 && (
                <Badge variant="secondary" className="text-[9px] px-1.5 py-0">{unreadCount} new</Badge>
              )}
            </h3>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-[10px] gap-1"
              onClick={() => { setComposeOpen(true); setOpen(false); }}
            >
              <Plus className="w-3 h-3" /> New Message
            </Button>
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

      {/* Full message dialog with replies */}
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

                {/* Replies */}
                {replies.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">Conversation</p>
                    <ScrollArea className="max-h-48">
                      <div className="space-y-2">
                        {replies.map((r) => (
                          <div
                            key={r.id}
                            className={cn(
                              "p-3 rounded-lg text-xs",
                              r.is_admin
                                ? "bg-primary/10 border border-primary/20"
                                : "bg-muted/30 border border-border/20 ml-4"
                            )}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] font-medium text-muted-foreground">
                                {r.is_admin ? "Admin" : "You"}
                              </span>
                              <span className="text-[9px] text-muted-foreground/60">
                                {format(new Date(r.created_at), "dd MMM HH:mm")}
                              </span>
                            </div>
                            <p className="text-foreground whitespace-pre-wrap">{r.body}</p>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                {/* Reply input */}
                <div className="space-y-2 pt-2 border-t border-border/20">
                  <Textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="text-xs min-h-[60px] resize-none"
                  />
                  <Button
                    size="sm"
                    onClick={sendReply}
                    disabled={!replyText.trim() || sendingReply}
                    className="gap-1.5 w-full"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    {sendingReply ? "Sending..." : "Send Reply"}
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Compose new message dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-sm flex items-center gap-2">
              <Send className="w-4 h-4 text-primary" /> Message Admin
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Subject *</label>
              <Input
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
                placeholder="What's this about?"
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Message *</label>
              <Textarea
                value={composeBody}
                onChange={(e) => setComposeBody(e.target.value)}
                placeholder="Type your message..."
                className="text-sm min-h-[100px] resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setComposeOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              onClick={sendNewMessage}
              disabled={!composeSubject.trim() || !composeBody.trim() || composeSending}
              className="gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              {composeSending ? "Sending..." : "Send Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default UserInbox;
