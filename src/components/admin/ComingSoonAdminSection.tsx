import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Rocket, ChevronDown, Lock, Unlock, Pencil, Plus, Save, Trash2, ToggleLeft, ToggleRight, Calendar, Bell, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { format, differenceInDays, isPast } from "date-fns";

interface Feature {
  id: string;
  title: string;
  description: string;
  release_date: string | null;
  status: string;
  sort_order: number;
  is_active: boolean;
  locked: boolean;
}

interface FeatureRule {
  id: string;
  feature_id: string;
  start_work_date: string | null;
  target_complete_date: string | null;
  notify_days_before_start: number;
  notify_days_before_deadline: number;
  notify_on_overdue: boolean;
  notes: string;
}

const STATUSES = [
  { value: "planned", label: "Planned" },
  { value: "in_progress", label: "In Progress" },
  { value: "beta", label: "Beta" },
  { value: "released", label: "Released" },
];

const STATUS_COLORS: Record<string, string> = {
  planned: "bg-blue-500/10 text-blue-400",
  in_progress: "bg-amber-500/10 text-amber-400",
  beta: "bg-purple-500/10 text-purple-400",
  released: "bg-accent/10 text-accent",
};

const ComingSoonAdminSection = () => {
  const { user } = useAuth();
  const [features, setFeatures] = useState<Feature[]>([]);
  const [featureRules, setFeatureRules] = useState<Record<string, FeatureRule>>({});
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editStatus, setEditStatus] = useState("planned");
  const [editOrder, setEditOrder] = useState(0);
  const [addMode, setAddMode] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newHasDate, setNewHasDate] = useState(false);
  const [newStatus, setNewStatus] = useState("planned");
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleStartDate, setRuleStartDate] = useState("");
  const [ruleEndDate, setRuleEndDate] = useState("");
  const [ruleNotifyStart, setRuleNotifyStart] = useState(3);
  const [ruleNotifyEnd, setRuleNotifyEnd] = useState(7);
  const [ruleOverdue, setRuleOverdue] = useState(true);
  const [ruleNotes, setRuleNotes] = useState("");
  const deleteConfirm = useDeleteConfirm();

  useEffect(() => { fetchFeatures(); fetchRules(); }, []);

  const fetchFeatures = async () => {
    const { data } = await supabase.from("coming_soon_features").select("*").order("sort_order", { ascending: true });
    if (data) setFeatures(data as any);
    setLoading(false);
  };

  const fetchRules = async () => {
    const { data } = await supabase.from("admin_feature_rules").select("*");
    if (data) {
      const map: Record<string, FeatureRule> = {};
      (data as any[]).forEach(r => { map[r.feature_id] = r as FeatureRule; });
      setFeatureRules(map);
    }
  };

  const [editHasDate, setEditHasDate] = useState(false);

  const startEdit = (f: Feature) => {
    if (f.locked) return;
    setEditingId(f.id); setEditTitle(f.title); setEditDesc(f.description);
    setEditDate(f.release_date || ""); setEditHasDate(!!f.release_date); setEditStatus(f.status); setEditOrder(f.sort_order);
  };

  const saveEdit = async () => {
    if (!editingId || !editTitle.trim()) return;
    await supabase.from("coming_soon_features").update({
      title: editTitle.trim(), description: editDesc.trim(), release_date: editHasDate && editDate ? editDate : null,
      status: editStatus, sort_order: editOrder, updated_at: new Date().toISOString(),
    } as any).eq("id", editingId);
    setFeatures(prev => prev.map(f => f.id === editingId ? { ...f, title: editTitle.trim(), description: editDesc.trim(), release_date: editHasDate && editDate ? editDate : null, status: editStatus, sort_order: editOrder } : f).sort((a, b) => a.sort_order - b.sort_order));
    setEditingId(null);
    toast.success("Feature updated ✅");
  };

  const toggleLock = async (f: Feature) => {
    const newLocked = !f.locked;
    await supabase.from("coming_soon_features").update({ locked: newLocked } as any).eq("id", f.id);
    setFeatures(prev => prev.map(feat => feat.id === f.id ? { ...feat, locked: newLocked } : feat));
  };

  const toggleActive = async (f: Feature) => {
    if (f.locked) return;
    const newActive = !f.is_active;
    await supabase.from("coming_soon_features").update({ is_active: newActive } as any).eq("id", f.id);
    setFeatures(prev => prev.map(feat => feat.id === f.id ? { ...feat, is_active: newActive } : feat));
  };

  const deleteFeature = async (id: string) => {
    await supabase.from("coming_soon_features").delete().eq("id", id);
    setFeatures(prev => prev.filter(f => f.id !== id));
    toast.success("Feature removed");
  };

  const addFeature = async () => {
    if (!newTitle.trim()) return;
    const nextOrder = features.length > 0 ? Math.max(...features.map(f => f.sort_order)) + 1 : 1;
    const { data } = await supabase.from("coming_soon_features").insert({
      title: newTitle.trim(), description: newDesc.trim(), release_date: newHasDate && newDate ? newDate : null,
      status: newStatus, sort_order: nextOrder,
    } as any).select("*").single();
    if (data) {
      setFeatures(prev => [...prev, data as any].sort((a, b) => a.sort_order - b.sort_order));
      setNewTitle(""); setNewDesc(""); setNewDate(""); setNewHasDate(false); setNewStatus("planned"); setAddMode(false);
      toast.success("Feature added ✅");
    }
  };

  const startEditRule = (featureId: string) => {
    const existing = featureRules[featureId];
    setEditingRuleId(featureId);
    setRuleStartDate(existing?.start_work_date || "");
    setRuleEndDate(existing?.target_complete_date || "");
    setRuleNotifyStart(existing?.notify_days_before_start ?? 3);
    setRuleNotifyEnd(existing?.notify_days_before_deadline ?? 7);
    setRuleOverdue(existing?.notify_on_overdue ?? true);
    setRuleNotes(existing?.notes || "");
  };

  const saveRule = async () => {
    if (!editingRuleId || !user) return;
    const existing = featureRules[editingRuleId];
    const payload = {
      start_work_date: ruleStartDate || null,
      target_complete_date: ruleEndDate || null,
      notify_days_before_start: ruleNotifyStart,
      notify_days_before_deadline: ruleNotifyEnd,
      notify_on_overdue: ruleOverdue,
      notes: ruleNotes,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      await supabase.from("admin_feature_rules").update(payload as any).eq("id", existing.id);
    } else {
      await supabase.from("admin_feature_rules").insert({
        ...payload, feature_id: editingRuleId, created_by: user.id,
      } as any);
    }
    toast.success("Work schedule saved ✅");
    setEditingRuleId(null);
    fetchRules();
  };

  const getFeatureTimeline = (f: Feature) => {
    const rule = featureRules[f.id];
    if (!rule) return null;
    const alerts: string[] = [];
    if (rule.start_work_date) {
      const daysUntil = differenceInDays(new Date(rule.start_work_date), new Date());
      if (daysUntil < 0 && f.status === "planned") alerts.push(`🔨 Start was ${Math.abs(daysUntil)}d ago`);
      else if (daysUntil <= rule.notify_days_before_start && daysUntil >= 0) alerts.push(`🔨 Start in ${daysUntil}d`);
    }
    if (rule.target_complete_date) {
      const daysUntil = differenceInDays(new Date(rule.target_complete_date), new Date());
      if (daysUntil < 0 && f.status !== "released") alerts.push(`🏁 Deadline was ${Math.abs(daysUntil)}d ago`);
      else if (daysUntil <= rule.notify_days_before_deadline && daysUntil >= 0) alerts.push(`🏁 Due in ${daysUntil}d`);
    }
    return { rule, alerts };
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors">
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <Rocket className="w-5 h-5 text-primary" /> Coming Soon Features
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{features.filter(f => f.is_active).length} active</span>
        </h2>
        <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="p-4 space-y-2">
          {loading ? <p className="text-center text-muted-foreground py-6">Loading...</p> : features.length === 0 ? <p className="text-center text-muted-foreground py-6">No features</p> : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {features.map(f => {
                const timeline = getFeatureTimeline(f);
                const rule = featureRules[f.id];
                return (
                  <div key={f.id} className={cn("rounded-lg border p-3 transition-all", !f.is_active ? "opacity-50 border-border bg-muted/30" : "border-border bg-muted/50", f.locked && "border-primary/20")}>
                    {editingId === f.id ? (
                      <div className="space-y-2">
                        <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} placeholder="Feature title" className="text-sm h-8" />
                        <Textarea value={editDesc} onChange={e => setEditDesc(e.target.value)} placeholder="Description" className="text-sm min-h-[50px]" />
                        <div className="flex gap-2">
                          <Select value={editStatus} onValueChange={setEditStatus}>
                            <SelectTrigger className="h-8 text-xs w-36"><SelectValue /></SelectTrigger>
                            <SelectContent>{STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                          </Select>
                          <Input type="number" min={0} value={editOrder} onChange={e => setEditOrder(parseInt(e.target.value) || 0)} className="w-20 h-8 text-xs" placeholder="Order" />
                        </div>
                        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                          <input type="checkbox" checked={editHasDate} onChange={e => { setEditHasDate(e.target.checked); if (!e.target.checked) setEditDate(""); }} className="accent-primary" />
                          Estimated release date
                        </label>
                        {editHasDate && (
                          <Input type="date" value={editDate} onChange={e => setEditDate(e.target.value)} className="h-8 text-xs w-40" />
                        )}
                        <div className="flex gap-2">
                          <Button size="sm" onClick={saveEdit} className="gap-1.5 h-7 text-xs"><Save className="w-3.5 h-3.5" /> Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-7 text-xs">Cancel</Button>
                        </div>
                      </div>
                    ) : editingRuleId === f.id ? (
                      /* Work Schedule Editor */
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-foreground flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-primary" /> Work Schedule: {f.title}</p>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[10px] text-muted-foreground">Start Work Date</label>
                            <Input type="date" value={ruleStartDate} onChange={e => setRuleStartDate(e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground">Target Completion</label>
                            <Input type="date" value={ruleEndDate} onChange={e => setRuleEndDate(e.target.value)} className="h-8 text-xs" />
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground">Notify days before start</label>
                            <Input type="number" min={0} value={ruleNotifyStart} onChange={e => setRuleNotifyStart(parseInt(e.target.value) || 0)} className="h-8 text-xs" />
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground">Notify days before deadline</label>
                            <Input type="number" min={0} value={ruleNotifyEnd} onChange={e => setRuleNotifyEnd(parseInt(e.target.value) || 0)} className="h-8 text-xs" />
                          </div>
                        </div>
                        <Textarea value={ruleNotes} onChange={e => setRuleNotes(e.target.value)} placeholder="Work notes..." className="text-xs min-h-[40px]" />
                        <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                          <input type="checkbox" checked={ruleOverdue} onChange={e => setRuleOverdue(e.target.checked)} className="accent-primary" />
                          Notify on overdue
                        </label>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={saveRule} className="gap-1.5 h-7 text-xs"><Save className="w-3.5 h-3.5" /> Save Schedule</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingRuleId(null)} className="h-7 text-xs">Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0 mt-0.5">{f.sort_order}</div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-foreground">{f.title}</p>
                            <Badge variant="outline" className={cn("text-[9px] px-1.5 py-0", STATUS_COLORS[f.status] || "")}>{STATUSES.find(s => s.value === f.status)?.label || f.status}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{f.description}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {f.release_date && <span className="text-[9px] text-muted-foreground/60 inline-block">📅 Est. release: {f.release_date}</span>}
                            {rule && rule.start_work_date && (
                              <span className="text-[9px] text-blue-400">🔨 Start: {format(new Date(rule.start_work_date), "MMM d")}</span>
                            )}
                            {rule && rule.target_complete_date && (
                              <span className={cn("text-[9px]", isPast(new Date(rule.target_complete_date)) && f.status !== "released" ? "text-red-400 font-bold" : "text-muted-foreground/60")}>
                                🏁 Due: {format(new Date(rule.target_complete_date), "MMM d")}
                              </span>
                            )}
                            {timeline && timeline.alerts.length > 0 && timeline.alerts.map((a, i) => (
                              <span key={i} className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 font-bold animate-pulse">{a}</span>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {!f.locked && (
                            <button onClick={() => startEditRule(f.id)} title="Work Schedule"
                              className="p-1.5 text-muted-foreground hover:text-blue-400 rounded transition-colors">
                              <Calendar className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button onClick={() => toggleActive(f)} className={cn("p-1.5 rounded transition-colors", f.is_active ? "text-accent hover:bg-accent/10" : "text-muted-foreground hover:bg-muted")}>
                            {f.is_active ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                          </button>
                          {!f.locked && <button onClick={() => startEdit(f)} className="p-1.5 text-muted-foreground hover:text-foreground rounded transition-colors"><Pencil className="w-3.5 h-3.5" /></button>}
                          <button onClick={() => toggleLock(f)} className={cn("p-1.5 rounded transition-colors", f.locked ? "text-primary hover:bg-primary/10" : "text-muted-foreground hover:text-foreground")}>
                            {f.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          {!f.locked && <button onClick={() => deleteConfirm.requestDelete(f.id)} className="p-1.5 text-muted-foreground hover:text-destructive rounded transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {addMode ? (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
              <p className="text-xs font-semibold text-primary">Add New Feature</p>
              <Input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder="Feature title" className="text-sm h-8" />
              <Textarea value={newDesc} onChange={e => setNewDesc(e.target.value)} placeholder="Description" className="text-sm min-h-[50px]" />
              <div className="flex gap-2">
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger className="h-8 text-xs w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>{STATUSES.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-xs text-foreground cursor-pointer">
                <input type="checkbox" checked={newHasDate} onChange={e => { setNewHasDate(e.target.checked); if (!e.target.checked) setNewDate(""); }} className="accent-primary" />
                Estimated release date
              </label>
              {newHasDate && (
                <Input type="date" value={newDate} onChange={e => setNewDate(e.target.value)} className="h-8 text-xs w-40" placeholder="Release date" />
              )}
              <div className="flex gap-2">
                <Button size="sm" onClick={addFeature} disabled={!newTitle.trim()} className="gap-1.5 h-7 text-xs"><Plus className="w-3.5 h-3.5" /> Add</Button>
                <Button size="sm" variant="ghost" onClick={() => setAddMode(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setAddMode(true)} className="gap-1.5 w-full text-xs">
              <Plus className="w-3.5 h-3.5" /> Add Feature
            </Button>
          )}
        </div>
      )}
      <DeleteConfirmDialog open={deleteConfirm.isOpen} onOpenChange={() => deleteConfirm.cancelDelete()} onConfirm={() => deleteConfirm.confirmDelete(deleteFeature)} title="Delete Feature" description="Are you sure you want to remove this feature?" />
    </div>
  );
};

export default ComingSoonAdminSection;
