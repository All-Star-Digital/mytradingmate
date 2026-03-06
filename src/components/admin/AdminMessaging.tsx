import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Send, Users, User, Search, Mail, Clock, CheckCircle2, Eye, Reply, Inbox } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface UserOption {
  id: string;
  email: string;
  displayName: string;
}

interface SentMessage {
  id: string;
  subject: string;
  body: string;
  is_bulk: boolean;
  created_at: string;
  sender_id?: string;
  recipient_count?: number;
  read_count?: number;
}

interface MessageReply {
  id: string;
  body: string;
  is_admin: boolean;
  sender_id: string;
  created_at: string;
}

export default function AdminMessaging({ users }: { users: UserOption[] }) {
  const { user } = useAuth();
  const [composeOpen, setComposeOpen] = useState(false);
  const [sendMode, setSendMode] = useState<"individual" | "bulk">("individual");
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [sentMessages, setSentMessages] = useState<SentMessage[]>([]);
  const [receivedMessages, setReceivedMessages] = useState<SentMessage[]>([]);
  const [loadingSent, setLoadingSent] = useState(true);
  const [loadingReceived, setLoadingReceived] = useState(true);
  const [viewMessage, setViewMessage] = useState<SentMessage | null>(null);
  const [messageRecipients, setMessageRecipients] = useState<{ user_id: string; is_read: boolean; read_at: string | null }[]>([]);
  const [messageReplies, setMessageReplies] = useState<MessageReply[]>([]);
  const [adminReplyText, setAdminReplyText] = useState("");
  const [sendingAdminReply, setSendingAdminReply] = useState(false);
  const [activeTab, setActiveTab] = useState("sent");

  useEffect(() => {
    fetchSentMessages();
    fetchReceivedMessages();

    // Realtime for new replies
    const channel = supabase
      .channel("admin-msg-replies")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_message_replies" }, () => {
        if (viewMessage) fetchReplies(viewMessage.id);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "admin_messages" }, () => {
        fetchReceivedMessages();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchSentMessages = async () => {
    setLoadingSent(true);
    const { data } = await supabase
      .from("admin_messages")
      .select("*")
      .eq("sender_id", user?.id || "")
      .order("created_at", { ascending: false })
      .limit(50);

    if (data) {
      const msgs = await Promise.all(
        (data as SentMessage[]).map(async (msg) => {
          const { count: recipientCount } = await supabase
            .from("admin_message_recipients")
            .select("*", { count: "exact", head: true })
            .eq("message_id", msg.id);
          const { count: readCount } = await supabase
            .from("admin_message_recipients")
            .select("*", { count: "exact", head: true })
            .eq("message_id", msg.id)
            .eq("is_read", true);
          return { ...msg, recipient_count: recipientCount || 0, read_count: readCount || 0 };
        })
      );
      setSentMessages(msgs);
    }
    setLoadingSent(false);
  };

  const fetchReceivedMessages = async () => {
    if (!user) return;
    setLoadingReceived(true);
    // Get messages where admin is a recipient but NOT the sender (user-initiated)
    const { data: recipientData } = await supabase
      .from("admin_message_recipients")
      .select("message_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (recipientData && recipientData.length > 0) {
      const messageIds = recipientData.map((r: any) => r.message_id);
      const { data: msgData } = await supabase
        .from("admin_messages")
        .select("*")
        .in("id", messageIds)
        .neq("sender_id", user.id)
        .order("created_at", { ascending: false });

      setReceivedMessages((msgData as SentMessage[]) || []);
    } else {
      setReceivedMessages([]);
    }
    setLoadingReceived(false);
  };

  const fetchReplies = async (messageId: string) => {
    const { data } = await supabase
      .from("admin_message_replies")
      .select("id, body, is_admin, sender_id, created_at")
      .eq("message_id", messageId)
      .order("created_at", { ascending: true });
    setMessageReplies((data as MessageReply[]) || []);
  };

  const viewMessageDetails = async (msg: SentMessage) => {
    setViewMessage(msg);
    setAdminReplyText("");
    fetchReplies(msg.id);
    const { data } = await supabase
      .from("admin_message_recipients")
      .select("user_id, is_read, read_at")
      .eq("message_id", msg.id);
    setMessageRecipients((data as any) || []);
  };

  const sendAdminReply = async () => {
    if (!user || !viewMessage || !adminReplyText.trim()) return;
    setSendingAdminReply(true);
    const { error } = await supabase.from("admin_message_replies").insert({
      message_id: viewMessage.id,
      sender_id: user.id,
      body: adminReplyText.trim(),
      is_admin: true,
    } as any);
    if (error) {
      toast.error("Failed to send reply");
    } else {
      toast.success("Reply sent");
      setAdminReplyText("");
      fetchReplies(viewMessage.id);
    }
    setSendingAdminReply(false);
  };

  const filteredUsers = users.filter(
    (u) =>
      u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.displayName?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const toggleUser = (userId: string) => {
    setSelectedUsers((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const selectAll = () => {
    if (selectedUsers.length === filteredUsers.length) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(filteredUsers.map((u) => u.id));
    }
  };

  const sendMessage = async () => {
    if (!user || !subject.trim() || !body.trim()) return;
    const recipients = sendMode === "bulk" ? users.map((u) => u.id) : selectedUsers;
    if (recipients.length === 0) {
      toast.error("Please select at least one recipient");
      return;
    }
    setSending(true);
    const { data: msgData, error: msgError } = await supabase
      .from("admin_messages")
      .insert({ sender_id: user.id, subject: subject.trim(), body: body.trim(), is_bulk: sendMode === "bulk" } as any)
      .select("id")
      .single();

    if (msgError || !msgData) {
      toast.error("Failed to send message");
      setSending(false);
      return;
    }

    const recipientRows = recipients.map((uid) => ({ message_id: (msgData as any).id, user_id: uid }));
    const { error: recError } = await supabase.from("admin_message_recipients").insert(recipientRows as any);
    if (recError) {
      toast.error("Failed to deliver to some recipients");
    } else {
      toast.success(`Message sent to ${recipients.length} user${recipients.length > 1 ? "s" : ""}`);
    }

    setSubject("");
    setBody("");
    setSelectedUsers([]);
    setComposeOpen(false);
    setSending(false);
    fetchSentMessages();
  };

  const getUserName = (userId: string) => {
    const u = users.find((u) => u.id === userId);
    return u ? u.displayName || u.email : userId.slice(0, 8);
  };

  const renderMessageList = (msgs: SentMessage[], loading: boolean, emptyText: string) => {
    if (loading) return <p className="text-xs text-muted-foreground py-4 text-center">Loading...</p>;
    if (msgs.length === 0) return (
      <div className="text-center py-8 border border-border/30 rounded-xl bg-muted/10">
        <Mail className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      </div>
    );
    return (
      <div className="space-y-2">
        {msgs.map((msg) => (
          <button
            key={msg.id}
            onClick={() => viewMessageDetails(msg)}
            className="w-full text-left p-4 rounded-xl border border-border/30 bg-card hover:bg-muted/20 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  {msg.is_bulk ? (
                    <Badge variant="outline" className="text-[9px] py-0 border-primary/30 text-primary gap-0.5">
                      <Users className="w-2.5 h-2.5" /> Bulk
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[9px] py-0 border-muted-foreground/30 gap-0.5">
                      <User className="w-2.5 h-2.5" /> {msg.sender_id && msg.sender_id !== user?.id ? getUserName(msg.sender_id) : "Individual"}
                    </Badge>
                  )}
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {format(new Date(msg.created_at), "dd MMM yyyy HH:mm")}
                  </span>
                </div>
                <p className="text-sm font-medium text-foreground truncate">{msg.subject}</p>
                <p className="text-xs text-muted-foreground truncate mt-0.5">{msg.body}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {msg.recipient_count !== undefined && (
                  <span className="text-[10px] text-muted-foreground">
                    {msg.read_count}/{msg.recipient_count} read
                  </span>
                )}
                <div className="w-8 h-8 rounded-full bg-muted/30 flex items-center justify-center">
                  <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" /> In-App Messages
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Send, receive & reply to messages</p>
        </div>
        <Button onClick={() => setComposeOpen(true)} className="gap-1.5">
          <Send className="w-4 h-4" /> Compose Message
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="sent" className="gap-1.5 text-xs">
            <Send className="w-3.5 h-3.5" /> Sent
          </TabsTrigger>
          <TabsTrigger value="received" className="gap-1.5 text-xs">
            <Inbox className="w-3.5 h-3.5" /> Received
            {receivedMessages.length > 0 && (
              <Badge variant="secondary" className="text-[9px] px-1.5 py-0 ml-1">{receivedMessages.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="sent" className="mt-4">
          {renderMessageList(sentMessages, loadingSent, "No messages sent yet")}
        </TabsContent>
        <TabsContent value="received" className="mt-4">
          {renderMessageList(receivedMessages, loadingReceived, "No messages from users yet")}
        </TabsContent>
      </Tabs>

      {/* Compose dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Send className="w-4 h-4 text-primary" /> Compose Message
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button size="sm" variant={sendMode === "individual" ? "default" : "outline"} onClick={() => { setSendMode("individual"); setSelectedUsers([]); }} className="gap-1.5 text-xs">
                <User className="w-3.5 h-3.5" /> Individual
              </Button>
              <Button size="sm" variant={sendMode === "bulk" ? "default" : "outline"} onClick={() => setSendMode("bulk")} className="gap-1.5 text-xs">
                <Users className="w-3.5 h-3.5" /> All Users ({users.length})
              </Button>
            </div>

            {sendMode === "individual" && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search users..." className="h-8 text-xs pl-8" />
                </div>
                {selectedUsers.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {selectedUsers.map((uid) => (
                      <Badge key={uid} variant="secondary" className="text-[10px] cursor-pointer hover:bg-destructive/20" onClick={() => toggleUser(uid)}>
                        {getUserName(uid)} ✕
                      </Badge>
                    ))}
                  </div>
                )}
                <ScrollArea className="h-40 border border-border/30 rounded-lg">
                  <div className="p-1">
                    <button onClick={selectAll} className="w-full text-left px-2 py-1.5 text-[10px] text-primary hover:bg-muted/30 rounded">
                      {selectedUsers.length === filteredUsers.length ? "Deselect All" : "Select All"}
                    </button>
                    {filteredUsers.map((u) => (
                      <label key={u.id} className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted/20 rounded cursor-pointer">
                        <Checkbox checked={selectedUsers.includes(u.id)} onCheckedChange={() => toggleUser(u.id)} />
                        <div className="min-w-0">
                          <p className="text-xs text-foreground truncate">{u.displayName || "No name"}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{u.email}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}

            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Subject *</label>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Message subject..." className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Message *</label>
              <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type your message here..." className="text-sm min-h-[120px] resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setComposeOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              onClick={sendMessage}
              disabled={!subject.trim() || !body.trim() || sending || (sendMode === "individual" && selectedUsers.length === 0)}
              className="gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? "Sending..." : `Send to ${sendMode === "bulk" ? users.length : selectedUsers.length} user${(sendMode === "bulk" ? users.length : selectedUsers.length) !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View message dialog with replies */}
      <Dialog open={!!viewMessage} onOpenChange={() => setViewMessage(null)}>
        <DialogContent className="max-w-lg">
          {viewMessage && (
            <>
              <DialogHeader>
                <DialogTitle className="text-sm flex items-center gap-2">
                  <Mail className="w-4 h-4 text-primary" /> {viewMessage.subject}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  {format(new Date(viewMessage.created_at), "dd MMM yyyy HH:mm")}
                  {viewMessage.sender_id && viewMessage.sender_id !== user?.id && (
                    <Badge variant="outline" className="text-[9px] py-0 border-accent text-accent-foreground">
                      From: {getUserName(viewMessage.sender_id)}
                    </Badge>
                  )}
                  {viewMessage.is_bulk && (
                    <Badge variant="outline" className="text-[9px] py-0 border-primary/30 text-primary">Bulk</Badge>
                  )}
                </div>
                <div className="p-3 bg-muted/20 rounded-lg border border-border/20">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{viewMessage.body}</p>
                </div>

                {/* Replies thread */}
                {messageReplies.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground mb-2">Replies ({messageReplies.length})</h4>
                    <ScrollArea className="max-h-48">
                      <div className="space-y-2">
                        {messageReplies.map((r) => (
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
                                {r.is_admin ? "You (Admin)" : getUserName(r.sender_id)}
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

                {/* Admin reply input */}
                <div className="space-y-2 pt-2 border-t border-border/20">
                  <Textarea
                    value={adminReplyText}
                    onChange={(e) => setAdminReplyText(e.target.value)}
                    placeholder="Write a reply..."
                    className="text-xs min-h-[60px] resize-none"
                  />
                  <Button
                    size="sm"
                    onClick={sendAdminReply}
                    disabled={!adminReplyText.trim() || sendingAdminReply}
                    className="gap-1.5 w-full"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    {sendingAdminReply ? "Sending..." : "Reply"}
                  </Button>
                </div>

                {/* Recipients section */}
                {messageRecipients.length > 0 && (
                  <div>
                    <h4 className="text-xs font-semibold text-muted-foreground mb-2">Recipients ({messageRecipients.length})</h4>
                    <ScrollArea className="h-32">
                      <div className="space-y-1">
                        {messageRecipients.map((r) => (
                          <div key={r.user_id} className="flex items-center justify-between px-3 py-2 rounded-lg bg-card border border-border/20">
                            <span className="text-xs text-foreground">{getUserName(r.user_id)}</span>
                            {r.is_read ? (
                              <span className="text-[10px] text-profit flex items-center gap-0.5">
                                <CheckCircle2 className="w-3 h-3" /> Read
                                {r.read_at && ` · ${format(new Date(r.read_at), "dd MMM HH:mm")}`}
                              </span>
                            ) : (
                              <span className="text-[10px] text-muted-foreground">Unread</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
