
import React, { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Plus, Trash2, Edit2, X, ChevronDown, ChevronRight,
  Lock, Unlock, Save, FileText, Search, Sparkles, Loader2, Wand2
} from "lucide-react";

interface Process {
  id: string;
  title: string;
  content: string;
  category: string;
  icon: string;
  sort_order: number;
  locked: boolean;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = ["General", "Tasks", "Automations", "Support", "Marketing", "Development", "Finance", "Onboarding"];

const DEFAULT_PROCESSES: Omit<Process, "id" | "created_at" | "updated_at" | "sort_order" | "locked">[] = [
  {
    title: "How to Create Tasks & Use AI Automations",
    icon: "📋",
    category: "Tasks",
    content: `## Creating a Task (Manual)

1. Open Admin Dashboard → click the **Tasks** card
2. You'll see the **Tasks** tab active by default with stat cards (To Do, In Progress, Done, Overdue)
3. Click **"+ New Task"** button
4. Fill in the form:
   - **Title** — Short descriptive name (e.g. "Review support tickets")
   - **Description** — Details about what needs to be done
   - **Priority** — High / Medium / Low
   - **Category** — General, Support, Marketing, Development, Finance, Content, Maintenance
   - **Due Date** — Optional deadline
   - **Recurring** — Toggle on if this repeats; choose frequency (daily / weekly / fortnightly / monthly)
5. Click **Save** — the task appears in your task list
6. Change status by clicking the status dropdown on any task (To Do → In Progress → Done)
7. When marked "Done", a completion alert fires with the task title

## Using AI to Suggest Tasks

1. In the Tasks tab, click **"✨ AI Suggest Tasks"**
2. Optionally type context in the text field first (e.g. "Focus on reducing churn this week")
3. The AI analyzes your current open tasks, upcoming expenses, and unresolved support tickets
4. It returns 3-5 prioritized suggestions, each with title, description, priority, category, and due date
5. For each suggestion you can:
   - **Select** (checkbox) → accept individually or bulk-accept
   - **Edit** (pencil icon) → modify title/description inline
   - **Lock** (padlock) → protect it from being changed during rework
   - **Reject** → deselect and provide rework feedback
6. Click **"Accept Selected"** to move chosen suggestions to the confirm stage
7. In **Review & Confirm**, do final edits on each task and its subtasks (rename, delete steps, add new ones)
8. Click **"✅ Confirm & Create All"** to save everything to the database

## Generating a Task Flow

1. Type a description in the context field (e.g. "Launch email campaign for new feature")
2. Click **"🪄 Generate Flow"**
3. The AI creates a parent task with ordered subtasks
4. Review, edit, and confirm the same way as suggestions above

## Creating Automations

1. Switch to the **Automations** tab
2. Click **"+ New Automation"** to create manually, or click **"⚡ Suggest Automations"** for AI ideas
3. Each automation has:
   - **Name** — What it does
   - **Description** — Detailed explanation
   - **Prompt** — The AI instruction that runs when triggered
   - **Frequency** — How often it should run (daily / weekly / monthly)
   - **Category** — Organizational grouping
4. Toggle automations on/off with the play/pause button
5. AI-suggested automations can also be accepted directly from the suggestions panel`,
  },
];

const WrittenProcessesSection: React.FC = () => {
  const { user } = useAuth();
  const [processes, setProcesses] = useState<Process[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // AI state
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingProcess, setEditingProcess] = useState<Process | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState("General");
  const [icon, setIcon] = useState("📋");

  useEffect(() => { fetchProcesses(); }, []);

  const fetchProcesses = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("admin_written_processes")
      .select("*")
      .order("sort_order")
      .order("created_at", { ascending: false });
    setProcesses((data as Process[]) || []);
    setLoading(false);
  };

  const seedDefaults = async () => {
    if (!user) return;
    for (let i = 0; i < DEFAULT_PROCESSES.length; i++) {
      const p = DEFAULT_PROCESSES[i];
      await supabase.from("admin_written_processes").insert({
        title: p.title,
        content: p.content,
        category: p.category,
        icon: p.icon,
        sort_order: i,
        created_by: user.id,
      });
    }
    toast.success("Default processes added");
    fetchProcesses();
  };

  const resetForm = () => {
    setTitle(""); setContent(""); setCategory("General"); setIcon("📋");
    setEditingProcess(null); setShowForm(false); setAiPrompt("");
  };

