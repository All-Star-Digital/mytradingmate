import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Bell, ChevronDown, Lock, Unlock, Pencil, Plus, Save, Trash2, X, ToggleLeft, ToggleRight, Rocket, CheckCircle2, Circle, Eye, Edit2, ArrowRight, Sparkles, Loader2, BellRing, Copy } from "lucide-react";
import InlineEmojiButton from "@/components/admin/InlineEmojiButton";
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
  confirmed: boolean;
}

const DripNotificationFlow = () => {
  const [messages, setMessages] = useState<DripMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMessage, setEditMessage] = useState("");
  const editMessageRef = useRef<HTMLTextAreaElement>(null);
  const [editDay, setEditDay] = useState(1);
  const [addMode, setAddMode] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [newDay, setNewDay] = useState(8);
  const deleteConfirm = useDeleteConfirm();

  // Review/confirm flow state
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewStep, setReviewStep] = useState(0);
  const [confirmedSteps, setConfirmedSteps] = useState<Set<number>>(new Set());
  const [reviewEditIdx, setReviewEditIdx] = useState<number | null>(null);
  const [reviewEditTitle, setReviewEditTitle] = useState("");
  const [reviewEditMessage, setReviewEditMessage] = useState("");
  const [reviewEditDay, setReviewEditDay] = useState(1);
  const reviewEditMessageRef = useRef<HTMLTextAreaElement>(null);
  const [launching, setLaunching] = useState(false);

  // AI customization state
  const [aiPromptIdx, setAiPromptIdx] = useState<number | null>(null);
  const [aiInstruction, setAiInstruction] = useState("");
  const [lastAiInstruction, setLastAiInstruction] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPreview, setAiPreview] = useState<{ title: string; message: string } | null>(null);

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

  // ─── Review Flow ───
  const activeMessages = messages.filter(m => m.is_active);

  const startReview = () => {
    if (activeMessages.length === 0) {
      toast.error("No active notifications to review");
      return;
    }
    setReviewMode(true);
    setReviewStep(0);
    // Pre-populate confirmed steps from DB
    const preConfirmed = new Set<number>();
    activeMessages.forEach((m, i) => { if (m.confirmed) preConfirmed.add(i); });
    setConfirmedSteps(preConfirmed);
    setReviewEditIdx(null);
  };

  const currentReviewMsg = activeMessages[reviewStep];
  const allConfirmed = confirmedSteps.size === activeMessages.length;

  const confirmCurrentStep = async () => {
    const msg = activeMessages[reviewStep];
    // Persist confirmation and lock to DB
    await supabase.from("drip_messages").update({ confirmed: true, locked: true, updated_at: new Date().toISOString() } as any).eq("id", msg.id);
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, confirmed: true, locked: true } : m));
    setConfirmedSteps(prev => new Set(prev).add(reviewStep));
    setReviewEditIdx(null);
    toast.success(`Day ${msg.day_number} confirmed & locked ✅`);
    if (reviewStep < activeMessages.length - 1) {
      setReviewStep(reviewStep + 1);
    }
  };

  const startReviewEdit = async (idx: number) => {
    const msg = activeMessages[idx];
    // Un-confirm and unlock for editing
    if (msg.confirmed) {
      await supabase.from("drip_messages").update({ confirmed: false, locked: false, updated_at: new Date().toISOString() } as any).eq("id", msg.id);
      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, confirmed: false, locked: false } : m));
      setConfirmedSteps(prev => { const n = new Set(prev); n.delete(idx); return n; });
      toast("Unlocked for editing 🔓");
    }
    setReviewEditIdx(idx);
    setReviewEditTitle(msg.title);
    setReviewEditMessage(msg.message);
    setReviewEditDay(msg.day_number);
  };

  const saveReviewEdit = async (idx: number) => {
    const msg = activeMessages[idx];
    if (!reviewEditTitle.trim() || !reviewEditMessage.trim()) return;
    await supabase.from("drip_messages").update({
      title: reviewEditTitle.trim(),
      message: reviewEditMessage.trim(),
      day_number: reviewEditDay,
      updated_at: new Date().toISOString(),
    } as any).eq("id", msg.id);
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, title: reviewEditTitle.trim(), message: reviewEditMessage.trim(), day_number: reviewEditDay } : m).sort((a, b) => a.day_number - b.day_number));
    setReviewEditIdx(null);
    toast.success("Updated ✅");
  };

  const handleLaunch = async () => {
    setLaunching(true);
    try {
      const activeIds = activeMessages.map(m => m.id);
      for (const id of activeIds) {
        await supabase.from("drip_messages").update({ is_active: true } as any).eq("id", id);
      }
      setMessages(prev => prev.map(m => activeIds.includes(m.id) ? { ...m, is_active: true } : m));

      // Create admin notification alert
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from("notifications").insert({
          user_id: user.id,
          title: "🚀 Drip Flow Launched",
          message: `All ${activeMessages.length} trial emails are now active and automated. The drip campaign will send emails based on each user's trial start date.`,
        });
      }

      toast.success("🚀 Drip flow launched! All notifications are active and automated.", {
        description: `${activeMessages.length} emails confirmed and ready to send. You'll receive an alert confirming activation.`,
        duration: 6000,
      });
      setReviewMode(false);
      setConfirmedSteps(new Set());
      setReviewStep(0);
    } catch {
      toast.error("Failed to launch flow");
    }
    setLaunching(false);
  };

  // ─── AI Email Customization ───
  const handleAiCustomize = async (idx: number) => {
    const msg = activeMessages[idx];
    if (!aiInstruction.trim()) { toast.error("Enter an instruction for AI"); return; }
    setAiLoading(true);
    setAiPreview(null);
    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: {
          action: "customize_email",
          context: {
            instruction: aiInstruction.trim(),
            currentTitle: msg.title,
            currentMessage: msg.message,
            dayNumber: msg.day_number,
          },
        },
      });
      if (error) throw error;
      if (data?.email?.title && data?.email?.message) {
        setAiPreview(data.email);
        toast.success("AI suggestion ready — review below");
      } else {
        toast.error("AI returned empty response");
      }
    } catch (e: any) {
      if (e?.status === 429) toast.error("Rate limit exceeded, try again shortly");
      else if (e?.status === 402) toast.error("AI credits depleted");
      else toast.error("AI customization failed");
    }
    setAiLoading(false);
  };

  const applyAiSuggestion = async (idx: number) => {
    if (!aiPreview) return;
    const msg = activeMessages[idx];
    await supabase.from("drip_messages").update({
      title: aiPreview.title,
      message: aiPreview.message,
      updated_at: new Date().toISOString(),
    } as any).eq("id", msg.id);
    setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, title: aiPreview.title, message: aiPreview.message } : m));
    setAiPreview(null);
    setAiPromptIdx(null);
    setLastAiInstruction(aiInstruction);
    setAiInstruction("");
    toast.success("AI changes applied ✅");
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
          {/* Review Mode */}
          {reviewMode ? (
            <div className="space-y-4 animate-fade-in">
              {/* Progress bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">Review Flow — Step {reviewStep + 1} of {activeMessages.length}</p>
                  <button onClick={() => setReviewMode(false)} className="text-xs text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-1">
                  {activeMessages.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => { setReviewStep(i); setReviewEditIdx(null); }}
                      className={cn(
                        "h-2 flex-1 rounded-full transition-colors cursor-pointer",
                        confirmedSteps.has(i) ? "bg-profit" : i === reviewStep ? "bg-primary" : "bg-muted"
                      )}
                      title={`Day ${activeMessages[i].day_number}: ${activeMessages[i].title}`}
                    />
                  ))}
                </div>
              </div>

              {/* Step navigation pills */}
              <div className="flex gap-1.5 flex-wrap">
                {activeMessages.map((m, i) => (
                  <button
                    key={m.id}
                    onClick={() => { setReviewStep(i); setReviewEditIdx(null); }}
                    className={cn(
                      "flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium transition-colors border",
                      i === reviewStep ? "border-primary bg-primary/10 text-primary" :
                      confirmedSteps.has(i) ? "border-profit/30 bg-profit/10 text-profit" :
                      "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {confirmedSteps.has(i) ? (
                      <>
                        <Rocket className="w-3 h-3" />
                        <Lock className="w-2.5 h-2.5" />
                      </>
                    ) : <Circle className="w-3 h-3" />}
                    Day {m.day_number}
                  </button>
                ))}
              </div>

              {/* Current email card */}
              {currentReviewMsg && (
                <div className={cn(
                  "rounded-xl border-2 p-4 transition-all",
                  confirmedSteps.has(reviewStep) ? "border-profit/40 bg-profit/5" : "border-primary/40 bg-primary/5"
                )}>
                  {reviewEditIdx === reviewStep ? (
                    /* Edit mode */
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-muted-foreground shrink-0">Day</label>
                        <Input type="number" min={1} value={reviewEditDay} onChange={e => setReviewEditDay(parseInt(e.target.value) || 1)} className="w-20 h-8 text-sm" />
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground mb-1 block">Subject / Title</label>
                        <Input value={reviewEditTitle} onChange={e => setReviewEditTitle(e.target.value)} className="text-sm h-9" />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs text-muted-foreground">Email Body</label>
                          <InlineEmojiButton onInsert={(emoji) => setReviewEditMessage(prev => prev + emoji)} textareaRef={reviewEditMessageRef} stateSetter={setReviewEditMessage} />
                        </div>
                        <Textarea ref={reviewEditMessageRef} value={reviewEditMessage} onChange={e => setReviewEditMessage(e.target.value)} className="text-sm min-h-[100px]" />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => saveReviewEdit(reviewStep)} className="gap-1.5 h-8 text-xs">
                          <Save className="w-3.5 h-3.5" /> Save Changes
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setReviewEditIdx(null)} className="h-8 text-xs">Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    /* View mode */
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary text-sm font-bold shrink-0">
                            {currentReviewMsg.day_number}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">{currentReviewMsg.title}</p>
                            <p className="text-[10px] text-muted-foreground">
                              Sent on Day {currentReviewMsg.day_number} of trial
                              {currentReviewMsg.locked && <span className="ml-2 text-primary">🔒 Locked</span>}
                            </p>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          {confirmedSteps.has(reviewStep) && (
                            <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-profit/10 text-profit border border-profit/20">
                              <Rocket className="w-3.5 h-3.5" />
                              <Lock className="w-3 h-3" />
                              Ready to Launch!
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Inline-editable Email preview */}
                      <div className="bg-card border border-border rounded-lg p-4">
                        <div className="border-b border-border pb-2 mb-3">
                          <p className="text-[10px] text-muted-foreground">FROM: <span className="text-foreground">hello@mytradingmate.app</span></p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] text-muted-foreground shrink-0">SUBJECT:</span>
                            <input
                              type="text"
                              value={currentReviewMsg.title}
                              onChange={async (e) => {
                                const newTitle = e.target.value;
                                const msgId = currentReviewMsg.id;
                                setMessages(prev => prev.map(m => m.id === msgId ? { ...m, title: newTitle } : m));
                              }}
                              onBlur={async () => {
                                await supabase.from("drip_messages").update({ title: currentReviewMsg.title, updated_at: new Date().toISOString() } as any).eq("id", currentReviewMsg.id);
                                toast.success("Subject saved");
                              }}
                              className="flex-1 text-foreground font-medium text-[10px] bg-transparent border-none outline-none focus:ring-1 focus:ring-primary/40 rounded px-1 -mx-1 hover:bg-muted/50 transition-colors"
                            />
                            <Pencil className="w-3 h-3 text-muted-foreground/50 shrink-0" />
                          </div>
                        </div>
                        <textarea
                          value={currentReviewMsg.message}
                          onChange={(e) => {
                            const newMsg = e.target.value;
                            const msgId = currentReviewMsg.id;
                            setMessages(prev => prev.map(m => m.id === msgId ? { ...m, message: newMsg } : m));
                          }}
                          onBlur={async () => {
                            await supabase.from("drip_messages").update({ message: currentReviewMsg.message, updated_at: new Date().toISOString() } as any).eq("id", currentReviewMsg.id);
                            toast.success("Body saved");
                          }}
                          className="w-full text-sm text-foreground whitespace-pre-wrap leading-relaxed bg-transparent border-none outline-none resize-none min-h-[80px] focus:ring-1 focus:ring-primary/40 rounded p-1 -m-1 hover:bg-muted/50 transition-colors"
                          rows={Math.max(3, currentReviewMsg.message.split('\n').length + 1)}
                        />
                        <p className="text-[9px] text-muted-foreground/60 mt-2 flex items-center gap-1">
                          <Pencil className="w-2.5 h-2.5" /> Click any text above to edit directly — changes auto-save on blur
                        </p>
                      </div>

                      {/* AI Customization */}
                      {aiPromptIdx === reviewStep ? (
                        <div className="bg-muted/50 border border-border rounded-lg p-3 space-y-3 animate-fade-in">
                          <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-primary" /> AI Email Customization
                          </p>
                          {/* Tone presets */}
                          <div className="space-y-1">
                            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Quick Tones</p>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { label: "🔥 Urgent", value: "Make the tone more urgent with a sense of FOMO and countdown pressure" },
                                { label: "😊 Friendly", value: "Make it warm, friendly and conversational like a helpful friend" },
                                { label: "💼 Professional", value: "Make it professional and polished, suitable for business users" },
                                { label: "🎉 Excited", value: "Make it enthusiastic and exciting, celebrating the opportunity" },
                                { label: "✂️ Shorter", value: "Make it significantly shorter and more concise, keep only the essentials" },
                                { label: "💡 Educational", value: "Make it educational and informative, focus on value and learning" },
                                { label: "🤝 Personal", value: "Add a personal touch, make it feel like a 1-on-1 message" },
                                { label: "⚡ Action", value: "Make it action-oriented with a strong clear call-to-action" },
                              ].map(tone => (
                                <button
                                  key={tone.label}
                                  onClick={() => setAiInstruction(tone.value)}
                                  className={cn(
                                    "px-2 py-1 rounded-full text-[10px] font-medium border transition-colors",
                                    aiInstruction === tone.value
                                      ? "border-primary bg-primary/10 text-primary"
                                      : "border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
                                  )}
                                >
                                  {tone.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mb-1">Or type custom instructions</p>
                            <Textarea
                              value={aiInstruction}
                              onChange={e => setAiInstruction(e.target.value)}
                              placeholder="e.g. Make it more urgent, add a countdown feel, shorten it, make it friendlier..."
                              className="text-sm min-h-[60px]"
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={() => handleAiCustomize(reviewStep)} disabled={aiLoading || !aiInstruction.trim()} className="gap-1.5 h-7 text-xs">
                              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                              {aiLoading ? "Generating…" : "Generate"}
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => { setAiPromptIdx(null); setAiInstruction(""); setAiPreview(null); }} className="h-7 text-xs">Cancel</Button>
                          </div>

                          {/* AI Preview */}
                          {aiPreview && (
                            <div className="mt-2 rounded-lg border-2 border-primary/30 bg-primary/5 p-3 space-y-2 animate-fade-in">
                              <p className="text-[10px] font-bold text-primary uppercase tracking-wide">AI Suggestion</p>
                              <div className="bg-card border border-border rounded-lg p-3">
                                <p className="text-[10px] text-muted-foreground">SUBJECT: <span className="text-foreground font-medium">{aiPreview.title}</span></p>
                                <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed mt-2">{aiPreview.message}</p>
                              </div>
                              <div className="flex gap-2">
                                <Button size="sm" onClick={() => applyAiSuggestion(reviewStep)} className="gap-1.5 h-7 text-xs bg-profit text-white hover:bg-profit/90">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Apply Changes
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setAiPreview(null)} className="h-7 text-xs">Discard</Button>
                                <Button size="sm" variant="outline" onClick={() => { setAiPreview(null); }} className="h-7 text-xs">Try Again</Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : null}

                      {/* Actions */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => startReviewEdit(reviewStep)} className="gap-1.5 h-8 text-xs">
                              <Edit2 className="w-3.5 h-3.5" /> {confirmedSteps.has(reviewStep) ? "Unlock & Edit" : "Edit"}
                            </Button>
                          <Button size="sm" variant="outline" onClick={() => { setAiPromptIdx(reviewStep); setAiInstruction(lastAiInstruction); setAiPreview(null); }} className="gap-1.5 h-8 text-xs border-primary/30 text-primary hover:bg-primary/10">
                            <Sparkles className="w-3.5 h-3.5" /> AI Customize
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const emailText = `Subject: ${currentReviewMsg.title}\n\n${currentReviewMsg.message}`;
                              navigator.clipboard.writeText(emailText);
                              toast.success("Email copied to clipboard ✅");
                            }}
                            className="gap-1.5 h-8 text-xs"
                          >
                            <Copy className="w-3.5 h-3.5" /> Copy Email
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          {reviewStep > 0 && (
                            <Button size="sm" variant="ghost" onClick={() => { setReviewStep(reviewStep - 1); setReviewEditIdx(null); }} className="h-8 text-xs">
                              ← Previous
                            </Button>
                          )}
                          {!confirmedSteps.has(reviewStep) && (
                            <Button size="sm" onClick={confirmCurrentStep} className="gap-1.5 h-8 text-xs bg-profit text-white hover:bg-profit/90">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Confirm {reviewStep < activeMessages.length - 1 ? "" : "✓"}
                            </Button>
                          )}
                          {reviewStep < activeMessages.length - 1 && (
                            <Button size="sm" variant="ghost" onClick={() => { setReviewStep(reviewStep + 1); setReviewEditIdx(null); }} className="h-8 text-xs">
                              Next →
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Launch button — always visible, only enabled when all confirmed */}
              <div className={cn(
                "border rounded-xl p-5 text-center space-y-3 animate-fade-in",
                allConfirmed
                  ? "bg-gradient-to-r from-primary/10 to-profit/10 border-primary/30"
                  : "bg-muted/30 border-border"
              )}>
                <div className="flex items-center justify-center gap-2">
                  <Rocket className={cn("w-6 h-6", allConfirmed ? "text-primary" : "text-muted-foreground")} />
                  <p className={cn("text-lg font-bold", allConfirmed ? "text-foreground" : "text-muted-foreground")}>
                    {allConfirmed
                      ? `All ${activeMessages.length} emails confirmed!`
                      : `${confirmedSteps.size} of ${activeMessages.length} emails confirmed`}
                  </p>
                </div>
                {allConfirmed ? (
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    Launching will activate and automate the entire drip flow. Emails will be sent automatically based on each user's trial start date.
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    All emails must be reviewed and confirmed before the flow can be launched.
                  </p>
                )}
                {allConfirmed && (
                  <div className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground">
                    <BellRing className="w-3.5 h-3.5" />
                    You'll receive a notification alert confirming everything is active.
                  </div>
                )}
                <Button
                  size="lg"
                  disabled={launching || !allConfirmed}
                  onClick={handleLaunch}
                  className={cn(
                    "gap-2 px-8 py-3 font-bold shadow-lg text-base",
                    allConfirmed
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "bg-muted text-muted-foreground cursor-not-allowed"
                  )}
                >
                  <Rocket className="w-5 h-5" />
                  {launching ? "Launching…" : allConfirmed ? "Launch Flow 🚀" : `Launch Flow (${activeMessages.length - confirmedSteps.size} remaining)`}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {/* Normal list view */}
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
                            <Input type="number" min={1} value={editDay} onChange={e => setEditDay(parseInt(e.target.value) || 1)} className="w-20 h-8 text-sm" />
                          </div>
                          <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Title" className="text-sm h-8" />
                          <div className="flex items-center justify-between">
                            <label className="text-xs text-muted-foreground">Message</label>
                            <InlineEmojiButton onInsert={(emoji) => setEditMessage(prev => prev + emoji)} textareaRef={editMessageRef} stateSetter={setEditMessage} />
                          </div>
                          <Textarea ref={editMessageRef} value={editMessage} onChange={e => setEditMessage(e.target.value)} placeholder="Message" className="text-sm min-h-[60px]" />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={saveEdit} className="gap-1.5 h-7 text-xs">
                              <Save className="w-3.5 h-3.5" /> Save
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-7 text-xs">Cancel</Button>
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
                              onClick={() => {
                                const emailText = `Subject: ${m.title}\n\n${m.message}`;
                                navigator.clipboard.writeText(emailText);
                                toast.success("Email copied ✅");
                              }}
                              className="p-1.5 text-muted-foreground hover:text-primary rounded transition-colors"
                              title="Copy email"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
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

              {messages.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const allEmails = messages
                      .map((m, i) => `--- Day ${m.day_number} ---\nSubject: ${m.title}\n\n${m.message}`)
                      .join('\n\n');
                    navigator.clipboard.writeText(allEmails);
                    toast.success(`All ${messages.length} emails copied to clipboard ✅`);
                  }}
                  className="gap-1.5 text-xs"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy All Emails
                </Button>
              )}

              {/* Action buttons */}
              <div className="flex gap-2">
                {addMode ? (
                  <div className="w-full rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
                    <p className="text-xs font-semibold text-primary">Add New Notification</p>
                    <div className="flex items-center gap-2">
                      <label className="text-xs text-muted-foreground whitespace-nowrap">Day</label>
                      <Input type="number" min={1} value={newDay} onChange={e => setNewDay(parseInt(e.target.value) || 1)} className="w-20 h-8 text-sm" />
                    </div>
                    <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. 🎁 Special Offer!" className="text-sm h-8" />
                    <Textarea value={newMessage} onChange={e => setNewMessage(e.target.value)} placeholder="Notification message..." className="text-sm min-h-[60px]" />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={addMessage} disabled={!newTitle.trim() || !newMessage.trim()} className="gap-1.5 h-7 text-xs">
                        <Plus className="w-3.5 h-3.5" /> Add
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setAddMode(false)} className="h-7 text-xs">Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setAddMode(true); setNewDay(Math.max(...messages.map(m => m.day_number), 0) + 1); }}
                      className="gap-1.5 flex-1 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Notification
                    </Button>
                    {activeMessages.length > 0 && (
                      <Button
                        size="sm"
                        onClick={startReview}
                        className="gap-1.5 flex-1 text-xs bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        <Eye className="w-3.5 h-3.5" /> Review & Launch Flow
                      </Button>
                    )}
                  </>
                )}
              </div>
            </>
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
