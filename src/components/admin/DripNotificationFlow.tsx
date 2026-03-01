import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Bell, ChevronDown, Lock, Unlock, Pencil, Plus, Save, Trash2, X, GripVertical, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface DripMessage {
  id: string;
  day_number: number;
  title: string;
  message: string;
  is_active: boolean;
  locked: boolean;
}

const DripNotificationFlow = () => {
  const [messages, setMessages] = useState<DripMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const [editDay, setEditDay] = useState(1);
  const [addMode, setAddMode] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [newDay, setNewDay] = useState(8);
  const deleteConfirm = useDeleteConfirm();

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    const { data } = await supabase
      .from("drip_messages")
      .select("*")
      .order("day_number", { ascending: true });
    if (data) setMessages(data as any);
    setLoading(false);
  };

  const startEdit = (m: DripMessage) => {
    if (m.locked) return;
    setEditingId(m.id);
    setEditTitle(m.title);
    setEditMessage(m.message);
    setEditDay(m.day_number);
  };

  const saveEdit = async () => {
    if (!editingId || !editTitle.trim() || !editMessage.trim()) return;
    await supabase.from("drip_messages").update({
      title: editTitle.trim(),
      message: editMessage.trim(),
      day_number: editDay,
      updated_at: new Date().toISOString(),
    } as any).eq("id", editingId);
    setMessages(prev => prev.map(m => m.id === editingId ? { ...m, title: editTitle.trim(), message: editMessage.trim(), day_number: editDay } : m).sort((a, b) => a.day_number - b.day_number));
    setEditingId(null);
    toast.success("Notification updated ✅");
  };

  const toggleLock = async (m: DripMessage) => {
    const newLocked = !m.locked;
    await supabase.from("drip_messages").update({ locked: newLocked } as any).eq("id", m.id);
    setMessages(prev => prev.map(msg => msg.id === m.id ? { ...msg, locked: newLocked } : msg));
    toast.success(newLocked ? "Locked 🔒" : "Unlocked 🔓");
  };

  const toggleActive = async (m: DripMessage) => {
    if (m.locked) return;
    const newActive = !m.is_active;
    await supabase.from("drip_messages").update({ is_active: newActive } as any).eq("id", m.id);
    setMessages(prev => prev.map(msg => msg.id === m.id ? { ...msg, is_active: newActive } : msg));
    toast.success(newActive ? "Notification enabled" : "Notification disabled");
  };

  const deleteMessage = async (id: string) => {
    await supabase.from("drip_messages").delete().eq("id", id);
    setMessages(prev => prev.filter(m => m.id !== id));
    toast.success("Notification removed");
  };

  const addMessage = async () => {
    if (!newTitle.trim() || !newMessage.trim()) return;
    const { data } = await supabase.from("drip_messages").insert({
      day_number: newDay,
      title: newTitle.trim(),
      message: newMessage.trim(),
    } as any).select("*").single();
    if (data) {
      setMessages(prev => [...prev, data as any].sort((a, b) => a.day_number - b.day_number));
      setNewTitle("");
      setNewMessage("");
      setNewDay(Math.max(...messages.map(m => m.day_number), 0) + 1);
      setAddMode(false);
      toast.success("Notification added ✅");
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors"
      >
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <Bell className="w-5 h-5 text-primary" />
          Trial Notification Flow
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{messages.filter(m => m.is_active).length} active</span>
        </h2>
        <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="p-4 space-y-3">
          {loading ? (
            <p className="text-center text-muted-foreground py-6">Loading...</p>
          ) : messages.length === 0 ? (
            <p className="text-center text-muted-foreground py-6">No drip messages configured</p>
          ) : (
            <div className="space-y-2">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "rounded-lg border p-3 transition-all",
                    !m.is_active ? "opacity-50 border-border bg-muted/30" : "border-border bg-muted/50",
                    m.locked && "border-primary/20"
                  )}
                >
                  {editingId === m.id ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-muted-foreground whitespace-nowrap">Day</label>
                        <Input
                          type="number"
                          min={1}
                          value={editDay}
                          onChange={e => setEditDay(parseInt(e.target.value) || 1)}
                          className="w-20 h-8 text-sm"
                        />
                      </div>
                      <Input
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        placeholder="Title"
                        className="text-sm h-8"
                      />
                      <Textarea
                        value={editMessage}
                        onChange={e => setEditMessage(e.target.value)}
                        placeholder="Message"
                        className="text-sm min-h-[60px]"
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={saveEdit} className="gap-1.5 h-7 text-xs">
                          <Save className="w-3.5 h-3.5" /> Save
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-7 text-xs">
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0 mt-0.5">
                        {m.day_number}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{m.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 break-words">{m.message}</p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={() => toggleActive(m)}
                          className={cn("p-1.5 rounded transition-colors", m.is_active ? "text-accent hover:bg-accent/10" : "text-muted-foreground hover:bg-muted")}
                          title={m.is_active ? "Disable" : "Enable"}
                        >
                          {m.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                        </button>
                        {!m.locked && (
                          <button onClick={() => startEdit(m)} className="p-1.5 text-muted-foreground hover:text-foreground rounded transition-colors" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => toggleLock(m)}
                          className={cn("p-1.5 rounded transition-colors", m.locked ? "text-primary hover:bg-primary/10" : "text-muted-foreground hover:text-foreground")}
                          title={m.locked ? "Unlock" : "Lock"}
                        >
                          {m.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                        </button>
                        {!m.locked && (
                          <button onClick={() => deleteConfirm.requestDelete(m.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded transition-colors" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {addMode ? (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
              <p className="text-xs font-semibold text-primary">Add New Notification</p>
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted-foreground whitespace-nowrap">Day</label>
                <Input
                  type="number"
                  min={1}
                  value={newDay}
                  onChange={e => setNewDay(parseInt(e.target.value) || 1)}
                  className="w-20 h-8 text-sm"
                />
              </div>
              <Input
                value={newTitle}
                onChange={e => setNewTitle(e.target.value)}
                placeholder="e.g. 🎁 Special Offer!"
                className="text-sm h-8"
              />
              <Textarea
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                placeholder="Notification message..."
                className="text-sm min-h-[60px]"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={addMessage} disabled={!newTitle.trim() || !newMessage.trim()} className="gap-1.5 h-7 text-xs">
                  <Plus className="w-3.5 h-3.5" /> Add
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setAddMode(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => { setAddMode(true); setNewDay(Math.max(...messages.map(m => m.day_number), 0) + 1); }}
              className="gap-1.5 w-full text-xs"
            >
              <Plus className="w-3.5 h-3.5" /> Add Notification to Flow
            </Button>
          )}
        </div>
      )}

      <DeleteConfirmDialog
        open={deleteConfirm.isOpen}
        onOpenChange={() => deleteConfirm.cancelDelete()}
        onConfirm={() => deleteConfirm.confirmDelete(deleteMessage)}
        title="Delete Notification"
        description="Are you sure you want to remove this notification from the drip flow?"
      />
    </div>
  );
};

export default DripNotificationFlow;