  const handleAiGenerate = async () => {
    if (!aiPrompt) return;
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: {
          action: "generate_process",
          context: {
            instruction: aiPrompt,
            currentTitle: title || undefined,
            currentContent: content || undefined,
          },
        },
      });
      if (error) throw error;
      const p = data?.process;
      if (p) {
        if (p.title) setTitle(p.title);
        if (p.content) setContent(p.content);
        if (p.category) setCategory(p.category);
        if (p.icon) setIcon(p.icon);
        toast.success("AI content generated — review and save when ready");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate process");
    }
    setAiLoading(false);
  };

  const handleSave = async () => {
    if (!title || !content || !user) return;
    const payload = { title, content, category, icon, created_by: user.id, updated_at: new Date().toISOString() };
    if (editingProcess) {
      await supabase.from("admin_written_processes").update(payload).eq("id", editingProcess.id);
      toast.success("Process updated");
    } else {
      await supabase.from("admin_written_processes").insert(payload);
      toast.success("Process created");
    }
    resetForm();
    fetchProcesses();
  };

  const handleDelete = async (id: string) => {
    await supabase.from("admin_written_processes").delete().eq("id", id);
    toast.success("Process deleted");
    fetchProcesses();
  };

  const toggleLock = async (p: Process) => {
    await supabase.from("admin_written_processes").update({ locked: !p.locked }).eq("id", p.id);
    fetchProcesses();
  };

  const startEdit = (p: Process) => {
    if (p.locked) { toast.error("Unlock this process first"); return; }
    setEditingProcess(p); setTitle(p.title); setContent(p.content);
    setCategory(p.category); setIcon(p.icon); setShowForm(true);
  };

  const filtered = processes.filter(p => {
    const matchSearch = !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.content.toLowerCase().includes(search.toLowerCase());
    const matchCat = categoryFilter === "all" || p.category === categoryFilter;
    return matchSearch && matchCat;
  });

  const usedCategories = [...new Set(processes.map(p => p.category))];

  if (loading) return <div className="text-center py-8 text-muted-foreground">Loading processes…</div>;

  return (
    <div className="space-y-6">
      {/* Header actions */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { resetForm(); setShowForm(true); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
            <Plus className="w-4 h-4" /> New Process
          </button>
          {processes.length === 0 && (
            <button onClick={seedDefaults}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-colors">
              <FileText className="w-4 h-4" /> Load Default Guides
            </button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{processes.length} process{processes.length !== 1 ? "es" : ""}</p>
      </div>

      {/* Search & filter */}
      {processes.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search processes…"
              className="w-full pl-9 pr-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground" />
          </div>
          <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
            <option value="all">All Categories</option>
            {usedCategories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}

      {/* Form */}
      {showForm && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-foreground">{editingProcess ? "Edit Process" : "New Process"}</h3>
            <button onClick={resetForm} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={icon} onChange={e => setIcon(e.target.value)} placeholder="Icon emoji"
              className="px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground w-20" maxLength={4} />
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Process title"
              className="px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground sm:col-span-2" />
          </div>
          <select value={category} onChange={e => setCategory(e.target.value)}
            className="px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground w-full">
            {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          {/* AI Assistant */}
          <div className="bg-violet-500/5 border border-violet-500/20 rounded-lg p-3 space-y-2">
            <h4 className="text-xs font-semibold text-violet-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> AI Process Writer
            </h4>
            <div className="flex gap-2">
              <input value={aiPrompt} onChange={e => setAiPrompt(e.target.value)}
                placeholder={content ? "Describe how to improve this process…" : "Describe the process you want to create…"}
                className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground"
                onKeyDown={e => { if (e.key === "Enter" && aiPrompt && !aiLoading) handleAiGenerate(); }} />
              <button onClick={handleAiGenerate} disabled={aiLoading || !aiPrompt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-colors disabled:opacity-50 shrink-0">
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                {aiLoading ? "Generating…" : content ? "Enhance" : "Generate"}
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {content ? "AI will rewrite/enhance your existing content based on your instruction." : "AI will generate a full step-by-step process document from your description."}
            </p>
          </div>

          <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Write the process steps here (supports markdown formatting)…"
            rows={12}
            className="w-full px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground font-mono" />
          <div className="flex justify-end gap-2">
            <button onClick={resetForm} className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground">Cancel</button>
            <button onClick={handleSave} disabled={!title || !content}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
              <Save className="w-4 h-4" /> {editingProcess ? "Update" : "Save"}
            </button>
          </div>
        </div>
      )}

      {/* Process list */}
      {filtered.length === 0 && !showForm && (
        <div className="text-center py-12 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm">No written processes yet. Create one or load the defaults.</p>
        </div>
      )}

      <div className="space-y-2">
        {filtered.map(p => (
          <div key={p.id} className="bg-card border border-border rounded-xl overflow-hidden">
            <button
              onClick={() => setExpandedId(expandedId === p.id ? null : p.id)}
              className="w-full flex items-center gap-3 p-4 text-left hover:bg-muted/50 transition-colors"
            >
              {expandedId === p.id ? <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" /> : <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />}
              <span className="text-lg">{p.icon}</span>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-foreground truncate">{p.title}</h4>
                <span className="text-xs text-muted-foreground">{p.category}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0" onClick={e => e.stopPropagation()}>
                <button onClick={() => toggleLock(p)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                  {p.locked ? <Lock className="w-3.5 h-3.5 text-amber-400" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button onClick={() => startEdit(p)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                {!p.locked && (
                  <button onClick={() => handleDelete(p.id)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </button>
            {expandedId === p.id && (
              <div className="px-4 pb-4 border-t border-border pt-3 animate-fade-in">
                <div className="prose prose-sm prose-invert max-w-none text-foreground whitespace-pre-wrap text-sm leading-relaxed">
                  {p.content.split('\n').map((line, i) => {
                    if (line.startsWith('## ')) return <h3 key={i} className="text-base font-bold text-foreground mt-4 mb-2">{line.replace('## ', '')}</h3>;
                    if (line.startsWith('- **')) return <p key={i} className="ml-4 text-sm text-foreground">{line}</p>;
                    if (/^\d+\.\s/.test(line)) return <p key={i} className="ml-2 text-sm text-foreground">{line}</p>;
                    if (line.trim() === '') return <br key={i} />;
                    return <p key={i} className="text-sm text-muted-foreground">{line}</p>;
                  })}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default WrittenProcessesSection;
