import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format, differenceInDays, isPast } from "date-fns";
import {
  Plus, Trash2, Check, Edit2, X, ChevronDown, ChevronRight,
  Sparkles, Bot, Zap, RefreshCw, Calendar, Clock, Flag,
  AlertTriangle, CheckCircle2, Circle, Loader2, Play, Pause, Wand2, Lock, Unlock, Save,
  Bell, Eye
} from "lucide-react";

interface Task {
  id: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  category: string;
  due_date: string | null;
  completed_at: string | null;
  is_recurring: boolean;
  recurrence_frequency: string;
  recurrence_next_date: string | null;
  is_automated: boolean;
  automation_prompt: string;
  parent_task_id: string | null;
  sort_order: number;
  created_at: string;
}

interface Automation {
  id: string;
  name: string;
  description: string;
  prompt: string;
  frequency: string;
  is_active: boolean;
  last_run_at: string | null;
  next_run_at: string | null;
  category: string;
  created_at: string;
}

const CATEGORIES = ["General", "Support", "Marketing", "Development", "Finance", "Content", "Maintenance"];
const PRIORITIES = ["high", "medium", "low"];
const STATUSES = ["todo", "in_progress", "done"];
const FREQUENCIES = ["daily", "weekly", "fortnightly", "monthly"];

const PRIORITY_COLORS: Record<string, string> = {
  high: "text-red-400 bg-red-400/10",
  medium: "text-amber-400 bg-amber-400/10",
  low: "text-blue-400 bg-blue-400/10",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  todo: <Circle className="w-4 h-4 text-muted-foreground" />,
  in_progress: <Clock className="w-4 h-4 text-primary animate-pulse" />,
  done: <CheckCircle2 className="w-4 h-4 text-profit" />,
};

