import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Target, Plus, Trash2, Pencil, Check, X, Lock, Unlock,
  ChevronDown, ChevronUp, Tag, Loader2, Calendar, Flag,
  CheckCircle2, Circle, Clock, Pause, AlertTriangle,
  LayoutGrid, Filter, RefreshCw, ArrowUpDown, Eye, EyeOff
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface GoalCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  sort_order: number;
}

interface BusinessGoal {
  id: string;
  title: string;
  description: string;
  icon: string;
  category_id: string | null;
  status: string;
  priority: string;
  progress: number;
  target_date: string | null;
  completed_at: string | null;
  locked: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const GOAL_EMOJIS = [
  "🎯", "🚀", "💰", "📈", "🏆", "⭐", "💎", "🔥", "✅", "📊",
  "🧠", "💡", "🛠️", "📦", "🌍", "👥", "📣", "🎨", "🔒", "⏰",
  "📱", "💻", "🤝", "📋", "🏗️", "🎉", "🧩", "📌", "🪄", "🌟",
];

const CAT_EMOJIS = [
  "📌", "📂", "🗂️", "💼", "🏷️", "🎯", "📊", "💰", "🚀", "🛠️",
  "📣", "👥", "🌍", "🔒", "⚡", "🧪", "📱", "🎨", "📈", "🏗️",
  "💡", "🤝", "📋", "🧩", "⭐", "🔔", "🏆", "💎", "🌟", "🧠",
];

const STATUSES = [
  { value: "not_started", label: "Not Started", icon: Circle, color: "text-muted-foreground" },
  { value: "in_progress", label: "In Progress", icon: Clock, color: "text-blue-400" },
  { value: "on_hold", label: "On Hold", icon: Pause, color: "text-yellow-400" },
  { value: "at_risk", label: "At Risk", icon: AlertTriangle, color: "text-orange-400" },
  { value: "completed", label: "Completed", icon: CheckCircle2, color: "text-emerald-400" },
];

const PRIORITIES = [
  { value: "low", label: "Low", color: "bg-muted text-muted-foreground" },
  { value: "medium", label: "Medium", color: "bg-blue-500/10 text-blue-400" },
  { value: "high", label: "High", color: "bg-orange-500/10 text-orange-400" },
  { value: "critical", label: "Critical", color: "bg-destructive/10 text-destructive" },
];

const AdminBusinessGoalsSection = () => {
  const { user } = useAuth();
  const [goals, setGoals] = useState<BusinessGoal[]>([]);
  const [categories, setCategories] = useState<GoalCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [showCompleted, setShowCompleted] = useState(true);
  const [sortBy, setSortBy] = useState<"date" | "priority">("date");

  // New goal form
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newIcon, setNewIcon] = useState("🎯");
  const [newCategoryId, setNewCategoryId] = useState<string>("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newTargetDate, setNewTargetDate] = useState("");

  // Edit goal form
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editIcon, setEditIcon] = useState("🎯");
  const [editCategoryId, setEditCategoryId] = useState<string>("");
  const [editPriority, setEditPriority] = useState("medium");
  const [editStatus, setEditStatus] = useState("not_started");
  const [editProgress, setEditProgress] = useState(0);
  const [editTargetDate, setEditTargetDate] = useState("");

