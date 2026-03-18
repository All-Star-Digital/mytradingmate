import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Send, Copy, Pencil, Save, X, Plus, Trash2, Eye, RefreshCw, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";

interface EmailDraft {
  id: string;
  subject: string;
  body: string;
  sender_type: string;
  created_at: string;
}

const SENDER_OPTIONS = [
  { value: "hello", label: "hello@", color: "bg-emerald-500/15 text-emerald-400" },
  { value: "alerts", label: "alerts@", color: "bg-amber-500/15 text-amber-400" },
  { value: "support", label: "support@", color: "bg-sky-500/15 text-sky-400" },
  { value: "info", label: "info@", color: "bg-purple-500/15 text-purple-400" },
];

const TONE_PRESETS = [
  { label: "Friendly & Casual", value: "friendly, warm, casual, approachable" },
  { label: "Professional", value: "professional, clear, authoritative" },
  { label: "Excited & Energetic", value: "excited, energetic, enthusiastic with emojis" },
  { label: "Urgent / FOMO", value: "urgent, create FOMO, time-sensitive" },
  { label: "Supportive & Caring", value: "supportive, caring, empathetic" },
];

const CreateEmailsSection = () => {
  const [drafts, setDrafts] = useState<EmailDraft[]>([]);
  const [activeTab, setActiveTab] = useState<"create" | "drafts">("create");

  // AI fields
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiTone, setAiTone] = useState(TONE_PRESETS[0].value);
  const [aiLoading, setAiLoading] = useState(false);

  // Manual / edit fields
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [senderType, setSenderType] = useState("hello");
  const [previewMode, setPreviewMode] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) { toast.error("Please describe the email you want"); return; }
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: {
          type: "generate",
          prompt: `Create a professional marketing/transactional email for My Trading Mate (a trading journal & portfolio management app).

INSTRUCTIONS:
- Tone: ${aiTone}
- User request: ${aiPrompt}
- Output format: Return ONLY valid JSON with two fields: "subject" (the email subject line) and "body" (the full HTML email body with inline styles)
- Use the My Trading Mate brand colors: primary blue hsl(210, 100%, 50%), dark text hsl(220, 40%, 15%), muted text hsl(220, 10%, 40%)
- Use font-family: 'DM Sans', Arial, sans-serif
- Include the logo: <img src="https://mytradingmate.lovable.app/icon-192.png" width="48" height="48" alt="My Trading Mate" style="margin-bottom:20px;" />
- Make the email responsive and professional
- Use a clear CTA button styled with background-color: hsl(210, 100%, 50%); color: #ffffff; padding: 12px 24px; border-radius: 4px; text-decoration: none; font-weight: 600;
- Do NOT include \`\`\`json markers, return raw JSON only`,
        },
      });
      if (error) throw error;

      // Parse the AI response
      const responseText = typeof data === "string" ? data : data?.result || data?.text || JSON.stringify(data);
      let parsed: { subject?: string; body?: string } = {};
      try {
        // Try to extract JSON from the response
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        }
      } catch {
        // If JSON parsing fails, use the raw text as body
        parsed = { subject: "Generated Email", body: responseText };
      }

      setSubject(parsed.subject || "Generated Email");
      setBody(parsed.body || responseText);
      toast.success("Email generated! ✨ Review and edit below.");
    } catch (err) {
      console.error("AI generation error:", err);
      toast.error("Failed to generate email. Please try again.");
    }
    setAiLoading(false);
  };

  const handleSaveDraft = () => {
    if (!subject.trim() || !body.trim()) { toast.error("Subject and body are required"); return; }
    if (editingDraftId) {
      setDrafts(prev => prev.map(d => d.id === editingDraftId ? { ...d, subject, body, sender_type: senderType } : d));
      setEditingDraftId(null);
      toast.success("Draft updated ✅");
    } else {
      const draft: EmailDraft = {
        id: crypto.randomUUID(),
        subject,
        body,
        sender_type: senderType,
        created_at: new Date().toISOString(),
      };
      setDrafts(prev => [draft, ...prev]);
      toast.success("Draft saved ✅");
    }
  };

  const handleCopyHtml = () => {
    if (!body.trim()) { toast.error("No email body to copy"); return; }
    navigator.clipboard.writeText(body);
    toast.success("HTML copied to clipboard 📋");
  };

  const handleCopySubject = () => {
    if (!subject.trim()) return;
    navigator.clipboard.writeText(subject);
    toast.success("Subject copied 📋");
  };

  const handleEditDraft = (draft: EmailDraft) => {
    setSubject(draft.subject);
    setBody(draft.body);
    setSenderType(draft.sender_type);
    setEditingDraftId(draft.id);
    setActiveTab("create");
    setPreviewMode(false);
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts(prev => prev.filter(d => d.id !== id));
    if (editingDraftId === id) {
      setEditingDraftId(null);
      setSubject("");
      setBody("");
    }
    toast.success("Draft deleted");
  };

  const handleCopyDraft = (draft: EmailDraft) => {
    const copy: EmailDraft = { ...draft, id: crypto.randomUUID(), subject: `${draft.subject} (copy)`, created_at: new Date().toISOString() };
    setDrafts(prev => [copy, ...prev]);
    toast.success("Draft duplicated 📋");
  };

  const handleNewEmail = () => {
    setSubject("");
    setBody("");
    setSenderType("hello");
    setEditingDraftId(null);
    setPreviewMode(false);
    setAiPrompt("");
  };

  const handleSaveToLog = async () => {
    if (!subject.trim() || !body.trim()) { toast.error("Subject and body are required"); return; }
    const { error } = await supabase.from("email_send_logs").insert({
      recipient_email: "draft@template",
      subject,
      sender_type: senderType,
      email_category: "template",
      status: "draft",
      email_body: body,
    } as any);
    if (error) { toast.error("Failed to save to email log"); return; }
    toast.success("Saved to Copies Of All Emails ✅");
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setActiveTab("create")}
          className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all", activeTab === "create" ? "bg-primary/10 border-primary/30 text-primary" : "bg-card border-border text-muted-foreground hover:text-foreground")}
        >
          ✏️ Create Email
        </button>
        <button
          onClick={() => setActiveTab("drafts")}
          className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all", activeTab === "drafts" ? "bg-primary/10 border-primary/30 text-primary" : "bg-card border-border text-muted-foreground hover:text-foreground")}
        >
          📁 Drafts ({drafts.length})
        </button>
        <div className="flex-1" />
        <button onClick={handleNewEmail} className="px-3 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:text-foreground hover:border-muted-foreground/30 transition-colors flex items-center gap-1.5">
          <Plus className="w-3 h-3" /> New Email
        </button>
      </div>

      {activeTab === "create" ? (
        <div className="space-y-6">
          {/* AI Assistant */}
          <div className="border border-border rounded-xl p-5 bg-gradient-to-br from-primary/5 to-transparent">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">AI Email Assistant</h3>
            </div>

            {/* Tone Presets */}
            <div className="mb-3">
              <label className="text-xs text-muted-foreground mb-1.5 block">Tone</label>
              <div className="flex flex-wrap gap-2">
                {TONE_PRESETS.map(t => (
                  <button
                    key={t.label}
                    onClick={() => setAiTone(t.value)}
                    className={cn("px-3 py-1.5 rounded-lg border text-xs font-medium transition-all", aiTone === t.value ? "bg-primary/10 border-primary/30 text-primary" : "bg-card border-border text-muted-foreground hover:text-foreground")}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt */}
            <div className="flex gap-2">
              <textarea
                value={aiPrompt}
                onChange={e => setAiPrompt(e.target.value)}
                placeholder="Describe the email you want... e.g. 'Welcome email for new trial users that highlights the trading journal features'"
                className="flex-1 min-h-[80px] rounded-lg border border-border bg-background p-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y"
              />
            </div>
            <button
              onClick={handleAiGenerate}
              disabled={aiLoading || !aiPrompt.trim()}
              className="mt-3 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-40 flex items-center gap-2"
            >
              {aiLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
              {aiLoading ? "Generating..." : "Generate Email"}
            </button>
          </div>

          {/* Manual Editor */}
          <div className="border border-border rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                {editingDraftId ? "✏️ Editing Draft" : "📝 Email Editor"}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreviewMode(!previewMode)}
                  className={cn("px-3 py-1.5 rounded-lg border text-xs font-medium transition-all flex items-center gap-1.5", previewMode ? "bg-primary/10 border-primary/30 text-primary" : "bg-card border-border text-muted-foreground hover:text-foreground")}
                >
                  <Eye className="w-3 h-3" /> {previewMode ? "Edit" : "Preview"}
                </button>
              </div>
            </div>

            {/* Sender Type */}
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Sender</label>
              <div className="flex gap-2">
                {SENDER_OPTIONS.map(s => (
                  <button
                    key={s.value}
                    onClick={() => setSenderType(s.value)}
                    className={cn("px-3 py-1.5 rounded-lg border text-xs font-medium transition-all", senderType === s.value ? s.color + " border-current" : "bg-card border-border text-muted-foreground hover:text-foreground")}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subject */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs text-muted-foreground">Subject Line</label>
                <button onClick={handleCopySubject} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
                  <Copy className="w-3 h-3" /> Copy
                </button>
              </div>
              <input
                type="text"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="Enter email subject..."
                className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Body */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs text-muted-foreground">Email Body (HTML)</label>
                <button onClick={handleCopyHtml} className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
                  <Copy className="w-3 h-3" /> Copy HTML
                </button>
              </div>
              {previewMode ? (
                <div className="border border-border rounded-xl overflow-hidden bg-white min-h-[300px]">
                  <div className="p-4" dangerouslySetInnerHTML={{ __html: body }} />
                </div>
              ) : (
                <textarea
                  value={body}
                  onChange={e => setBody(e.target.value)}
                  placeholder="Write or paste your HTML email body here..."
                  className="w-full min-h-[300px] rounded-xl border border-border bg-background p-4 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y"
                />
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button onClick={handleSaveDraft} className="px-4 py-2 rounded-xl bg-emerald-500/10 text-emerald-500 text-sm font-medium hover:bg-emerald-500/20 transition-colors flex items-center gap-1.5">
                <Save className="w-4 h-4" /> {editingDraftId ? "Update Draft" : "Save Draft"}
              </button>
              <button onClick={handleSaveToLog} className="px-4 py-2 rounded-xl bg-cyan-500/10 text-cyan-500 text-sm font-medium hover:bg-cyan-500/20 transition-colors flex items-center gap-1.5">
                <Send className="w-4 h-4" /> Save to Email Log
              </button>
              <button onClick={handleCopyHtml} className="px-4 py-2 rounded-xl bg-primary/10 text-primary text-sm font-medium hover:bg-primary/20 transition-colors flex items-center gap-1.5">
                <Copy className="w-4 h-4" /> Copy Full HTML
              </button>
              {editingDraftId && (
                <button onClick={() => { setEditingDraftId(null); handleNewEmail(); }} className="px-4 py-2 rounded-xl bg-muted text-muted-foreground text-sm font-medium hover:bg-muted/80 transition-colors flex items-center gap-1.5">
                  <X className="w-4 h-4" /> Cancel Edit
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Drafts List */
        <div className="space-y-3">
          {drafts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Pencil className="w-8 h-8 mx-auto mb-3 opacity-40" />
              <p className="text-sm">No drafts yet. Create your first email above!</p>
            </div>
          ) : (
            drafts.map(draft => (
              <div key={draft.id} className="border border-border rounded-xl p-4 hover:bg-muted/20 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={cn("text-xs px-2 py-0.5 rounded-full font-medium", SENDER_OPTIONS.find(s => s.value === draft.sender_type)?.color || "bg-muted text-muted-foreground")}>
                        {draft.sender_type}@
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(draft.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <h4 className="text-sm font-medium text-foreground truncate">{draft.subject}</h4>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                      {draft.body.replace(/<[^>]*>/g, "").slice(0, 120)}...
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => handleEditDraft(draft)} className="p-1.5 rounded-lg hover:bg-amber-500/10 text-amber-500 transition-colors" title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleCopyDraft(draft)} className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors" title="Duplicate">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDeleteDraft(draft.id)} className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

export default CreateEmailsSection;
