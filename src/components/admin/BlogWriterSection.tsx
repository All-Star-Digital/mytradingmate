import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import ReactMarkdown from "react-markdown";
import {
  Plus, Trash2, Pencil, Copy, Lock, Unlock, Save, Loader2,
  Sparkles, Wand2, FileText, Eye, EyeOff, ChevronDown, ChevronRight,
  Smile, X, RotateCcw, Expand, ListOrdered, Type
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";

// ── Emoji Picker ──────────────────────────────────────────────────────
const EMOJI_CATS: Record<string, string[]> = {
  "📝 Writing": ["📝", "✍️", "📖", "📚", "📰", "🗞️", "📄", "📃", "📑", "🔖", "📋", "📓", "📒", "📕"],
  "💰 Finance": ["💰", "💵", "💸", "📈", "📉", "💹", "🏦", "💳", "🪙", "💎", "🤑", "📊", "🧾", "💲"],
  "🎯 Trading": ["🎯", "🏆", "🥇", "⚡", "🚀", "📌", "🔔", "⏰", "🛡️", "⚖️", "🧲", "🎰", "🎲", "🃏"],
  "💡 Ideas": ["💡", "🧠", "🎓", "🔍", "🔬", "🧪", "⚙️", "🛠️", "🔑", "🗝️", "🌟", "✨", "🎨", "🖌️"],
  "🌍 World": ["🌍", "🌎", "🌏", "🗺️", "🏔️", "🌋", "🏝️", "🌅", "🌆", "🏙️", "🗼", "🗽", "🏛️", "⛩️"],
  "✨ Symbols": ["✨", "⭐", "🌟", "💫", "🔥", "❤️", "💜", "💙", "💚", "🖤", "🤍", "♠️", "♦️", "♣️"],
};

const BlogEmojiPicker = ({ onSelect, onClose }: { onSelect: (e: string) => void; onClose: () => void }) => {
  const [cat, setCat] = useState(Object.keys(EMOJI_CATS)[0]);
  return (
    <div className="absolute z-50 top-full left-0 mt-2 bg-card border border-border rounded-xl shadow-xl p-4 w-80">
      <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
        {Object.keys(EMOJI_CATS).map(c => (
          <button key={c} onClick={() => setCat(c)} className={cn("px-2 py-1 text-xs rounded-lg whitespace-nowrap transition-all border", cat === c ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground")}>{c}</button>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {EMOJI_CATS[cat].map(emoji => (
          <button key={emoji} onClick={() => { onSelect(emoji); onClose(); }} className="text-xl p-1.5 rounded-lg hover:bg-primary/10 transition-colors">{emoji}</button>
        ))}
      </div>
      <button onClick={onClose} className="mt-2 w-full text-xs text-muted-foreground hover:text-foreground py-1">Close</button>
    </div>
  );
};

// ── Types ─────────────────────────────────────────────────────────────
interface Blog {
  id: string;
  created_by: string;
  title: string;
  content: string;
  icon: string;
  category: string;
  status: string;
  locked: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = ["General", "Trading", "Finance", "Crypto", "Investing", "Market Analysis", "Education", "News", "Tutorial", "Opinion"];
const TONES = [
  { value: "professional", label: "Professional" },
  { value: "casual", label: "Casual" },
  { value: "educational", label: "Educational" },
  { value: "motivational", label: "Motivational" },
  { value: "technical", label: "Technical" },
];

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  published: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  archived: "bg-yellow-500/15 text-yellow-500 border-yellow-500/30",
};

// ── Component ─────────────────────────────────────────────────────────
export default function BlogWriterSection() {
  const { user } = useAuth();
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingBlog, setEditingBlog] = useState<Blog | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [preview, setPreview] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const { deleteId, requestDelete, cancelDelete, confirmDelete, isOpen: deleteOpen } = useDeleteConfirm();

  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [icon, setIcon] = useState("📝");
  const [category, setCategory] = useState("General");
  const [status, setStatus] = useState("draft");

  // AI state
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiTone, setAiTone] = useState("professional");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");

  const fetchBlogs = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("admin_blogs" as any).select("*").order("sort_order").order("created_at", { ascending: false });
    setBlogs((data as any[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchBlogs(); }, [fetchBlogs]);

  const openNew = () => {
    setEditingBlog(null); setIsNew(true);
    setTitle(""); setContent(""); setIcon("📝"); setCategory("General"); setStatus("draft");
    setPreview(false); setAiResult("");
  };

  const openEdit = (blog: Blog) => {
    if (blog.locked) { toast.error("This blog is locked. Unlock it first."); return; }
    setEditingBlog(blog); setIsNew(false);
    setTitle(blog.title); setContent(blog.content); setIcon(blog.icon); setCategory(blog.category); setStatus(blog.status);
    setPreview(false); setAiResult("");
  };

  const saveBlog = async () => {
    if (!title.trim()) { toast.error("Title is required"); return; }
    if (!user) return;

    const payload = { title: title.trim(), content, icon, category, status, updated_at: new Date().toISOString() };

    if (isNew) {
      const { error } = await supabase.from("admin_blogs" as any).insert({ ...payload, created_by: user.id } as any);
      if (error) { toast.error("Failed to save"); return; }
      toast.success("Blog created");
    } else if (editingBlog) {
      const { error } = await supabase.from("admin_blogs" as any).update(payload as any).eq("id", editingBlog.id);
      if (error) { toast.error("Failed to update"); return; }
      toast.success("Blog updated");
    }
    setEditingBlog(null); setIsNew(false);
    fetchBlogs();
  };

  const deleteBlog = async (id: string) => {
    await supabase.from("admin_blogs" as any).delete().eq("id", id);
    toast.success("Blog deleted");
    fetchBlogs();
  };

  const copyBlog = async (blog: Blog) => {
    if (!user) return;
    const { error } = await supabase.from("admin_blogs" as any).insert({
      title: `${blog.title} (Copy)`, content: blog.content, icon: blog.icon,
      category: blog.category, status: "draft", created_by: user.id,
    } as any);
    if (error) { toast.error("Failed to copy"); return; }
    toast.success("Blog duplicated");
    fetchBlogs();
  };

  const toggleLock = async (blog: Blog) => {
    await supabase.from("admin_blogs" as any).update({ locked: !blog.locked } as any).eq("id", blog.id);
    toast.success(blog.locked ? "Blog unlocked" : "Blog locked");
    fetchBlogs();
  };

  // ── AI Assistant ────────────────────────────────────────────────────
  const callAI = async (action: string) => {
    if (action === "generate" && !aiPrompt.trim()) { toast.error("Enter a prompt"); return; }
    setAiLoading(true); setAiResult("");

    try {
      const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/blog-ai-assistant`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
        },
        body: JSON.stringify({ action, prompt: aiPrompt, existingContent: content, tone: aiTone }),
      });

      if (resp.status === 429) { toast.error("Rate limit exceeded. Try again shortly."); setAiLoading(false); return; }
      if (resp.status === 402) { toast.error("AI credits exhausted. Add funds in Settings."); setAiLoading(false); return; }
      if (!resp.ok || !resp.body) throw new Error("AI request failed");

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let result = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buffer.indexOf("\n")) !== -1) {
          let line = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") break;
          try {
            const parsed = JSON.parse(json);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) { result += delta; setAiResult(result); }
          } catch { /* partial JSON */ }
        }
      }
    } catch (e) {
      toast.error("AI error: " + (e instanceof Error ? e.message : "Unknown"));
    }
    setAiLoading(false);
  };

  const applyAiResult = () => {
    setContent(aiResult);
    setAiResult("");
    setAiOpen(false);
    toast.success("AI content applied");
  };

  // ── Render ──────────────────────────────────────────────────────────
  const isEditing = isNew || !!editingBlog;

  if (isEditing) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="flex items-center justify-between">
          <button onClick={() => { setEditingBlog(null); setIsNew(false); }} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <RotateCcw className="w-3.5 h-3.5" /> Back to Blogs
          </button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPreview(!preview)}>
              {preview ? <EyeOff className="w-3.5 h-3.5 mr-1" /> : <Eye className="w-3.5 h-3.5 mr-1" />}
              {preview ? "Edit" : "Preview"}
            </Button>
            <Button size="sm" onClick={saveBlog} className="gap-1.5">
              <Save className="w-3.5 h-3.5" /> Save
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Main editor */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <button onClick={() => setShowEmoji(!showEmoji)} className="text-2xl p-2 rounded-lg border border-border hover:bg-muted transition-colors">{icon}</button>
                {showEmoji && <BlogEmojiPicker onSelect={setIcon} onClose={() => setShowEmoji(false)} />}
              </div>
              <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Blog title..." className="text-lg font-semibold" />
            </div>

            {preview ? (
              <div className="bg-card border border-border rounded-xl p-6 min-h-[400px] prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{content}</ReactMarkdown>
              </div>
            ) : (
              <Textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Write your blog post in markdown..." rows={20} className="font-mono text-sm min-h-[400px]" />
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Category</Label>
                  <Select value={category} onValueChange={setCategory}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>{CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Status</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* AI Assistant */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <button onClick={() => setAiOpen(!aiOpen)} className="flex items-center justify-between w-full">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" /> AI Assistant
                  </CardTitle>
                  {aiOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
                </button>
              </CardHeader>
              {aiOpen && (
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tone</Label>
                    <Select value={aiTone} onValueChange={setAiTone}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{TONES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <Textarea value={aiPrompt} onChange={e => setAiPrompt(e.target.value)} placeholder="Describe what you want to write about..." rows={3} className="text-xs" />
                  <div className="grid grid-cols-2 gap-2">
                    <Button size="sm" variant="outline" onClick={() => callAI("generate")} disabled={aiLoading} className="text-xs gap-1">
                      <Wand2 className="w-3 h-3" /> Generate
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => callAI("improve")} disabled={aiLoading || !content} className="text-xs gap-1">
                      <Sparkles className="w-3 h-3" /> Improve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => callAI("expand")} disabled={aiLoading || !content} className="text-xs gap-1">
                      <Expand className="w-3 h-3" /> Expand
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => callAI("title")} disabled={aiLoading} className="text-xs gap-1">
                      <Type className="w-3 h-3" /> Titles
                    </Button>
                  </div>

                  {aiLoading && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="w-3 h-3 animate-spin" /> Generating...
                    </div>
                  )}

                  {aiResult && (
                    <div className="space-y-2">
                      <div className="bg-muted/50 rounded-lg p-3 max-h-60 overflow-y-auto text-xs prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown>{aiResult}</ReactMarkdown>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={applyAiResult} className="text-xs flex-1">Apply to Editor</Button>
                        <Button size="sm" variant="outline" onClick={() => setAiResult("")} className="text-xs">
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <FileText className="w-5 h-5 text-primary" /> Blog Writer
        </h3>
        <Button size="sm" onClick={openNew} className="gap-1.5">
          <Plus className="w-3.5 h-3.5" /> New Blog
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : blogs.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No blogs yet. Click "New Blog" to get started.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {blogs.map(blog => (
            <div key={blog.id} className={cn("flex items-center gap-3 p-3 rounded-xl border transition-all hover:shadow-sm", blog.locked ? "bg-muted/30 border-border/50" : "bg-card border-border hover:border-primary/30")}>
              <span className="text-xl">{blog.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-foreground truncate">{blog.title || "Untitled"}</h4>
                  <Badge variant="outline" className={cn("text-[9px] uppercase tracking-wider", STATUS_COLORS[blog.status])}>{blog.status}</Badge>
                  {blog.locked && <Lock className="w-3 h-3 text-muted-foreground" />}
                </div>
                <p className="text-[10px] text-muted-foreground">{blog.category} · {format(new Date(blog.updated_at), "MMM d, yyyy")}</p>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(blog)} title="Edit">
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyBlog(blog)} title="Duplicate">
                  <Copy className="w-3.5 h-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleLock(blog)} title={blog.locked ? "Unlock" : "Lock"}>
                  {blog.locked ? <Lock className="w-3.5 h-3.5 text-warning" /> : <Unlock className="w-3.5 h-3.5" />}
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => requestDelete(blog.id)} title="Delete" disabled={blog.locked}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <DeleteConfirmDialog open={deleteOpen} onOpenChange={(o) => { if (!o) cancelDelete(); }} onConfirm={() => confirmDelete(deleteBlog)} title="Delete Blog" description="Are you sure you want to delete this blog post? This cannot be undone." />
    </div>
  );
}
