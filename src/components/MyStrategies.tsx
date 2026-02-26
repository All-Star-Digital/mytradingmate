import { useState, useEffect } from "react";
import { useAutoLockSingle } from "@/hooks/useAutoLock";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Lock, Unlock, PlusCircle, Trash2, Lightbulb, CheckSquare, ArrowLeft, Pencil, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";

interface Strategy {
  id: string;
  name: string;
  notes: string;
  is_locked: boolean;
}

interface ChecklistItem {
  id: string;
  strategy_id: string;
  step_number: number;
  label: string;
  notes: string;
}

interface MyStrategiesProps {
  viewStrategyId?: string | null;
  onStrategySaved?: () => void;
}

const MyStrategies = ({ viewStrategyId, onStrategySaved }: MyStrategiesProps) => {
  const { user } = useAuth();
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [activeStrategy, setActiveStrategy] = useState<Strategy | null>(null);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [isStep1Locked, setIsStep1Locked] = useState(false);
  const step1AutoLock = useAutoLockSingle(isStep1Locked, setIsStep1Locked, () => {
    if (activeStrategy) {
      supabase.from("strategies").update({ is_locked: true, updated_at: new Date().toISOString() }).eq("id", activeStrategy.id);
      setActiveStrategy({ ...activeStrategy, is_locked: true });
    }
  });
  const [isStep2Locked, setIsStep2Locked] = useState(false);
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemNotes, setNewItemNotes] = useState("");
  const [step1Open, setStep1Open] = useState(true);
  const [step2Open, setStep2Open] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"list" | "create" | "view">("list");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [expandedChecklistItems, setExpandedChecklistItems] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!user) return;
    loadStrategies();
  }, [user]);

  // If viewStrategyId changes, load that strategy
  useEffect(() => {
    if (viewStrategyId) {
      const s = strategies.find((s) => s.id === viewStrategyId);
      if (s) {
        openStrategyView(s);
      }
    }
  }, [viewStrategyId, strategies]);

  const loadStrategies = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("strategies")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (data) setStrategies(data as Strategy[]);
    setLoading(false);
  };

  const openStrategyView = async (s: Strategy) => {
    setActiveStrategy(s);
    setName(s.name);
    setNotes(s.notes);
    setIsStep1Locked(s.is_locked);
    setMode("view");
    setStep1Open(true);
    setStep2Open(true);

    const { data: items } = await supabase
      .from("strategy_checklist_items")
      .select("*")
      .eq("strategy_id", s.id)
      .order("step_number");
    if (items) {
      setChecklistItems(items as ChecklistItem[]);
      setIsStep2Locked(items.length > 0);
    } else {
      setChecklistItems([]);
      setIsStep2Locked(false);
    }
  };

  const startNewStrategy = () => {
    setActiveStrategy(null);
    setName("");
    setNotes("");
    setChecklistItems([]);
    setNewItemLabel("");
    setNewItemNotes("");
    setIsStep1Locked(false);
    setIsStep2Locked(false);
    setStep1Open(true);
    setStep2Open(false);
    setMode("create");
  };

  const goBackToList = () => {
    setMode("list");
    setActiveStrategy(null);
    loadStrategies();
  };

  const handleSetAndLockStep1 = async () => {
    if (!user || !name.trim()) {
      toast.error("Please enter a strategy name");
      return;
    }

    if (activeStrategy) {
      await supabase
        .from("strategies")
        .update({ name: name.trim(), notes, is_locked: true, updated_at: new Date().toISOString() })
        .eq("id", activeStrategy.id);
      setActiveStrategy({ ...activeStrategy, name: name.trim(), notes, is_locked: true });
    } else {
      const { data } = await supabase
        .from("strategies")
        .insert({ user_id: user.id, name: name.trim(), notes, is_locked: true })
        .select()
        .single();
      if (data) setActiveStrategy(data as Strategy);
    }

    setIsStep1Locked(true);
    setStep1Open(false);
    setStep2Open(true);
    toast.success("Strategy locked! Now create your checklist.");
  };

  const handleUnlockStep1 = async () => {
    if (!activeStrategy) return;
    await supabase
      .from("strategies")
      .update({ is_locked: false, updated_at: new Date().toISOString() })
      .eq("id", activeStrategy.id);
    setActiveStrategy({ ...activeStrategy, is_locked: false });
    step1AutoLock.unlock();
    setStep1Open(true);
    toast.info("Strategy unlocked for editing (auto-locks in 30s)");
  };

  const handleAddChecklistItem = async () => {
    if (!user || !activeStrategy || !newItemLabel.trim()) {
      toast.error("Please enter a checklist step");
      return;
    }
    if (isStep2Locked) return;

    const nextStep = checklistItems.length + 1;
    const { data } = await supabase
      .from("strategy_checklist_items")
      .insert({
        strategy_id: activeStrategy.id,
        user_id: user.id,
        step_number: nextStep,
        label: newItemLabel.trim(),
        notes: newItemNotes.trim(),
      })
      .select()
      .single();

    if (data) {
      setChecklistItems([...checklistItems, data as ChecklistItem]);
      setNewItemLabel("");
      setNewItemNotes("");
      toast.success(`Step ${nextStep} added`);
    }
  };

  const handleRemoveChecklistItem = async (id: string) => {
    if (isStep2Locked) return;
    await supabase.from("strategy_checklist_items").delete().eq("id", id);
    const updated = checklistItems.filter((i) => i.id !== id).map((item, idx) => ({ ...item, step_number: idx + 1 }));
    setChecklistItems(updated);
    for (const item of updated) {
      await supabase.from("strategy_checklist_items").update({ step_number: item.step_number }).eq("id", item.id);
    }
    toast.success("Step removed");
  };

  const startEditItem = (item: ChecklistItem) => {
    setEditingItemId(item.id);
    setEditLabel(item.label);
    setEditNotes(item.notes || "");
  };

  const saveEditItem = async () => {
    if (!editingItemId || !editLabel.trim()) return;
    await supabase
      .from("strategy_checklist_items")
      .update({ label: editLabel.trim(), notes: editNotes.trim() })
      .eq("id", editingItemId);
    setChecklistItems(checklistItems.map((i) =>
      i.id === editingItemId ? { ...i, label: editLabel.trim(), notes: editNotes.trim() } : i
    ));
    setEditingItemId(null);
    toast.success("Step updated");
  };

  const handleSetAndLockStep2 = async () => {
    if (checklistItems.length === 0) {
      toast.error("Add at least one checklist step");
      return;
    }
    setIsStep2Locked(true);
    setStep2Open(false);
    toast.success("Checklist locked! Strategy saved.");
    onStrategySaved?.();
    loadStrategies();
  };

  const handleUnlockStep2 = () => {
    setIsStep2Locked(false);
    setStep2Open(true);
    toast.info("Checklist unlocked for editing");
  };

  const strategyDeleteConfirm = useDeleteConfirm();

  const handleDeleteStrategy = async (id: string) => {
    await supabase.from("strategy_checklist_items").delete().eq("strategy_id", id);
    await supabase.from("strategies").delete().eq("id", id);
    toast.success("Strategy deleted");
    loadStrategies();
    onStrategySaved?.();
    if (activeStrategy?.id === id) goBackToList();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading strategies...</p>
      </div>
    );
  }

  // List view
  if (mode === "list") {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <div className="text-center space-y-1">
          <h2 className="text-2xl font-bold text-foreground flex items-center justify-center gap-2">
            <Lightbulb className="w-6 h-6 text-primary" />
            Create Strategies
          </h2>
          <p className="text-sm text-muted-foreground">Create and manage your trading strategies</p>
        </div>

        <div className="flex justify-center">
          <Button onClick={startNewStrategy} className="gap-2">
            <PlusCircle className="w-4 h-4" /> New Strategy
          </Button>
        </div>

        {strategies.length === 0 ? (
          <p className="text-center text-muted-foreground text-sm">No strategies created yet. Click "New Strategy" to get started.</p>
        ) : (
          <div className="space-y-3">
            {strategies.map((s) => (
              <Card key={s.id} className="border-primary/20 cursor-pointer hover:border-primary/40 transition-colors" onClick={() => openStrategyView(s)}>
                <CardContent className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Lightbulb className="w-5 h-5 text-primary" />
                    <div>
                      <p className="font-semibold text-foreground">{s.name}</p>
                      {s.notes && <p className="text-xs text-muted-foreground line-clamp-1">{s.notes}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {s.is_locked && <Lock className="w-4 h-4 text-primary" />}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={(e) => {
                        e.stopPropagation();
                        strategyDeleteConfirm.requestDelete(s.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  // View mode — read-only details of a saved strategy
  if (mode === "view" && activeStrategy) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={goBackToList} className="gap-1">
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-primary" />
            {activeStrategy.name}
          </h2>
          {isStep1Locked && <Lock className="w-4 h-4 text-primary" />}
        </div>

        {/* Strategy Details */}
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-primary" />
              Strategy Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1">
              <Label className="text-muted-foreground text-xs">Strategy Name</Label>
              <p className="text-sm font-medium text-foreground">{activeStrategy.name}</p>
            </div>
            {activeStrategy.notes && (
              <div className="space-y-1">
                <Label className="text-muted-foreground text-xs">Notes</Label>
                <p className="text-sm text-foreground whitespace-pre-wrap">{activeStrategy.notes}</p>
              </div>
            )}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => { setMode("create"); setIsStep1Locked(false); setStep1Open(true); setStep2Open(false); }} className="gap-1">
                <Pencil className="w-3.5 h-3.5" /> Edit Strategy
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Checklist Details */}
        <Card className="border-primary/20">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-primary" />
              Checklist
              {isStep2Locked && <Lock className="w-4 h-4 text-primary" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {checklistItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">No checklist items yet.</p>
            ) : (
              <div className="space-y-2">
                {checklistItems.map((item) => {
                  const isItemExpanded = expandedChecklistItems.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg bg-muted/50 border border-border overflow-hidden"
                    >
                      <button
                        onClick={() => {
                          setExpandedChecklistItems(prev => {
                            const next = new Set(prev);
                            if (next.has(item.id)) next.delete(item.id);
                            else next.add(item.id);
                            return next;
                          });
                        }}
                        className="w-full flex items-center gap-3 p-2.5 text-left hover:bg-accent/30 transition-colors"
                      >
                        <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                        <span className="text-sm font-medium text-foreground flex-1">
                          Step {item.step_number}: {item.label}
                        </span>
                        {item.notes && (
                          <ChevronDown className={cn("w-3.5 h-3.5 text-muted-foreground transition-transform duration-200", isItemExpanded && "rotate-180")} />
                        )}
                      </button>
                      {isItemExpanded && item.notes && (
                        <div className="px-2.5 pb-2.5 pt-0">
                          <p className="text-xs text-muted-foreground ml-7">{item.notes}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => { setMode("create"); setIsStep1Locked(true); setStep1Open(false); setStep2Open(true); handleUnlockStep2(); }} className="gap-1">
                <Pencil className="w-3.5 h-3.5" /> Edit Checklist
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Delete */}
        <div className="flex justify-center">
          <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1" onClick={() => strategyDeleteConfirm.requestDelete(activeStrategy.id)}>
            <Trash2 className="w-3.5 h-3.5" /> Delete Strategy
          </Button>
        </div>
      </div>
    );
  }

  // Create mode
  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={goBackToList} className="gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Button>
        <h2 className="text-xl font-bold text-foreground">
          {activeStrategy ? `Editing: ${activeStrategy.name}` : "New Strategy"}
        </h2>
      </div>

      {/* Step 1: Create My Strategy */}
      <Collapsible open={step1Open} onOpenChange={setStep1Open}>
        <Card className="border-primary/20">
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-accent/50 transition-colors rounded-t-lg">
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">1</span>
                  Create My Strategy
                  {isStep1Locked && <Lock className="w-4 h-4 text-primary" />}
                </span>
                <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", step1Open && "rotate-180")} />
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="strategy-name">Strategy Name</Label>
                <Input
                  id="strategy-name"
                  placeholder="e.g. Breakout Scalping, Swing Momentum..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={isStep1Locked}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="strategy-notes">Notes</Label>
                <Textarea
                  id="strategy-notes"
                  placeholder="Describe your strategy rules, conditions, timeframes, indicators..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={isStep1Locked}
                  rows={5}
                />
              </div>
              <div className="flex justify-end gap-2">
                {isStep1Locked ? (
                  <Button variant="outline" size="sm" onClick={handleUnlockStep1}>
                    <Unlock className="w-4 h-4 mr-1" /> Unlock & Edit
                  </Button>
                ) : (
                  <Button onClick={handleSetAndLockStep1} className="gap-1">
                    <Lock className="w-4 h-4" /> Set & Lock
                  </Button>
                )}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Step 2: Create My Checklist */}
      <Collapsible open={step2Open} onOpenChange={setStep2Open}>
        <Card className={cn("border-primary/20", !isStep1Locked && "opacity-50 pointer-events-none")}>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-accent/50 transition-colors rounded-t-lg">
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">2</span>
                  Create My Checklist{activeStrategy ? ` — ${activeStrategy.name}` : ""}
                  {isStep2Locked && <Lock className="w-4 h-4 text-primary" />}
                </span>
                <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", step2Open && "rotate-180")} />
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {checklistItems.length > 0 && (
                <div className="space-y-2">
                  {checklistItems.map((item) => (
                    <div key={item.id} className="p-2.5 rounded-lg bg-muted/50 border border-border space-y-1">
                      {editingItemId === item.id ? (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <Input
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && saveEditItem()}
                              className="text-sm"
                            />
                            <Button size="icon" className="h-9 w-9 shrink-0" onClick={saveEditItem} title="Save">
                              <Check className="w-4 h-4" />
                            </Button>
                          </div>
                          <Textarea
                            placeholder="Notes for this step (optional)..."
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            rows={2}
                            className="text-sm"
                          />
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-3">
                            <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                            <span className="text-sm font-medium text-foreground flex-1">
                              Step {item.step_number}: {item.label}
                            </span>
                            {!isStep2Locked && (
                              <div className="flex gap-1">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => startEditItem(item)} title="Edit step">
                                  <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemoveChecklistItem(item.id)}>
                                  <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                </Button>
                              </div>
                            )}
                          </div>
                          {item.notes && (
                            <p className="text-xs text-muted-foreground ml-7">{item.notes}</p>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!isStep2Locked && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter checklist step..."
                      value={newItemLabel}
                      onChange={(e) => setNewItemLabel(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAddChecklistItem()}
                    />
                    <Button size="icon" onClick={handleAddChecklistItem} title="Add step">
                      <PlusCircle className="w-4 h-4" />
                    </Button>
                  </div>
                  <Textarea
                    placeholder="Notes for this step (optional)..."
                    value={newItemNotes}
                    onChange={(e) => setNewItemNotes(e.target.value)}
                    rows={2}
                  />
                </div>
              )}

              <div className="flex justify-end gap-2">
                {isStep2Locked ? (
                  <Button variant="outline" size="sm" onClick={handleUnlockStep2}>
                    <Unlock className="w-4 h-4 mr-1" /> Unlock & Edit
                  </Button>
                ) : (
                  <Button onClick={handleSetAndLockStep2} className="gap-1" disabled={checklistItems.length === 0}>
                    <Lock className="w-4 h-4" /> Set & Lock
                  </Button>
                )}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
      <DeleteConfirmDialog open={strategyDeleteConfirm.isOpen} onOpenChange={() => strategyDeleteConfirm.cancelDelete()} onConfirm={() => strategyDeleteConfirm.confirmDelete(handleDeleteStrategy)} title="Delete Strategy" description="Are you sure you want to delete this strategy? This action cannot be undone." />
    </div>
  );
};

export default MyStrategies;