const AdminTasksSection: React.FC = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [automations, setAutomations] = useState<Automation[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<"tasks" | "automations">("tasks");

  // Task form
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("medium");
  const [category, setCategory] = useState("General");
  const [dueDate, setDueDate] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [frequency, setFrequency] = useState("daily");

  // Automation form
  const [showAutoForm, setShowAutoForm] = useState(false);
  const [autoName, setAutoName] = useState("");
  const [autoDesc, setAutoDesc] = useState("");
  const [autoPrompt, setAutoPrompt] = useState("");
  const [autoFreq, setAutoFreq] = useState("daily");
  const [autoCategory, setAutoCategory] = useState("General");

  // AI suggestions
  const [aiSuggestions, setAiSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [aiContext, setAiContext] = useState("");
  const [selectedSuggestions, setSelectedSuggestions] = useState<Set<number>>(new Set());
  const [editingSuggestionIdx, setEditingSuggestionIdx] = useState<number | null>(null);
  const [reworkFeedback, setReworkFeedback] = useState("");
  const [showReworkInput, setShowReworkInput] = useState(false);
  const [lockedSuggestions, setLockedSuggestions] = useState<Set<number>>(new Set());
  const [showConfirmReview, setShowConfirmReview] = useState(false);
  const [confirmItems, setConfirmItems] = useState<any[]>([]);
  const [confirmEditIdx, setConfirmEditIdx] = useState<number | null>(null);
  // Subtask expand
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());

  // Filter
  const [statusFilter, setStatusFilter] = useState<string>("all");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [tasksRes, autoRes] = await Promise.all([
      supabase.from("admin_tasks").select("*").order("sort_order").order("created_at", { ascending: false }),
      supabase.from("admin_task_automations").select("*").order("created_at", { ascending: false }),
    ]);
    if (tasksRes.data) setTasks(tasksRes.data as Task[]);
    if (autoRes.data) setAutomations(autoRes.data as Automation[]);
    setLoading(false);
  };

  // ─── Task grouping ───
  const parentTasks = useMemo(() => {
    let filtered = tasks.filter(t => !t.parent_task_id);
    if (statusFilter !== "all") filtered = filtered.filter(t => t.status === statusFilter);
    return filtered;
  }, [tasks, statusFilter]);

  const getSubtasks = (parentId: string) => tasks.filter(t => t.parent_task_id === parentId);

  // ─── Stats ───
  const stats = useMemo(() => ({
    todo: tasks.filter(t => t.status === "todo").length,
    inProgress: tasks.filter(t => t.status === "in_progress").length,
    done: tasks.filter(t => t.status === "done").length,
    overdue: tasks.filter(t => t.due_date && isPast(new Date(t.due_date)) && t.status !== "done").length,
  }), [tasks]);

  // ─── Handlers ───
  const resetForm = () => {
    setTitle(""); setDescription(""); setPriority("medium"); setCategory("General");
    setDueDate(""); setIsRecurring(false); setFrequency("daily");
    setEditingTask(null); setShowForm(false);
  };

  const handleSaveTask = async () => {
    if (!title || !user) return;
    const data: any = {
      title, description, priority, category,
      due_date: dueDate || null,
      is_recurring: isRecurring,
      recurrence_frequency: frequency,
      created_by: user.id,
    };
    if (editingTask) {
      await supabase.from("admin_tasks").update(data).eq("id", editingTask.id);
      toast.success("Task updated");
    } else {
      await supabase.from("admin_tasks").insert(data);
      toast.success("Task created");
    }
    resetForm();
    fetchAll();
  };

  const handleDeleteTask = async (id: string) => {
    await supabase.from("admin_tasks").delete().eq("id", id);
    toast.success("Task deleted");
    fetchAll();
  };

  const handleStatusChange = async (task: Task, newStatus: string) => {
    const update: any = { status: newStatus };
    if (newStatus === "done") {
      update.completed_at = new Date().toISOString();
      toast.success(`✅ Task completed: "${task.title}"`, {
        description: task.description || "Great job! This task has been marked as done.",
        duration: 5000,
      });
    } else {
      update.completed_at = null;
    }
    await supabase.from("admin_tasks").update(update).eq("id", task.id);
    fetchAll();
  };

  const startEdit = (t: Task) => {
    setEditingTask(t); setTitle(t.title); setDescription(t.description);
    setPriority(t.priority); setCategory(t.category);
    setDueDate(t.due_date || ""); setIsRecurring(t.is_recurring);
    setFrequency(t.recurrence_frequency); setShowForm(true);
  };

  const toggleExpand = (id: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ─── AI Actions ───
  const handleAiSuggest = async (reworkItems?: any[], feedback?: string) => {
    setAiLoading(true);
    setShowSuggestions(true);
    setSelectedSuggestions(new Set());
    setLockedSuggestions(new Set());
    setEditingSuggestionIdx(null);
    setShowReworkInput(false);
    try {
      let context = aiContext;
      if (reworkItems?.length) {
        context = `Please rework these suggestions that were not satisfactory:\n${JSON.stringify(reworkItems)}\n\nUser feedback: ${feedback || "Please provide different/better alternatives."}${aiContext ? `\n\nOriginal context: ${aiContext}` : ""}`;
      }
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: { action: "suggest_tasks", context },
      });
      if (error) throw error;
      setAiSuggestions(data?.items || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to get AI suggestions");
    }
    setAiLoading(false);
  };

  const handleAiFlow = async () => {
    if (!aiContext) { toast.error("Enter a description for the task flow"); return; }
    setAiLoading(true);
    setShowSuggestions(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: { action: "generate_flow", context: aiContext },
      });
      if (error) throw error;
      setAiSuggestions(data?.items || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate flow");
    }
    setAiLoading(false);
  };

  const handleAiAutomations = async () => {
    setAiLoading(true);
    setShowSuggestions(true);
    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: { action: "suggest_automations", context: aiContext },
      });
      if (error) throw error;
      setAiSuggestions(data?.items || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to get automation ideas");
    }
    setAiLoading(false);
  };

  const handleAcceptSuggestion = async (item: any, asAutomation = false) => {
    if (!user) return;
    if (asAutomation) {
      await supabase.from("admin_task_automations").insert({
        name: item.title,
        description: item.description || "",
        prompt: item.prompt || item.description || "",
        frequency: item.frequency || "daily",
        category: item.category || "General",
        created_by: user.id,
      });
      toast.success("Automation created");
    } else {
      // Create parent task
      const { data: parentData } = await supabase.from("admin_tasks").insert({
        title: item.title,
        description: item.description || "",
        priority: item.priority || "medium",
        category: item.category || "General",
        due_date: item.due_date || null,
        created_by: user.id,
      }).select("id").single();

      // Create subtasks
      if (parentData && item.subtasks?.length) {
        const subtasks = item.subtasks.map((st: any, i: number) => ({
          title: st.title,
          description: st.description || "",
          priority: item.priority || "medium",
          category: item.category || "General",
          parent_task_id: parentData.id,
          sort_order: i,
          created_by: user.id,
        }));
        await supabase.from("admin_tasks").insert(subtasks);
      }
      toast.success("Task added");
    }
    fetchAll();
  };

  // ─── Automation handlers ───
  const handleSaveAutomation = async () => {
    if (!autoName || !user) return;
    await supabase.from("admin_task_automations").insert({
      name: autoName,
      description: autoDesc,
      prompt: autoPrompt,
      frequency: autoFreq,
      category: autoCategory,
      created_by: user.id,
    });
    toast.success("Automation created");
    setAutoName(""); setAutoDesc(""); setAutoPrompt(""); setAutoFreq("daily");
    setAutoCategory("General"); setShowAutoForm(false);
    fetchAll();
  };

  const handleToggleAutomation = async (auto: Automation) => {
    await supabase.from("admin_task_automations").update({ is_active: !auto.is_active }).eq("id", auto.id);
    fetchAll();
  };

  const handleDeleteAutomation = async (id: string) => {
    await supabase.from("admin_task_automations").delete().eq("id", id);
    toast.success("Automation deleted");
    fetchAll();
  };

  if (loading) return <div className="text-center py-8 text-muted-foreground">Loading tasks…</div>;

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "To Do", value: stats.todo, icon: <Circle className="w-4 h-4" />, color: "text-muted-foreground" },
          { label: "In Progress", value: stats.inProgress, icon: <Clock className="w-4 h-4" />, color: "text-primary" },
          { label: "Done", value: stats.done, icon: <CheckCircle2 className="w-4 h-4" />, color: "text-profit" },
          { label: "Overdue", value: stats.overdue, icon: <AlertTriangle className="w-4 h-4" />, color: "text-red-400" },
        ].map(s => (
          <div key={s.label} className="bg-card border border-border rounded-xl p-4">
            <div className={cn("flex items-center gap-2 mb-1", s.color)}>{s.icon}<span className="text-xs text-muted-foreground">{s.label}</span></div>
            <p className="text-2xl font-bold text-foreground">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        {[
          { key: "tasks" as const, label: "Tasks", icon: <CheckCircle2 className="w-4 h-4" /> },
          { key: "automations" as const, label: "Automations", icon: <Bot className="w-4 h-4" /> },
        ].map(tab => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)}
            className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors",
              activeTab === tab.key ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground")}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "tasks" && (
        <>
          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { resetForm(); setShowForm(true); }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
              <Plus className="w-4 h-4" /> New Task
            </button>
            <button onClick={() => handleAiSuggest()} disabled={aiLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-colors disabled:opacity-50">
              <Sparkles className="w-4 h-4" /> AI Suggest Tasks
            </button>
            <button onClick={handleAiAutomations} disabled={aiLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors disabled:opacity-50">
              <Zap className="w-4 h-4" /> Suggest Automations
            </button>
          </div>

          {/* AI Context + Flow Generator */}
          <div className="flex gap-2">
            <input value={aiContext} onChange={e => setAiContext(e.target.value)}
              placeholder="Describe a task flow or give context for AI suggestions…"
              className="flex-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground" />
            <button onClick={handleAiFlow} disabled={aiLoading || !aiContext}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50">
              <Wand2 className="w-4 h-4" /> Generate Flow
            </button>
          </div>

          {/* AI Suggestions Panel */}
          {showSuggestions && (
            <div className="bg-violet-500/5 border border-violet-500/20 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-violet-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  {aiLoading ? "AI is thinking…" : `AI Suggestions (${aiSuggestions.length})`}
                </h3>
                <button onClick={() => { setShowSuggestions(false); setAiSuggestions([]); setSelectedSuggestions(new Set()); setShowReworkInput(false); }}
                  className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
              </div>
              {aiLoading ? (
                <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-violet-400" /></div>
              ) : aiSuggestions.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No suggestions generated</p>
              ) : (
                <>
                  {/* Bulk action bar */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                      <input type="checkbox"
                        checked={selectedSuggestions.size === aiSuggestions.length && aiSuggestions.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedSuggestions(new Set(aiSuggestions.map((_, i) => i)));
                          else setSelectedSuggestions(new Set());
                        }}
                        className="accent-primary w-3.5 h-3.5" />
                      Select All
                    </label>
                    <div className="flex gap-2">
                      {selectedSuggestions.size > 0 && (
                        <button onClick={async () => {
                          for (const idx of Array.from(selectedSuggestions)) {
                            await handleAcceptSuggestion(aiSuggestions[idx]);
                          }
                          const remaining = aiSuggestions.filter((_, i) => !selectedSuggestions.has(i));
                          setAiSuggestions(remaining);
                          setSelectedSuggestions(new Set());
                          if (remaining.length === 0) setShowSuggestions(false);
                          toast.success(`${selectedSuggestions.size} task(s) accepted`);
                        }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-profit/10 text-profit hover:bg-profit/20 transition-colors font-medium">
                          <Check className="w-4 h-4" /> Accept Selected ({selectedSuggestions.size})
                        </button>
                      )}
                      {selectedSuggestions.size > 0 && (
                        <button onClick={() => {
                          const selected = Array.from(selectedSuggestions);
                          const items = selected.map(idx => ({ ...aiSuggestions[idx] }));
                          setConfirmItems(items);
                          setConfirmEditIdx(null);
                          setShowConfirmReview(true);
                        }}
                          className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-bold shadow-md">
                          <Eye className="w-4 h-4" /> Review & Confirm 🚀
                        </button>
                      )}
                      {selectedSuggestions.size > 0 && selectedSuggestions.size < aiSuggestions.length && (
                        <button onClick={() => setShowReworkInput(true)}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors">
                          <RefreshCw className="w-3.5 h-3.5" /> Rework Unselected ({aiSuggestions.length - selectedSuggestions.size})
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Rework feedback input */}
                  {showReworkInput && (
                    <div className="flex gap-2 items-end bg-card p-3 rounded-lg border border-amber-500/20">
                      <div className="flex-1">
                        <label className="text-xs text-muted-foreground mb-1 block">What should the AI change about the unselected items?</label>
                        <input value={reworkFeedback} onChange={e => setReworkFeedback(e.target.value)}
                          placeholder="e.g. Make them more specific to marketing, change priorities…"
                          className="w-full px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground placeholder:text-muted-foreground" />
                      </div>
                      <button onClick={async () => {
                        const unselected = aiSuggestions.filter((_, i) => !selectedSuggestions.has(i));
                        for (const idx of Array.from(selectedSuggestions)) {
                          await handleAcceptSuggestion(aiSuggestions[idx]);
                        }
                        toast.success(`${selectedSuggestions.size} task(s) accepted, reworking ${unselected.length}…`);
                        handleAiSuggest(unselected, reworkFeedback);
                        setReworkFeedback("");
                      }}
                        disabled={aiLoading}
                        className="px-3 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium whitespace-nowrap">
                        Accept & Rework
                      </button>
                      <button onClick={() => setShowReworkInput(false)}
                        className="px-3 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground">Cancel</button>
                    </div>
                  )}

                  <div className="space-y-2 max-h-[400px] overflow-y-auto">
                    {aiSuggestions.map((item, i) => {
                      const isSelected = selectedSuggestions.has(i);
                      const isEditing = editingSuggestionIdx === i;
                      return (
                        <div key={i} className={cn("p-3 rounded-lg border bg-card transition-colors",
                          lockedSuggestions.has(i) ? "border-primary/40 bg-primary/5 opacity-80" : isSelected ? "border-profit/40 bg-profit/5" : "border-violet-500/20")}>
                          <div className="flex items-start gap-2">
                            <input type="checkbox" checked={isSelected}
                              disabled={lockedSuggestions.has(i)}
                              onChange={() => {
                                setSelectedSuggestions(prev => {
                                  const next = new Set(prev);
                                  next.has(i) ? next.delete(i) : next.add(i);
                                  return next;
                                });
                              }}
                              className="accent-primary w-4 h-4 mt-0.5 shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" />
                            <div className="flex-1 min-w-0">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <input value={item.title}
                                    onChange={e => { const updated = [...aiSuggestions]; updated[i] = { ...updated[i], title: e.target.value }; setAiSuggestions(updated); }}
                                    className="w-full px-2 py-1 text-sm bg-muted border border-border rounded text-foreground" />
                                  <input value={item.description}
                                    onChange={e => { const updated = [...aiSuggestions]; updated[i] = { ...updated[i], description: e.target.value }; setAiSuggestions(updated); }}
                                    className="w-full px-2 py-1 text-xs bg-muted border border-border rounded text-foreground" />
                                  <div className="flex gap-2">
                                    <select value={item.priority || "medium"}
                                      onChange={e => { const updated = [...aiSuggestions]; updated[i] = { ...updated[i], priority: e.target.value }; setAiSuggestions(updated); }}
                                      className="px-2 py-1 text-xs bg-muted border border-border rounded text-foreground">
                                      {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                                    </select>
                                    <select value={item.category || "General"}
                                      onChange={e => { const updated = [...aiSuggestions]; updated[i] = { ...updated[i], category: e.target.value }; setAiSuggestions(updated); }}
                                      className="px-2 py-1 text-xs bg-muted border border-border rounded text-foreground">
                                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                    <input type="date" value={item.due_date || ""}
                                      onChange={e => { const updated = [...aiSuggestions]; updated[i] = { ...updated[i], due_date: e.target.value || null }; setAiSuggestions(updated); }}
                                      className="px-2 py-1 text-xs bg-muted border border-border rounded text-foreground" />
                                  </div>
                                  <button onClick={() => { setEditingSuggestionIdx(null); toast.success("Changes saved"); }}
                                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
                                    <Save className="w-3 h-3" /> Save
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <p className="text-sm font-medium text-foreground">{item.title}</p>
                                  <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                                  <div className="flex items-center gap-2 mt-1.5">
                                    {item.priority && (
                                      <span className={cn("text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full",
                                        PRIORITY_COLORS[item.priority] || "bg-muted text-muted-foreground")}>
                                        {item.priority}
                                      </span>
                                    )}
                                    {item.category && <span className="text-[10px] text-muted-foreground">{item.category}</span>}
                                    {item.due_date && <span className="text-[10px] text-muted-foreground">Due: {item.due_date}</span>}
                                    {item.frequency && <span className="text-[10px] text-primary">{item.frequency}</span>}
                                  </div>
                                  {item.subtasks?.length > 0 && (
                                    <div className="mt-2 space-y-1">
                                      {item.subtasks.map((st: any, j: number) => (
                                        <div key={j} className="flex items-center gap-1.5 pl-3 border-l border-violet-500/20 group">
                                          {editingSuggestionIdx === i ? (
                                            <div className="flex-1 flex gap-1.5">
                                              <input value={st.title}
                                                onChange={e => {
                                                  const updated = [...aiSuggestions];
                                                  const subs = [...(updated[i].subtasks || [])];
                                                  subs[j] = { ...subs[j], title: e.target.value };
                                                  updated[i] = { ...updated[i], subtasks: subs };
                                                  setAiSuggestions(updated);
                                                }}
                                                className="flex-1 px-1.5 py-0.5 text-[11px] bg-muted border border-border rounded text-foreground" />
                                              <button onClick={() => {
                                                const updated = [...aiSuggestions];
                                                const subs = [...(updated[i].subtasks || [])];
                                                subs.splice(j, 1);
                                                updated[i] = { ...updated[i], subtasks: subs };
                                                setAiSuggestions(updated);
                                              }}
                                                className="p-0.5 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400">
                                                <X className="w-3 h-3" />
                                              </button>
                                            </div>
                                          ) : (
                                            <p className="text-[11px] text-muted-foreground flex-1">• {st.title}</p>
                                          )}
                                        </div>
                                      ))}
                                      {editingSuggestionIdx === i && (
                                        <button onClick={() => {
                                          const updated = [...aiSuggestions];
                                          const subs = [...(updated[i].subtasks || []), { title: "New subtask" }];
                                          updated[i] = { ...updated[i], subtasks: subs };
                                          setAiSuggestions(updated);
                                        }}
                                          className="text-[10px] text-primary hover:underline pl-3 mt-0.5">
                                          + Add subtask
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <button onClick={() => {
                                setLockedSuggestions(prev => {
                                  const next = new Set(prev);
                                  if (next.has(i)) { next.delete(i); } else {
                                    next.add(i);
                                    setEditingSuggestionIdx(prev => prev === i ? null : prev);
                                  }
                                  return next;
                                });
                              }}
                                className={cn("p-1.5 rounded-lg transition-colors", lockedSuggestions.has(i)
                                  ? "bg-primary/10 text-primary hover:bg-primary/20"
                                  : "hover:bg-muted text-muted-foreground hover:text-foreground")}
                                title={lockedSuggestions.has(i) ? "Unlock suggestion" : "Lock suggestion"}>
                                {lockedSuggestions.has(i) ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                              </button>
                              {!lockedSuggestions.has(i) && (
                                <button onClick={() => setEditingSuggestionIdx(isEditing ? null : i)}
                                  className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                                  title="Edit suggestion">
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button onClick={() => handleAcceptSuggestion(item)}
                                className="p-1.5 rounded-lg bg-profit/10 text-profit hover:bg-profit/20 transition-colors"
                                title="Add as task">
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              {item.prompt && (
                                <button onClick={() => handleAcceptSuggestion(item, true)}
                                  className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-colors"
                                  title="Save as automation">
                                  <Bot className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Confirmation Review Modal */}
          {showConfirmReview && confirmItems.length > 0 && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setShowConfirmReview(false)}>
              <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto shadow-xl animate-fade-in" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <Eye className="w-5 h-5 text-primary" /> Final Review — {confirmItems.length} Task(s)
                  </h3>
                  <button onClick={() => setShowConfirmReview(false)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
                </div>
                <p className="text-xs text-muted-foreground mb-4">Review and make final edits before creating these tasks. Click Confirm to proceed.</p>

                <div className="space-y-3">
                  {confirmItems.map((item, i) => (
                    <div key={i} className="p-3 rounded-lg border border-border bg-muted/30 space-y-2">
                      {confirmEditIdx === i ? (
                        <>
                          <input value={item.title}
                            onChange={e => { const u = [...confirmItems]; u[i] = { ...u[i], title: e.target.value }; setConfirmItems(u); }}
                            className="w-full px-2 py-1.5 text-sm bg-muted border border-border rounded text-foreground font-medium" />
                          <input value={item.description || ""}
                            onChange={e => { const u = [...confirmItems]; u[i] = { ...u[i], description: e.target.value }; setConfirmItems(u); }}
                            placeholder="Description"
                            className="w-full px-2 py-1 text-xs bg-muted border border-border rounded text-foreground" />
                          <div className="flex gap-2 flex-wrap">
                            <select value={item.priority || "medium"}
                              onChange={e => { const u = [...confirmItems]; u[i] = { ...u[i], priority: e.target.value }; setConfirmItems(u); }}
                              className="px-2 py-1 text-xs bg-muted border border-border rounded text-foreground">
                              {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                            </select>
                            <select value={item.category || "General"}
                              onChange={e => { const u = [...confirmItems]; u[i] = { ...u[i], category: e.target.value }; setConfirmItems(u); }}
                              className="px-2 py-1 text-xs bg-muted border border-border rounded text-foreground">
                              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <input type="date" value={item.due_date || ""}
                              onChange={e => { const u = [...confirmItems]; u[i] = { ...u[i], due_date: e.target.value || null }; setConfirmItems(u); }}
                              className="px-2 py-1 text-xs bg-muted border border-border rounded text-foreground" />
                          </div>
                          {/* Editable subtasks */}
                          {item.subtasks?.length > 0 && (
                            <div className="space-y-1 mt-1">
                              <p className="text-[10px] text-muted-foreground font-medium uppercase">Subtasks</p>
                              {item.subtasks.map((st: any, j: number) => (
                                <div key={j} className="flex gap-1.5 items-center pl-2 border-l-2 border-primary/20">
                                  <input value={st.title}
                                    onChange={e => {
                                      const u = [...confirmItems];
                                      const subs = [...(u[i].subtasks || [])];
                                      subs[j] = { ...subs[j], title: e.target.value };
                                      u[i] = { ...u[i], subtasks: subs };
                                      setConfirmItems(u);
                                    }}
                                    className="flex-1 px-1.5 py-0.5 text-[11px] bg-muted border border-border rounded text-foreground" />
                                  <button onClick={() => {
                                    const u = [...confirmItems];
                                    const subs = [...(u[i].subtasks || [])];
                                    subs.splice(j, 1);
                                    u[i] = { ...u[i], subtasks: subs };
                                    setConfirmItems(u);
                                  }} className="p-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive">
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                              <button onClick={() => {
                                const u = [...confirmItems];
                                const subs = [...(u[i].subtasks || []), { title: "New subtask" }];
                                u[i] = { ...u[i], subtasks: subs };
                                setConfirmItems(u);
                              }} className="text-[10px] text-primary hover:underline pl-2">+ Add subtask</button>
                            </div>
                          )}
                          <button onClick={() => { setConfirmEditIdx(null); toast.success("Edits saved"); }}
                            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-primary text-primary-foreground hover:bg-primary/90 font-medium mt-1">
                            <Save className="w-3 h-3" /> Done Editing
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground">{item.title}</p>
                              {item.description && <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>}
                              <div className="flex items-center gap-2 mt-1">
                                {item.priority && <span className={cn("text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full", PRIORITY_COLORS[item.priority] || "bg-muted text-muted-foreground")}>{item.priority}</span>}
                                {item.category && <span className="text-[10px] text-muted-foreground">{item.category}</span>}
                                {item.due_date && <span className="text-[10px] text-muted-foreground">Due: {item.due_date}</span>}
                              </div>
                              {item.subtasks?.length > 0 && (
                                <div className="mt-1.5 space-y-0.5">
                                  {item.subtasks.map((st: any, j: number) => (
                                    <p key={j} className="text-[11px] text-muted-foreground pl-2 border-l-2 border-primary/20">• {st.title}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <button onClick={() => setConfirmEditIdx(i)}
                                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground" title="Edit">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => { setConfirmItems(prev => prev.filter((_, idx) => idx !== i)); }}
                                className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive" title="Remove">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 mt-6 justify-end">
                  <button onClick={() => setShowConfirmReview(false)}
                    className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">
                    Cancel
                  </button>
                  <button onClick={async () => {
                    for (const item of confirmItems) {
                      await handleAcceptSuggestion(item);
                    }
                    setShowConfirmReview(false);
                    setAiSuggestions([]);
                    setSelectedSuggestions(new Set());
                    setShowSuggestions(false);
                    toast.success(`🚀 ${confirmItems.length} task(s) created — let's go!`, {
                      description: "All tasks are now live in your task list.",
                      duration: 5000,
                    });
                    setConfirmItems([]);
                  }}
                    disabled={confirmItems.length === 0}
                    className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-bold shadow-md disabled:opacity-50">
                    <Play className="w-4 h-4" /> Confirm & Go! 🚀 ({confirmItems.length})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Task Form */}
          {showForm && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
              <h3 className="text-sm font-bold text-foreground">{editingTask ? "Edit Task" : "New Task"}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className="text-xs text-muted-foreground">Title</label>
                  <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title"
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Priority</label>
                  <select value={priority} onChange={e => setPriority(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                    {PRIORITIES.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Category</label>
                  <select value={category} onChange={e => setCategory(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Due Date</label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                </div>
                <div className="col-span-2 md:col-span-3">
                  <label className="text-xs text-muted-foreground">Description</label>
                  <input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional details"
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                </div>
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                  <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} className="accent-primary" />
                  Recurring
                </label>
                {isRecurring && (
                  <select value={frequency} onChange={e => setFrequency(e.target.value)}
                    className="px-2 py-1 text-sm bg-muted border border-border rounded-lg text-foreground">
                    {FREQUENCIES.map(f => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
                  </select>
                )}
              </div>
              <div className="flex gap-2">
                <button onClick={handleSaveTask}
                  className="px-4 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
                  {editingTask ? "Update" : "Create Task"}
                </button>
                <button onClick={resetForm}
                  className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
              </div>
            </div>
          )}

          {/* Status Filter */}
          <div className="flex gap-1">
            {["all", ...STATUSES].map(s => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={cn("px-2.5 py-1 rounded-lg text-xs transition-colors",
                  statusFilter === s ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:text-foreground")}>
                {s === "all" ? "All" : s === "in_progress" ? "In Progress" : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>

          {/* Task List */}
          <div className="space-y-2">
            {parentTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No tasks yet — create one or ask AI for suggestions!</p>
            ) : (
              parentTasks.map(task => {
                const subtasks = getSubtasks(task.id);
                const isExpanded = expandedTasks.has(task.id);
                const overdue = task.due_date && isPast(new Date(task.due_date)) && task.status !== "done";
                return (
                  <div key={task.id}>
                    <div className={cn(
                      "flex items-center gap-3 p-3 rounded-lg border transition-colors",
                      overdue ? "border-red-500/40 bg-red-500/5" : task.status === "done" ? "border-border/30 opacity-60" : "border-border hover:border-primary/30"
                    )}>
                      {subtasks.length > 0 && (
                        <button onClick={() => toggleExpand(task.id)} className="text-muted-foreground hover:text-foreground">
                          {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                      )}
                      <button onClick={() => handleStatusChange(task, task.status === "done" ? "todo" : task.status === "todo" ? "in_progress" : "done")}
                        className="shrink-0">
                        {STATUS_ICONS[task.status]}
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-sm font-medium", task.status === "done" ? "line-through text-muted-foreground" : "text-foreground")}>{task.title}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={cn("text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full", PRIORITY_COLORS[task.priority])}>
                            {task.priority}
                          </span>
                          <span className="text-[10px] text-muted-foreground">{task.category}</span>
                          {task.due_date && (
                            <span className={cn("text-[10px]", overdue ? "text-red-400 font-bold" : "text-muted-foreground")}>
                              {overdue ? "OVERDUE · " : ""}{format(new Date(task.due_date), "dd MMM")}
                            </span>
                          )}
                          {task.is_recurring && <span className="text-[10px] text-primary">🔄 {task.recurrence_frequency}</span>}
                          {task.is_automated && <Bot className="w-3 h-3 text-violet-400" />}
                          {subtasks.length > 0 && (
                            <span className="text-[10px] text-muted-foreground">
                              {subtasks.filter(s => s.status === "done").length}/{subtasks.length} subtasks
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => startEdit(task)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground">
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => handleDeleteTask(task.id)} className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {/* Subtasks */}
                    {isExpanded && subtasks.length > 0 && (
                      <div className="ml-8 mt-1 space-y-1">
                        {subtasks.map(st => (
                          <div key={st.id} className="flex items-center gap-2 p-2 rounded-lg border border-border/30 hover:border-primary/20">
                            <button onClick={() => handleStatusChange(st, st.status === "done" ? "todo" : "done")} className="shrink-0">
                              {STATUS_ICONS[st.status]}
                            </button>
                            <p className={cn("text-sm flex-1", st.status === "done" ? "line-through text-muted-foreground" : "text-foreground")}>{st.title}</p>
                            <button onClick={() => handleDeleteTask(st.id)} className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {activeTab === "automations" && (
        <>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowAutoForm(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors">
              <Plus className="w-4 h-4" /> New Automation
            </button>
            <button onClick={handleAiAutomations} disabled={aiLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-violet-500/10 text-violet-400 hover:bg-violet-500/20 transition-colors disabled:opacity-50">
              <Sparkles className="w-4 h-4" /> AI Suggest Automations
            </button>
          </div>

          {/* AI suggestions for automations */}
          {showSuggestions && activeTab === "automations" && (
            <div className="bg-violet-500/5 border border-violet-500/20 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-violet-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" /> AI Automation Ideas
                </h3>
                <button onClick={() => { setShowSuggestions(false); setAiSuggestions([]); }} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {aiLoading ? (
                <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-violet-400" /></div>
              ) : (
                <div className="space-y-2">
                  {aiSuggestions.map((item, i) => (
                    <div key={i} className="p-3 rounded-lg border border-violet-500/20 bg-card flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-foreground">{item.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                        {item.frequency && <span className="text-[10px] text-primary mt-1 inline-block">{item.frequency}</span>}
                      </div>
                      <button onClick={() => handleAcceptSuggestion(item, true)}
                        className="p-1.5 rounded-lg bg-profit/10 text-profit hover:bg-profit/20 shrink-0" title="Save automation">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Automation Form */}
          {showAutoForm && (
            <div className="bg-card border border-border rounded-xl p-4 space-y-3 animate-fade-in">
              <h3 className="text-sm font-bold text-foreground">New Automation</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Name</label>
                  <input value={autoName} onChange={e => setAutoName(e.target.value)} placeholder="e.g. Daily ticket check"
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Frequency</label>
                  <select value={autoFreq} onChange={e => setAutoFreq(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                    {FREQUENCIES.map(f => <option key={f} value={f}>{f.charAt(0).toUpperCase() + f.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">Category</label>
                  <select value={autoCategory} onChange={e => setAutoCategory(e.target.value)}
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground">
                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="col-span-2 md:col-span-3">
                  <label className="text-xs text-muted-foreground">Description</label>
                  <input value={autoDesc} onChange={e => setAutoDesc(e.target.value)} placeholder="What does this automation do?"
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground" />
                </div>
                <div className="col-span-2 md:col-span-3">
                  <label className="text-xs text-muted-foreground">AI Prompt</label>
                  <textarea value={autoPrompt} onChange={e => setAutoPrompt(e.target.value)} rows={3}
                    placeholder="The prompt the AI agent will use to execute this task…"
                    className="w-full mt-1 px-3 py-2 text-sm bg-muted border border-border rounded-lg text-foreground resize-none" />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={handleSaveAutomation}
                  className="px-4 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium">
                  Create Automation
                </button>
                <button onClick={() => setShowAutoForm(false)}
                  className="px-4 py-2 rounded-lg text-sm bg-muted text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
              </div>
            </div>
          )}

          {/* Automation List */}
          <div className="space-y-2">
            {automations.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No automations set up. Create one or let AI suggest ideas!</p>
            ) : (
              automations.map(auto => (
                <div key={auto.id} className={cn(
                  "p-3 rounded-lg border transition-colors",
                  auto.is_active ? "border-border hover:border-primary/30" : "border-border/30 opacity-50"
                )}>
                  <div className="flex items-center gap-3">
                    <Bot className={cn("w-5 h-5 shrink-0", auto.is_active ? "text-violet-400" : "text-muted-foreground")} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">{auto.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{auto.description}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-primary">{auto.frequency}</span>
                        <span className="text-[10px] text-muted-foreground">{auto.category}</span>
                        {auto.last_run_at && <span className="text-[10px] text-muted-foreground">Last: {format(new Date(auto.last_run_at), "dd MMM HH:mm")}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => handleToggleAutomation(auto)}
                        className={cn("p-1.5 rounded-lg transition-colors", auto.is_active ? "text-profit hover:bg-profit/10" : "text-muted-foreground hover:bg-muted")}>
                        {auto.is_active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={() => handleDeleteAutomation(auto.id)}
                        className="p-1.5 rounded-lg hover:bg-red-500/20 text-muted-foreground hover:text-red-400">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default AdminTasksSection;