  // Category form
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState("📌");
  const [newCatColor, setNewCatColor] = useState("hsl(217, 91%, 60%)");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatIcon, setEditCatIcon] = useState("");

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [goalsRes, catsRes] = await Promise.all([
      supabase.from("admin_business_goals").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false }),
      supabase.from("admin_business_goal_categories").select("*").order("sort_order", { ascending: true }),
    ]);
    if (goalsRes.data) setGoals(goalsRes.data as any);
    if (catsRes.data) setCategories(catsRes.data as any);
    setLoading(false);
  };

  const addGoal = async () => {
    if (!newTitle.trim() || !user) return;
    const { error } = await supabase.from("admin_business_goals").insert({
      created_by: user.id,
      title: newTitle.trim(),
      description: newDesc.trim(),
      icon: newIcon,
      category_id: newCategoryId || null,
      priority: newPriority,
      target_date: newTargetDate || null,
    } as any);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Goal added" });
    setNewTitle(""); setNewDesc(""); setNewIcon("🎯"); setNewCategoryId(""); setNewPriority("medium"); setNewTargetDate("");
    setShowAddGoal(false);
    fetchAll();
  };

  const startEdit = (g: BusinessGoal) => {
    setEditingGoalId(g.id);
    setEditTitle(g.title);
    setEditDesc(g.description);
    setEditIcon(g.icon || "🎯");
    setEditCategoryId(g.category_id || "");
    setEditPriority(g.priority);
    setEditStatus(g.status);
    setEditProgress(g.progress);
    setEditTargetDate(g.target_date || "");
  };

  const saveEdit = async () => {
    if (!editingGoalId) return;
    const { error } = await supabase.from("admin_business_goals").update({
      title: editTitle.trim(),
      description: editDesc.trim(),
      icon: editIcon,
      category_id: editCategoryId || null,
      priority: editPriority,
      status: editStatus,
      progress: editStatus === "completed" ? 100 : editProgress,
      target_date: editTargetDate || null,
      completed_at: editStatus === "completed" ? new Date().toISOString() : null,
    } as any).eq("id", editingGoalId);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Goal updated" });
    setEditingGoalId(null);
    fetchAll();
  };

  const deleteGoal = async (id: string) => {
    const { error } = await supabase.from("admin_business_goals").delete().eq("id", id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Goal deleted" });
    fetchAll();
  };

  const toggleLock = async (g: BusinessGoal) => {
    await supabase.from("admin_business_goals").update({ locked: !g.locked } as any).eq("id", g.id);
    fetchAll();
  };

  // Category management
  const addCategory = async () => {
    if (!newCatName.trim() || !user) return;
    const { error } = await supabase.from("admin_business_goal_categories").insert({
      created_by: user.id,
      name: newCatName.trim(),
      icon: newCatIcon,
      color: newCatColor,
    } as any);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setNewCatName(""); setNewCatIcon("📌"); setNewCatColor("hsl(217, 91%, 60%)");
    fetchAll();
  };

  const saveCategory = async () => {
    if (!editingCatId) return;
    await supabase.from("admin_business_goal_categories").update({ name: editCatName, icon: editCatIcon } as any).eq("id", editingCatId);
    setEditingCatId(null);
    fetchAll();
  };

  const deleteCategory = async (id: string) => {
    await supabase.from("admin_business_goal_categories").delete().eq("id", id);
    fetchAll();
  };

  const getCat = (id: string | null) => categories.find(c => c.id === id);

  const filteredGoals = goals.filter(g => {
    if (filterStatus !== "all" && g.status !== filterStatus) return false;
    if (filterCategory !== "all" && (g.category_id || "") !== filterCategory) return false;
    if (!showCompleted && g.status === "completed") return false;
    return true;
  }).sort((a, b) => {
    if (sortBy === "priority") {
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return (order[a.priority as keyof typeof order] ?? 2) - (order[b.priority as keyof typeof order] ?? 2);
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });

  const statusCounts = STATUSES.reduce((acc, s) => {
    acc[s.value] = goals.filter(g => g.status === s.value).length;
    return acc;
  }, {} as Record<string, number>);

  if (loading) return <div className="text-center text-muted-foreground py-8">Loading business goals...</div>;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <Target className="w-5 h-5 text-primary" /> Business Goals
          <span className="text-xs font-normal text-muted-foreground ml-1">({goals.length})</span>
        </h2>
      </div>

      {/* Icon Menu Toolbar */}
      <TooltipProvider delayDuration={200}>
        <div className="flex items-center gap-1 flex-wrap">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setShowAddGoal(!showAddGoal)}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg border transition-all",
                  showAddGoal ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                )}
              >
                <Plus className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom"><p className="text-xs">Add Goal</p></TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setShowCategories(!showCategories)}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg border transition-all",
                  showCategories ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                )}
              >
                <Tag className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom"><p className="text-xs">Categories</p></TooltipContent>
          </Tooltip>

          <div className="w-px h-6 bg-border mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setSortBy(sortBy === "date" ? "priority" : "date")}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg border transition-all",
                  "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                )}
              >
                <ArrowUpDown className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom"><p className="text-xs">Sort: {sortBy === "date" ? "Date" : "Priority"}</p></TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setFilterStatus("all")}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg border transition-all",
                  filterStatus !== "all" ? "bg-primary/10 text-primary border-primary/30" : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                )}
              >
                <Filter className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom"><p className="text-xs">{filterStatus !== "all" ? "Clear Filter" : "No Filter"}</p></TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setShowCompleted(!showCompleted)}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg border transition-all",
                  !showCompleted ? "bg-primary/10 text-primary border-primary/30" : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                )}
              >
                {showCompleted ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom"><p className="text-xs">{showCompleted ? "Hide Completed" : "Show Completed"}</p></TooltipContent>
          </Tooltip>

          <div className="w-px h-6 bg-border mx-1" />

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => fetchAll()}
                className="flex items-center justify-center w-9 h-9 rounded-lg border bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom"><p className="text-xs">Refresh</p></TooltipContent>
          </Tooltip>
        </div>
      </TooltipProvider>

      {/* Status summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STATUSES.map(s => {
          const StatusIcon = s.icon;
          return (
            <button
              key={s.value}
              onClick={() => setFilterStatus(filterStatus === s.value ? "all" : s.value)}
              className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all",
                filterStatus === s.value
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary/30"
              )}
            >
              <StatusIcon className={cn("w-3.5 h-3.5", s.color)} />
              {s.label}
              <span className="ml-auto font-bold">{statusCounts[s.value] || 0}</span>
            </button>
          );
        })}
      </div>

      {/* Category filter */}
      {categories.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFilterCategory("all")}
            className={cn("px-2.5 py-1 rounded-md text-[10px] font-medium border transition-all", filterCategory === "all" ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:border-primary/30")}
          >
            All categories
          </button>
          {categories.map(c => (
            <button
              key={c.id}
              onClick={() => setFilterCategory(filterCategory === c.id ? "all" : c.id)}
              className={cn("px-2.5 py-1 rounded-md text-[10px] font-medium border transition-all", filterCategory === c.id ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:border-primary/30")}
            >
              {c.icon} {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Category management panel */}
      {showCategories && (
        <div className="bg-muted/30 border border-border rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Tag className="w-4 h-4" /> Manage Categories</h3>
          <div className="flex gap-2 flex-wrap">
            {categories.map(c => (
              <div key={c.id} className="bg-card border border-border rounded-lg px-2.5 py-1.5 text-xs">
                {editingCatId === c.id ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base w-8 h-8 flex items-center justify-center rounded-md bg-muted">{editCatIcon}</span>
                      <Input value={editCatName} onChange={e => setEditCatName(e.target.value)} className="w-28 h-6 text-xs px-1.5" />
                      <button onClick={saveCategory} className="text-emerald-400 hover:text-emerald-300"><Check className="w-3.5 h-3.5" /></button>
                      <button onClick={() => setEditingCatId(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3.5 h-3.5" /></button>
                    </div>
                    <div className="flex flex-wrap gap-1 p-1.5 bg-muted/30 rounded-md border border-border max-h-20 overflow-y-auto">
                      {CAT_EMOJIS.map(e => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => setEditCatIcon(e)}
                          className={cn(
                            "w-7 h-7 rounded text-sm flex items-center justify-center transition-all",
                            editCatIcon === e ? "bg-primary/20 ring-2 ring-primary scale-110" : "hover:bg-muted"
                          )}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span>{c.icon} {c.name}</span>
                    <button onClick={() => { setEditingCatId(c.id); setEditCatName(c.name); setEditCatIcon(c.icon); }} className="text-muted-foreground hover:text-foreground"><Pencil className="w-3 h-3" /></button>
                    <button onClick={() => deleteCategory(c.id)} className="text-muted-foreground hover:text-destructive"><Trash2 className="w-3 h-3" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Pick an icon</Label>
            <div className="flex flex-wrap gap-1 p-2 bg-muted/20 rounded-lg border border-border max-h-24 overflow-y-auto">
              {CAT_EMOJIS.map(e => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setNewCatIcon(e)}
                  className={cn(
                    "w-8 h-8 rounded-md text-base flex items-center justify-center transition-all",
                    newCatIcon === e ? "bg-primary/20 ring-2 ring-primary scale-110" : "hover:bg-muted"
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
            <div className="flex gap-2 items-end">
              <span className="flex items-center justify-center w-8 h-8 rounded-md bg-muted text-base shrink-0">{newCatIcon}</span>
              <Input value={newCatName} onChange={e => setNewCatName(e.target.value)} className="h-8 text-xs flex-1" placeholder="New category name" />
              <button onClick={addCategory} disabled={!newCatName.trim()} className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-40 transition-colors">
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Goal Form */}
      {showAddGoal && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">New Business Goal</h3>
          <div>
            <Label className="text-xs text-muted-foreground">Icon</Label>
            <div className="flex flex-wrap gap-1 mt-1 p-2 bg-muted/30 rounded-lg border border-border max-h-24 overflow-y-auto">
              {GOAL_EMOJIS.map(e => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setNewIcon(e)}
                  className={cn(
                    "w-8 h-8 rounded-md text-base flex items-center justify-center transition-all",
                    newIcon === e ? "bg-primary/20 ring-2 ring-primary scale-110" : "hover:bg-muted"
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Title</Label>
              <div className="flex gap-2 mt-1">
                <span className="flex items-center justify-center w-8 h-8 rounded-md bg-muted text-base shrink-0">{newIcon}</span>
                <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="e.g. Launch premium tier" className="h-8 text-xs" />
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs text-muted-foreground">Description</Label>
              <Textarea value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Details about this goal..." rows={2} className="text-xs mt-1" />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Category</Label>
              <select value={newCategoryId} onChange={e => setNewCategoryId(e.target.value)} className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 mt-1">
                <option value="">No category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Priority</Label>
              <select value={newPriority} onChange={e => setNewPriority(e.target.value)} className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 mt-1">
                {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Target Date (optional)</Label>
              <Input type="date" value={newTargetDate} onChange={e => setNewTargetDate(e.target.value)} className="h-8 text-xs mt-1" />
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={addGoal} disabled={!newTitle.trim()} className="flex items-center gap-1.5 px-4 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-40 transition-colors">
              <Check className="w-3.5 h-3.5" /> Save Goal
            </button>
            <button onClick={() => setShowAddGoal(false)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
          </div>
        </div>
      )}

      {/* Goals List */}
      {filteredGoals.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground text-sm">
          {goals.length === 0 ? "No business goals yet. Add your first goal above!" : "No goals match the current filters."}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredGoals.map(g => {
            const cat = getCat(g.category_id);
            const statusInfo = STATUSES.find(s => s.value === g.status) || STATUSES[0];
            const priorityInfo = PRIORITIES.find(p => p.value === g.priority) || PRIORITIES[1];
            const StatusIcon = statusInfo.icon;
            const isEditing = editingGoalId === g.id;

            if (isEditing) {
              return (
                <div key={g.id} className="bg-card border-2 border-primary/30 rounded-xl p-4 space-y-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Icon</Label>
                    <div className="flex flex-wrap gap-1 mt-1 p-2 bg-muted/30 rounded-lg border border-border max-h-24 overflow-y-auto">
                      {GOAL_EMOJIS.map(e => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => setEditIcon(e)}
                          className={cn(
                            "w-8 h-8 rounded-md text-base flex items-center justify-center transition-all",
                            editIcon === e ? "bg-primary/20 ring-2 ring-primary scale-110" : "hover:bg-muted"
                          )}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <Label className="text-xs text-muted-foreground">Title</Label>
                      <div className="flex gap-2 mt-1">
                        <span className="flex items-center justify-center w-8 h-8 rounded-md bg-muted text-base shrink-0">{editIcon}</span>
                        <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="h-8 text-xs" />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <Label className="text-xs text-muted-foreground">Description</Label>
                      <Textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} rows={2} className="text-xs mt-1" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Category</Label>
                      <select value={editCategoryId} onChange={e => setEditCategoryId(e.target.value)} className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 mt-1">
                        <option value="">No category</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Priority</Label>
                      <select value={editPriority} onChange={e => setEditPriority(e.target.value)} className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 mt-1">
                        {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Status</Label>
                      <select value={editStatus} onChange={e => setEditStatus(e.target.value)} className="w-full h-8 text-xs rounded-md border border-input bg-background px-2 mt-1">
                        {STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Progress ({editStatus === "completed" ? 100 : editProgress}%)</Label>
                      <input type="range" min={0} max={100} step={5} value={editStatus === "completed" ? 100 : editProgress} onChange={e => setEditProgress(Number(e.target.value))} disabled={editStatus === "completed"} className="w-full mt-2 accent-primary" />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Target Date</Label>
                      <Input type="date" value={editTargetDate} onChange={e => setEditTargetDate(e.target.value)} className="h-8 text-xs mt-1" />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={saveEdit} className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 transition-colors">
                      <Check className="w-3.5 h-3.5" /> Save
                    </button>
                    <button onClick={() => setEditingGoalId(null)} className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">Cancel</button>
                  </div>
                </div>
              );
            }

            return (
              <div key={g.id} className={cn("bg-card border border-border rounded-xl p-4 transition-all hover:border-primary/20", g.status === "completed" && "opacity-70")}>
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => {
                      if (g.locked) return;
                      const newStatus = g.status === "completed" ? "not_started" : "completed";
                      supabase.from("admin_business_goals").update({
                        status: newStatus,
                        progress: newStatus === "completed" ? 100 : 0,
                        completed_at: newStatus === "completed" ? new Date().toISOString() : null,
                      } as any).eq("id", g.id).then(() => fetchAll());
                    }}
                    disabled={g.locked}
                    className={cn("mt-0.5 shrink-0 transition-colors", g.locked ? "cursor-not-allowed" : "cursor-pointer")}
                  >
                    <StatusIcon className={cn("w-5 h-5", statusInfo.color)} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base">{g.icon || "🎯"}</span>
                      <h4 className={cn("font-semibold text-sm text-foreground", g.status === "completed" && "line-through")}>{g.title}</h4>
                      <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", priorityInfo.color)}>{priorityInfo.label}</span>
                      {cat && <span className="text-[10px] text-muted-foreground">{cat.icon} {cat.name}</span>}
                      {g.locked && <Lock className="w-3 h-3 text-muted-foreground" />}
                    </div>
                    {g.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{g.description}</p>}
                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      {g.progress > 0 && g.progress < 100 && (
                        <div className="flex items-center gap-2 flex-1 min-w-[120px] max-w-[200px]">
                          <Progress value={g.progress} className="h-1.5" />
                          <span className="text-[10px] text-muted-foreground shrink-0">{g.progress}%</span>
                        </div>
                      )}
                      {g.target_date && (
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> Target: {g.target_date}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground/60">Added {new Date(g.created_at).toLocaleDateString()}</span>
                      {g.completed_at && <span className="text-[10px] text-emerald-400">✅ {new Date(g.completed_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => toggleLock(g)} className="p-1 text-muted-foreground hover:text-foreground transition-colors" title={g.locked ? "Unlock" : "Lock"}>
                      {g.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>
                    {!g.locked && (
                      <>
                        <button onClick={() => startEdit(g)} className="p-1 text-muted-foreground hover:text-foreground transition-colors"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => deleteGoal(g.id)} className="p-1 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminBusinessGoalsSection;
