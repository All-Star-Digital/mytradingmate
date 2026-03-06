import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Send, Users, User, Search, Mail, Clock, CheckCircle2, Eye } from "lucide-react";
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
  recipient_count?: number;
  read_count?: number;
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
  const [loadingSent, setLoadingSent] = useState(true);
  const [viewMessage, setViewMessage] = useState<SentMessage | null>(null);
  const [messageRecipients, setMessageRecipients] = useState<{ user_id: string; is_read: boolean; read_at: string | null }[]>([]);

  useEffect(() => {
    fetchSentMessages();
  }, []);

  const fetchSentMessages = async () => {
    setLoadingSent(true);
    const { data } = await supabase
      .from("admin_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    
    if (data) {
      // Get recipient counts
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

  const viewMessageDetails = async (msg: SentMessage) => {
    setViewMessage(msg);
    const { data } = await supabase
      .from("admin_message_recipients")
      .select("user_id, is_read, read_at")
      .eq("message_id", msg.id);
    setMessageRecipients((data as any) || []);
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

    // Create the message
    const { data: msgData, error: msgError } = await supabase
      .from("admin_messages")
      .insert({
        sender_id: user.id,
        subject: subject.trim(),
        body: body.trim(),
        is_bulk: sendMode === "bulk",
      } as any)
      .select("id")
      .single();

    if (msgError || !msgData) {
      toast.error("Failed to send message");
      setSending(false);
      return;
    }

    // Create recipient records
    const recipientRows = recipients.map((uid) => ({
      message_id: (msgData as any).id,
      user_id: uid,
    }));

    const { error: recError } = await supabase
      .from("admin_message_recipients")
      .insert(recipientRows as any);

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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Mail className="w-5 h-5 text-primary" /> In-App Messages
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">Send messages to individual users or broadcast to everyone</p>
        </div>
        <Button onClick={() => setComposeOpen(true)} className="gap-1.5">
          <Send className="w-4 h-4" /> Compose Message
        </Button>
      </div>

      {/* Sent messages list */}
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Sent Messages</h3>
        {loadingSent ? (
          <p className="text-xs text-muted-foreground py-4 text-center">Loading...</p>
        ) : sentMessages.length === 0 ? (
          <div className="text-center py-8 border border-border/30 rounded-xl bg-muted/10">
            <Mail className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No messages sent yet</p>
          </div>
        ) : (
          <div className="space-y-2">
            {sentMessages.map((msg) => (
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
                          <User className="w-2.5 h-2.5" /> Individual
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
                    <span className="text-[10px] text-muted-foreground">
                      {msg.read_count}/{msg.recipient_count} read
                    </span>
                    <div className="w-8 h-8 rounded-full bg-muted/30 flex items-center justify-center">
                      <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compose dialog */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Send className="w-4 h-4 text-primary" /> Compose Message
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Send mode */}
            <div className="flex gap-2">
              <Button
                size="sm"
                variant={sendMode === "individual" ? "default" : "outline"}
                onClick={() => { setSendMode("individual"); setSelectedUsers([]); }}
                className="gap-1.5 text-xs"
              >
                <User className="w-3.5 h-3.5" /> Individual
              </Button>
              <Button
                size="sm"
                variant={sendMode === "bulk" ? "default" : "outline"}
                onClick={() => setSendMode("bulk")}
                className="gap-1.5 text-xs"
              >
                <Users className="w-3.5 h-3.5" /> All Users ({users.length})
              </Button>
            </div>

            {/* User selection for individual */}
            {sendMode === "individual" && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users..."
                    className="h-8 text-xs pl-8"
                  />
                </div>
                {selectedUsers.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {selectedUsers.map((uid) => (
                      <Badge
                        key={uid}
                        variant="secondary"
                        className="text-[10px] cursor-pointer hover:bg-destructive/20"
                        onClick={() => toggleUser(uid)}
                      >
                        {getUserName(uid)} ✕
                      </Badge>
                    ))}
                  </div>
                )}
                <ScrollArea className="h-40 border border-border/30 rounded-lg">
                  <div className="p-1">
                    <button
                      onClick={selectAll}
                      className="w-full text-left px-2 py-1.5 text-[10px] text-primary hover:bg-muted/30 rounded"
                    >
                      {selectedUsers.length === filteredUsers.length ? "Deselect All" : "Select All"}
                    </button>
                    {filteredUsers.map((u) => (
                      <label
                        key={u.id}
                        className="flex items-center gap-2 px-2 py-1.5 hover:bg-muted/20 rounded cursor-pointer"
                      >
                        <Checkbox
                          checked={selectedUsers.includes(u.id)}
                          onCheckedChange={() => toggleUser(u.id)}
                        />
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
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Message subject..."
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Message *</label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Type your message here..."
                className="text-sm min-h-[120px] resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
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

      {/* View message dialog */}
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
                  {viewMessage.is_bulk && (
                    <Badge variant="outline" className="text-[9px] py-0 border-primary/30 text-primary">Bulk</Badge>
                  )}
                </div>
                <div className="p-3 bg-muted/20 rounded-lg border border-border/20">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{viewMessage.body}</p>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-muted-foreground mb-2">
                    Recipients ({messageRecipients.length})
                  </h4>
                  <ScrollArea className="h-48">
                    <div className="space-y-1">
                      {messageRecipients.map((r) => (
                        <div
                          key={r.user_id}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-card border border-border/20"
                        >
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
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
