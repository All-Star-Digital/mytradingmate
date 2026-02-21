import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ChevronDown, Lock, Unlock, PlusCircle, Trash2, Lightbulb, CheckSquare } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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
}

const MyStrategies = () => {
  const { user } = useAuth();
  const [strategy, setStrategy] = useState<Strategy | null>(null);
  const [checklistItems, setChecklistItems] = useState<ChecklistItem[]>([]);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [isStep1Locked, setIsStep1Locked] = useState(false);
  const [isStep2Locked, setIsStep2Locked] = useState(false);
  const [newItemLabel, setNewItemLabel] = useState("");
  const [step1Open, setStep1Open] = useState(true);
  const [step2Open, setStep2Open] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data: strats } = await supabase
        .from("strategies")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1);

      if (strats && strats.length > 0) {
        const s = strats[0];
        setStrategy(s as Strategy);
        setName(s.name);
        setNotes(s.notes);
        setIsStep1Locked(s.is_locked);

        // Load checklist
        const { data: items } = await supabase
          .from("strategy_checklist_items")
          .select("*")
          .eq("strategy_id", s.id)
          .order("step_number");
        if (items) {
          setChecklistItems(items as ChecklistItem[]);
          if (items.length > 0) setIsStep2Locked(true);
        }
        if (s.is_locked) {
          setStep1Open(false);
          setStep2Open(true);
        }
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const handleSetAndLockStep1 = async () => {
    if (!user || !name.trim()) {
      toast.error("Please enter a strategy name");
      return;
    }

    if (strategy) {
      await supabase
        .from("strategies")
        .update({ name: name.trim(), notes, is_locked: true, updated_at: new Date().toISOString() })
        .eq("id", strategy.id);
      setStrategy({ ...strategy, name: name.trim(), notes, is_locked: true });
    } else {
      const { data } = await supabase
        .from("strategies")
        .insert({ user_id: user.id, name: name.trim(), notes, is_locked: true })
        .select()
        .single();
      if (data) setStrategy(data as Strategy);
    }

    setIsStep1Locked(true);
    setStep1Open(false);
    setStep2Open(true);
    toast.success("Strategy locked! Now create your checklist.");
  };

  const handleUnlockStep1 = async () => {
    if (!strategy) return;
    await supabase
      .from("strategies")
      .update({ is_locked: false, updated_at: new Date().toISOString() })
      .eq("id", strategy.id);
    setIsStep1Locked(false);
    setStep1Open(true);
    toast.info("Strategy unlocked for editing");
  };

  const handleAddChecklistItem = async () => {
    if (!user || !strategy || !newItemLabel.trim()) {
      toast.error("Please enter a checklist step");
      return;
    }
    if (isStep2Locked) return;

    const nextStep = checklistItems.length + 1;
    const { data } = await supabase
      .from("strategy_checklist_items")
      .insert({
        strategy_id: strategy.id,
        user_id: user.id,
        step_number: nextStep,
        label: newItemLabel.trim(),
      })
      .select()
      .single();

    if (data) {
      setChecklistItems([...checklistItems, data as ChecklistItem]);
      setNewItemLabel("");
      toast.success(`Step ${nextStep} added`);
    }
  };

  const handleRemoveChecklistItem = async (id: string) => {
    if (isStep2Locked) return;
    await supabase.from("strategy_checklist_items").delete().eq("id", id);
    const updated = checklistItems.filter((i) => i.id !== id).map((item, idx) => ({ ...item, step_number: idx + 1 }));
    setChecklistItems(updated);
    // Update step numbers in DB
    for (const item of updated) {
      await supabase.from("strategy_checklist_items").update({ step_number: item.step_number }).eq("id", item.id);
    }
    toast.success("Step removed");
  };

  const handleSetAndLockStep2 = async () => {
    if (checklistItems.length === 0) {
      toast.error("Add at least one checklist step");
      return;
    }
    setIsStep2Locked(true);
    setStep2Open(false);
    toast.success("Checklist locked!");
  };

  const handleUnlockStep2 = () => {
    setIsStep2Locked(false);
    setStep2Open(true);
    toast.info("Checklist unlocked for editing");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Loading strategies...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-bold text-foreground flex items-center justify-center gap-2">
          <Lightbulb className="w-6 h-6 text-primary" />
          My Strategies
        </h2>
        <p className="text-sm text-muted-foreground">Define your trading strategy and build your checklist</p>
      </div>

      {/* Step 1: Create Strategy */}
      <Collapsible open={step1Open} onOpenChange={setStep1Open}>
        <Card className="border-primary/20">
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-accent/50 transition-colors rounded-t-lg">
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">1</span>
                  Create Strategy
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

      {/* Step 2: Create Checklist */}
      <Collapsible open={step2Open} onOpenChange={setStep2Open}>
        <Card className={cn("border-primary/20", !isStep1Locked && "opacity-50 pointer-events-none")}>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-accent/50 transition-colors rounded-t-lg">
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">2</span>
                  Create Checklist{strategy ? ` — ${strategy.name}` : ""}
                  {isStep2Locked && <Lock className="w-4 h-4 text-primary" />}
                </span>
                <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", step2Open && "rotate-180")} />
              </CardTitle>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-4">
              {/* Existing items */}
              {checklistItems.length > 0 && (
                <div className="space-y-2">
                  {checklistItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-muted/50 border border-border"
                    >
                      <CheckSquare className="w-4 h-4 text-primary shrink-0" />
                      <span className="text-sm font-medium text-foreground flex-1">
                        Step {item.step_number}: {item.label}
                      </span>
                      {!isStep2Locked && (
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleRemoveChecklistItem(item.id)}>
                          <Trash2 className="w-3.5 h-3.5 text-destructive" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Add new item */}
              {!isStep2Locked && (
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
              )}

              <div className="flex justify-end gap-2">
                {isStep2Locked ? (
                  <Button variant="outline" size="sm" onClick={handleUnlockStep2}>
                    <Unlock className="w-4 h-4 mr-1" /> Unlock & Edit
                  </Button>
                ) : (
                  <Button onClick={handleSetAndLockStep2} className="gap-1">
                    <Lock className="w-4 h-4" /> Set & Lock
                  </Button>
                )}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    </div>
  );
};

export default MyStrategies;
