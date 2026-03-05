import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Pill, Check, X } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import AffirmationCard from "@/components/budget/AffirmationCard";

interface Supplement {
  id: string;
  name: string;
  brand: string;
  dose: string;
  quantity: string;
  frequency: string;
  timeOfDay: string;
  notes: string;
  isActive: boolean;
}

const FREQUENCY_OPTIONS = [
  { value: "daily", label: "Daily" },
  { value: "twice_daily", label: "Twice Daily" },
  { value: "three_times_daily", label: "3 Times Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "as_needed", label: "As Needed" },
  { value: "every_other_day", label: "Every Other Day" },
];

const TIME_OPTIONS = [
  { value: "morning", label: "🌅 Morning" },
  { value: "afternoon", label: "☀️ Afternoon" },
  { value: "evening", label: "🌆 Evening" },
  { value: "before_bed", label: "🌙 Before Bed" },
  { value: "with_meals", label: "🍽️ With Meals" },
  { value: "empty_stomach", label: "💧 Empty Stomach" },
  { value: "anytime", label: "⏰ Anytime" },
];

const MySupplements = () => {
  const { user } = useAuth();
  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { deleteId, requestDelete, cancelDelete, confirmDelete, isOpen } = useDeleteConfirm();

  // Form state
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [dose, setDose] = useState("");
  const [quantity, setQuantity] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [timeOfDay, setTimeOfDay] = useState("morning");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("health_supplements" as any)
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });
      if (data) {
        setSupplements((data as any[]).map((d: any) => ({
          id: d.id,
          name: d.name,
          brand: d.brand,
          dose: d.dose,
          quantity: d.quantity,
          frequency: d.frequency,
          timeOfDay: d.time_of_day,
          notes: d.notes,
          isActive: d.is_active,
        })));
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const resetForm = () => {
    setName(""); setBrand(""); setDose(""); setQuantity("");
    setFrequency("daily"); setTimeOfDay("morning"); setNotes("");
    setEditingId(null); setShowForm(false);
  };

  const handleSave = async () => {
    if (!user || !name.trim()) {
      toast.error("Supplement name is required");
      return;
    }

    const payload = {
      user_id: user.id,
      name: name.trim(),
      brand: brand.trim(),
      dose: dose.trim(),
      quantity: quantity.trim(),
      frequency,
      time_of_day: timeOfDay,
      notes: notes.trim(),
      updated_at: new Date().toISOString(),
    };

    if (editingId) {
      const { error } = await supabase
        .from("health_supplements" as any)
        .update(payload)
        .eq("id", editingId);
      if (error) { toast.error("Failed to update"); return; }
      setSupplements(prev => prev.map(s => s.id === editingId ? {
        ...s, name: payload.name, brand: payload.brand, dose: payload.dose,
        quantity: payload.quantity, frequency, timeOfDay, notes: payload.notes,
      } : s));
      toast.success("Supplement updated! 💊✅");
    } else {
      const { data, error } = await supabase
        .from("health_supplements" as any)
        .insert(payload)
        .select("id")
        .single();
      if (error) { toast.error("Failed to add"); return; }
      setSupplements(prev => [...prev, {
        id: (data as any).id, name: payload.name, brand: payload.brand,
        dose: payload.dose, quantity: payload.quantity, frequency,
        timeOfDay, notes: payload.notes, isActive: true,
      }]);
      toast.success("Supplement added! 💊🎉");
    }
    resetForm();
  };

  const handleEdit = (s: Supplement) => {
    setName(s.name); setBrand(s.brand); setDose(s.dose); setQuantity(s.quantity);
    setFrequency(s.frequency); setTimeOfDay(s.timeOfDay); setNotes(s.notes);
    setEditingId(s.id); setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    await supabase.from("health_supplements" as any).delete().eq("id", id);
    setSupplements(prev => prev.filter(s => s.id !== id));
    toast.success("Supplement removed");
  };

  const toggleActive = async (id: string) => {
    const s = supplements.find(x => x.id === id);
    if (!s) return;
    const newActive = !s.isActive;
    await supabase.from("health_supplements" as any).update({ is_active: newActive }).eq("id", id);
    setSupplements(prev => prev.map(x => x.id === id ? { ...x, isActive: newActive } : x));
    toast.success(newActive ? "Supplement reactivated 💊" : "Supplement paused ⏸️");
  };

  const freqLabel = (v: string) => FREQUENCY_OPTIONS.find(f => f.value === v)?.label || v;
  const timeLabel = (v: string) => TIME_OPTIONS.find(t => t.value === v)?.label || v;

  const activeSupps = supplements.filter(s => s.isActive);
  const pausedSupps = supplements.filter(s => !s.isActive);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AffirmationCard page="goals" />

      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">💊 My Supplements</h1>
        <p className="text-muted-foreground text-lg">Track your daily supplements and vitamins ✨</p>
      </div>

      {!showForm && (
        <Button onClick={() => setShowForm(true)} className="w-full" variant="outline">
          <Plus className="w-4 h-4 mr-2" /> Add Supplement
        </Button>
      )}

      {showForm && (
        <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-teal-500/10">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Pill className="w-5 h-5" />
              {editingId ? "Edit Supplement" : "Add New Supplement"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">💊 Supplement Name *</label>
                <Input placeholder="e.g. Vitamin D3" value={name} onChange={e => setName(e.target.value)} className="bg-muted border-border" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🏷️ Brand</label>
                <Input placeholder="e.g. Nature Made" value={brand} onChange={e => setBrand(e.target.value)} className="bg-muted border-border" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">💉 Dose</label>
                <Input placeholder="e.g. 5000 IU" value={dose} onChange={e => setDose(e.target.value)} className="bg-muted border-border" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🔢 How Many</label>
                <Input placeholder="e.g. 1 capsule, 2 tablets" value={quantity} onChange={e => setQuantity(e.target.value)} className="bg-muted border-border" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🔁 Frequency</label>
                <Select value={frequency} onValueChange={setFrequency}>
                  <SelectTrigger className="bg-muted border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FREQUENCY_OPTIONS.map(f => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">⏰ When</label>
                <Select value={timeOfDay} onValueChange={setTimeOfDay}>
                  <SelectTrigger className="bg-muted border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {TIME_OPTIONS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">📝 Notes</label>
              <Textarea
                placeholder="Any additional notes... e.g. take with fatty food for better absorption"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="bg-muted border-border min-h-[80px]"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSave} disabled={!name.trim()}>
                {editingId ? "Update" : "Add"} Supplement 💊
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading && <p className="text-center text-muted-foreground">Loading supplements...</p>}

      {activeSupps.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            ✅ Active Supplements ({activeSupps.length})
          </h2>
          {activeSupps.map(s => (
            <Card key={s.id} className="border-border hover:border-primary/30 transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-foreground">{s.name}</span>
                      {s.brand && <Badge variant="secondary" className="text-[10px]">{s.brand}</Badge>}
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {s.dose && <span>💉 {s.dose}</span>}
                      {s.quantity && <span>🔢 {s.quantity}</span>}
                      <span>🔁 {freqLabel(s.frequency)}</span>
                      <span>{timeLabel(s.timeOfDay)}</span>
                    </div>
                    {s.notes && (
                      <p className="text-xs text-muted-foreground mt-1 bg-muted/50 rounded px-2 py-1">
                        📝 {s.notes}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => toggleActive(s.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-accent-foreground transition-colors" title="Pause">
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleEdit(s)} className="p-1.5 rounded-md text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => requestDelete(s.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {pausedSupps.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-muted-foreground flex items-center gap-2">
            ⏸️ Paused ({pausedSupps.length})
          </h2>
          {pausedSupps.map(s => (
            <Card key={s.id} className="border-border opacity-60 hover:opacity-100 transition-opacity">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <span className="font-medium text-muted-foreground">{s.name}</span>
                    {s.brand && <span className="text-xs text-muted-foreground ml-2">({s.brand})</span>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => toggleActive(s.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-primary transition-colors" title="Reactivate">
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => requestDelete(s.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!loading && supplements.length === 0 && !showForm && (
        <Card className="border-dashed border-2 border-muted">
          <CardContent className="p-8 text-center space-y-3">
            <div className="text-4xl">💊</div>
            <h3 className="text-lg font-semibold text-foreground">No supplements yet</h3>
            <p className="text-sm text-muted-foreground">Start tracking your vitamins and supplements to stay on top of your health routine.</p>
            <Button onClick={() => setShowForm(true)} variant="outline">
              <Plus className="w-4 h-4 mr-2" /> Add Your First Supplement
            </Button>
          </CardContent>
        </Card>
      )}

      <DeleteConfirmDialog
        open={isOpen}
        onOpenChange={(open) => { if (!open) cancelDelete(); }}
        onConfirm={() => confirmDelete(handleDelete)}
        title="Delete Supplement"
        description="Are you sure you want to delete this supplement? This action cannot be undone."
      />

      <div className="text-center py-6 space-y-2">
        <p className="text-2xl">💊 Consistency is key to feeling your best 💪</p>
        <p className="text-sm text-muted-foreground">Small daily habits build a healthier you</p>
      </div>
    </div>
  );
};

export default MySupplements;
