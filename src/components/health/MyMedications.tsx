import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, Pencil, Trash2, Check, X, CalendarIcon, Lock, Unlock, Bell, CheckCircle2 } from "lucide-react";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import AffirmationCard from "@/components/budget/AffirmationCard";
import { CURRENCIES, type Currency } from "@/types/budget";

interface Medication {
  id: string;
  name: string;
  brand: string;
  dose: string;
  doseUnit: string;
  quantity: string;
  frequency: string;
  timesOfDay: string[];
  notes: string;
  isActive: boolean;
  startedDate: string | null;
  locked: boolean;
  productSize: string;
  servesPerProduct: number | null;
  cost: number;
  costCurrency: Currency;
  servesPerDay: number | null;
  website: string;
  inStock: number;
  alarmEnabled: boolean;
  alarmTime: string;
  alarmDays: string[];
  doseTrackingEnabled: boolean;
}

interface DoseLog {
  id: string;
  medicationId: string;
  doseNumber: number;
  date: string;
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
  { value: "before_breakfast", label: "🥣 Before Breakfast" },
  { value: "after_breakfast", label: "🍳 After Breakfast" },
  { value: "before_lunch", label: "🥗 Before Lunch" },
  { value: "after_lunch", label: "🍱 After Lunch" },
  { value: "before_dinner", label: "🍽️ Before Dinner" },
  { value: "after_dinner", label: "🍲 After Dinner" },
  { value: "anytime", label: "⏰ Anytime" },
];

const DOSE_UNITS = [
  { value: "mg", label: "mg (milligrams)" },
  { value: "g", label: "g (grams)" },
  { value: "mcg", label: "mcg (micrograms)" },
  { value: "ml", label: "ml (millilitres)" },
  { value: "IU", label: "IU (International Units)" },
  { value: "drops", label: "Drops" },
  { value: "capsules", label: "Capsules" },
  { value: "tablets", label: "Tablets" },
  { value: "tsp", label: "tsp (teaspoon)" },
  { value: "tbsp", label: "tbsp (tablespoon)" },
  { value: "scoop", label: "Scoop" },
];

const DAY_OPTIONS = [
  { value: "mon", label: "Mon" },
  { value: "tue", label: "Tue" },
  { value: "wed", label: "Wed" },
  { value: "thu", label: "Thu" },
  { value: "fri", label: "Fri" },
  { value: "sat", label: "Sat" },
  { value: "sun", label: "Sun" },
];

const parseTimesOfDay = (raw: string): string[] => {
  if (!raw) return ["morning"];
  return raw.split(",").map(s => s.trim()).filter(Boolean);
};

const getDosesPerDay = (frequency: string): number => {
  switch (frequency) {
    case "twice_daily": return 2;
    case "three_times_daily": return 3;
    default: return 1;
  }
};

const MyMedications = () => {
  const { user } = useAuth();
  const [medications, setMedications] = useState<Medication[]>([]);
  const [doseLogs, setDoseLogs] = useState<DoseLog[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { deleteId, requestDelete, cancelDelete, confirmDelete, isOpen } = useDeleteConfirm();

  // Form state
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [dose, setDose] = useState("");
  const [doseUnit, setDoseUnit] = useState("mg");
  const [quantity, setQuantity] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [timesOfDay, setTimesOfDay] = useState<string[]>(["morning"]);
  const [notes, setNotes] = useState("");
  const [startedDate, setStartedDate] = useState<Date | undefined>(undefined);
  const [productSize, setProductSize] = useState("");
  const [servesPerProduct, setServesPerProduct] = useState("");
  const [cost, setCost] = useState("");
  const [costCurrency, setCostCurrency] = useState<Currency>("USD");
  const [servesPerDay, setServesPerDay] = useState("");
  const [website, setWebsite] = useState("");
  const [inStock, setInStock] = useState("");
  const [alarmEnabled, setAlarmEnabled] = useState(false);
  const [alarmTime, setAlarmTime] = useState("08:00");
  const [alarmDays, setAlarmDays] = useState<string[]>(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
  const [doseTrackingEnabled, setDoseTrackingEnabled] = useState(false);

  const today = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [{ data }, { data: logs }] = await Promise.all([
        supabase
          .from("health_medications" as any)
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("medication_dose_logs" as any)
          .select("*")
          .eq("user_id", user.id)
          .eq("date", today),
      ]);
      if (data) {
        setMedications((data as any[]).map((d: any) => ({
          id: d.id,
          name: d.name,
          brand: d.brand,
          dose: d.dose,
          doseUnit: d.dose_unit || "mg",
          quantity: d.quantity,
          frequency: d.frequency,
          timesOfDay: parseTimesOfDay(d.time_of_day),
          notes: d.notes,
          isActive: d.is_active,
          startedDate: d.started_date || null,
          locked: d.locked ?? true,
          productSize: d.product_size || "",
          servesPerProduct: d.serves_per_product ?? null,
          cost: d.cost ?? 0,
          costCurrency: d.cost_currency || "USD",
          servesPerDay: d.serves_per_day ?? null,
          website: d.website || "",
          inStock: d.in_stock ?? 0,
          alarmEnabled: d.alarm_enabled ?? false,
          alarmTime: d.alarm_time || "08:00",
          alarmDays: d.alarm_days || ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
          doseTrackingEnabled: d.dose_tracking_enabled ?? false,
        })));
      }
      if (logs) {
        setDoseLogs((logs as any[]).map((l: any) => ({
          id: l.id,
          medicationId: l.medication_id,
          doseNumber: l.dose_number,
          date: l.date,
        })));
      }
      setLoading(false);
    };
    load();
  }, [user]);

  const resetForm = () => {
    setName(""); setBrand(""); setDose(""); setDoseUnit("mg"); setQuantity("");
    setFrequency("daily"); setTimesOfDay(["morning"]); setNotes("");
    setStartedDate(undefined); setEditingId(null); setShowForm(false);
    setProductSize(""); setServesPerProduct(""); setCost(""); setCostCurrency("USD");
    setServesPerDay(""); setWebsite(""); setInStock("");
    setAlarmEnabled(false); setAlarmTime("08:00");
    setAlarmDays(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
    setDoseTrackingEnabled(false);
  };

  const toggleTimeOfDay = (value: string) => {
    setTimesOfDay(prev =>
      prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]
    );
  };

  const toggleAlarmDay = (value: string) => {
    setAlarmDays(prev =>
      prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]
    );
  };

  const handleSave = async () => {
    if (!user || !name.trim()) {
      toast.error("Medication name is required");
      return;
    }
    if (timesOfDay.length === 0) {
      toast.error("Please select at least one time of day");
      return;
    }

    const payload = {
      user_id: user.id,
      name: name.trim(),
      brand: brand.trim(),
      dose: dose.trim(),
      dose_unit: doseUnit,
      quantity: quantity.trim(),
      frequency,
      time_of_day: timesOfDay.join(","),
      notes: notes.trim(),
      started_date: startedDate ? format(startedDate, "yyyy-MM-dd") : null,
      updated_at: new Date().toISOString(),
      product_size: productSize.trim(),
      serves_per_product: servesPerProduct ? parseInt(servesPerProduct) : null,
      cost: cost ? parseFloat(cost) : 0,
      cost_currency: costCurrency,
      serves_per_day: servesPerDay ? parseInt(servesPerDay) : null,
      website: website.trim(),
      in_stock: inStock ? parseInt(inStock) : 0,
      alarm_enabled: alarmEnabled,
      alarm_time: alarmTime,
      alarm_days: alarmDays,
      dose_tracking_enabled: doseTrackingEnabled,
    };

    if (editingId) {
      const { error } = await supabase
        .from("health_medications" as any)
        .update(payload)
        .eq("id", editingId);
      if (error) { toast.error("Failed to update"); return; }
      setMedications(prev => prev.map(s => s.id === editingId ? {
        ...s, name: payload.name, brand: payload.brand, dose: payload.dose,
        doseUnit: payload.dose_unit,
        quantity: payload.quantity, frequency, timesOfDay,
        notes: payload.notes, startedDate: payload.started_date,
        productSize: payload.product_size, servesPerProduct: payload.serves_per_product,
        cost: payload.cost, costCurrency: payload.cost_currency as Currency,
        servesPerDay: payload.serves_per_day,
        website: payload.website, inStock: payload.in_stock,
        alarmEnabled: payload.alarm_enabled, alarmTime: payload.alarm_time,
        alarmDays: payload.alarm_days, doseTrackingEnabled: payload.dose_tracking_enabled,
      } : s));
      toast.success("Medication updated! 💊✅");
    } else {
      const { data, error } = await supabase
        .from("health_medications" as any)
        .insert(payload)
        .select("id")
        .single();
      if (error) { toast.error("Failed to add"); return; }
      setMedications(prev => [...prev, {
        id: (data as any).id, name: payload.name, brand: payload.brand,
        dose: payload.dose, doseUnit: payload.dose_unit,
        quantity: payload.quantity, frequency,
        timesOfDay, notes: payload.notes, isActive: true,
        startedDate: payload.started_date, locked: true,
        productSize: payload.product_size, servesPerProduct: payload.serves_per_product,
        cost: payload.cost, costCurrency: payload.cost_currency as Currency,
        servesPerDay: payload.serves_per_day,
        website: payload.website, inStock: payload.in_stock,
        alarmEnabled: payload.alarm_enabled, alarmTime: payload.alarm_time,
        alarmDays: payload.alarm_days, doseTrackingEnabled: payload.dose_tracking_enabled,
      }]);
      toast.success("Medication added! 💊🎉");
    }
    resetForm();
  };

  const handleEdit = (s: Medication) => {
    if (s.locked) {
      toast.error("Unlock this medication first 🔒");
      return;
    }
    setName(s.name); setBrand(s.brand); setDose(s.dose); setDoseUnit(s.doseUnit);
    setQuantity(s.quantity);
    setFrequency(s.frequency); setTimesOfDay(s.timesOfDay); setNotes(s.notes);
    setStartedDate(s.startedDate ? new Date(s.startedDate + "T00:00:00") : undefined);
    setProductSize(s.productSize); setServesPerProduct(s.servesPerProduct?.toString() || "");
    setCost(s.cost ? s.cost.toString() : ""); setCostCurrency(s.costCurrency);
    setServesPerDay(s.servesPerDay?.toString() || "");
    setWebsite(s.website); setInStock(s.inStock ? s.inStock.toString() : "");
    setAlarmEnabled(s.alarmEnabled); setAlarmTime(s.alarmTime); setAlarmDays(s.alarmDays);
    setDoseTrackingEnabled(s.doseTrackingEnabled);
    setEditingId(s.id); setShowForm(true);
  };

  const toggleLock = async (id: string) => {
    const s = medications.find(x => x.id === id);
    if (!s) return;
    const newLocked = !s.locked;
    await supabase.from("health_medications" as any).update({ locked: newLocked }).eq("id", id);
    setMedications(prev => prev.map(x => x.id === id ? { ...x, locked: newLocked } : x));
    toast.success(newLocked ? "Medication locked 🔒" : "Medication unlocked 🔓");
  };

  const handleDelete = async (id: string) => {
    await supabase.from("health_medications" as any).delete().eq("id", id);
    setMedications(prev => prev.filter(s => s.id !== id));
    toast.success("Medication removed");
  };

  const toggleActive = async (id: string) => {
    const s = medications.find(x => x.id === id);
    if (!s) return;
    const newActive = !s.isActive;
    await supabase.from("health_medications" as any).update({ is_active: newActive }).eq("id", id);
    setMedications(prev => prev.map(x => x.id === id ? { ...x, isActive: newActive } : x));
    toast.success(newActive ? "Medication reactivated 💊" : "Medication paused ⏸️");
  };

  const toggleDoseLog = async (medicationId: string, doseNumber: number) => {
    if (!user) return;
    const existing = doseLogs.find(l => l.medicationId === medicationId && l.doseNumber === doseNumber);
    if (existing) {
      await supabase.from("medication_dose_logs" as any).delete().eq("id", existing.id);
      setDoseLogs(prev => prev.filter(l => l.id !== existing.id));
      toast.success("Dose unchecked");
    } else {
      const { data, error } = await supabase.from("medication_dose_logs" as any).insert({
        medication_id: medicationId,
        user_id: user.id,
        dose_number: doseNumber,
        date: today,
      }).select("id").single();
      if (error) { toast.error("Failed to log dose"); return; }
      setDoseLogs(prev => [...prev, {
        id: (data as any).id,
        medicationId,
        doseNumber,
        date: today,
      }]);
      toast.success("Dose taken! ✅💊");
    }
  };

  const isDoseLogged = (medicationId: string, doseNumber: number) => {
    return doseLogs.some(l => l.medicationId === medicationId && l.doseNumber === doseNumber);
  };

  const freqLabel = (v: string) => FREQUENCY_OPTIONS.find(f => f.value === v)?.label || v;
  const timeLabel = (v: string) => TIME_OPTIONS.find(t => t.value === v)?.label || v;
  const unitLabel = (v: string) => DOSE_UNITS.find(u => u.value === v)?.value || v;
  const currencySymbol = (c: string) => CURRENCIES.find(cur => cur.value === c)?.symbol || "$";

  const activeMeds = medications.filter(s => s.isActive);
  const pausedMeds = medications.filter(s => !s.isActive);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AffirmationCard page="goals" />

      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">💊 My Medications</h1>
        <p className="text-muted-foreground text-lg">Track your daily medications and prescriptions ✨</p>
      </div>

      {!showForm && (
        <Button onClick={() => setShowForm(true)} className="w-full" variant="outline">
          <Plus className="w-4 h-4 mr-2" /> Add Medication
        </Button>
      )}

      {showForm && (
        <Card className="border-blue-500/20 bg-gradient-to-br from-blue-500/5 to-indigo-500/10">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <span className="text-xl">💊</span>
              {editingId ? "Edit Medication" : "Add New Medication"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">💊 Medication Name *</label>
                <Input placeholder="e.g. Metformin" value={name} onChange={e => setName(e.target.value)} className="bg-muted border-border" />
              </div>
              <div className="relative">
                <label className="text-sm font-medium text-foreground mb-1.5 block">🏷️ Brand</label>
                <Input placeholder="e.g. Glucophage" value={brand} onChange={e => setBrand(e.target.value)} className="bg-muted border-border" list="med-brand-suggestions" autoComplete="off" />
                <datalist id="med-brand-suggestions">
                  {[...new Set(medications.map(s => s.brand).filter(Boolean))].map(b => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">💉 Dose Amount</label>
                <Input placeholder="e.g. 500" value={dose} onChange={e => setDose(e.target.value)} className="bg-muted border-border" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">📏 Dose Unit</label>
                <Select value={doseUnit} onValueChange={setDoseUnit}>
                  <SelectTrigger className="bg-muted border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DOSE_UNITS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🔢 How Many</label>
                <Input placeholder="e.g. 1 tablet" value={quantity} onChange={e => setQuantity(e.target.value)} className="bg-muted border-border" />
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
                <label className="text-sm font-medium text-foreground mb-1.5 block">📅 Date Started</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal bg-muted border-border",
                        !startedDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startedDate ? format(startedDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={startedDate}
                      onSelect={setStartedDate}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* Multi-select When/Time of Day */}
            <div>
              <label className="text-sm font-medium text-foreground mb-2 block">
                ⏰ When do you take it? <span className="text-muted-foreground text-xs">(select all that apply)</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TIME_OPTIONS.map(t => (
                  <label
                    key={t.value}
                    className={cn(
                      "flex items-center gap-2 rounded-md border px-3 py-2 cursor-pointer transition-colors text-sm",
                      timesOfDay.includes(t.value)
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-muted/50 text-muted-foreground hover:border-primary/40"
                    )}
                  >
                    <Checkbox
                      checked={timesOfDay.includes(t.value)}
                      onCheckedChange={() => toggleTimeOfDay(t.value)}
                      className="h-3.5 w-3.5"
                    />
                    <span className="truncate">{t.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">📝 Notes</label>
              <Textarea
                placeholder="Any additional notes... e.g. take with food, avoid grapefruit"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="bg-muted border-border min-h-[80px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">📦 Size of Product</label>
                <Input placeholder="e.g. 60 tablets, 100ml bottle" value={productSize} onChange={e => setProductSize(e.target.value)} className="bg-muted border-border" />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🔢 Serves Per Product</label>
                <Input type="number" placeholder="e.g. 60" value={servesPerProduct} onChange={e => setServesPerProduct(e.target.value)} className="bg-muted border-border" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">💱 Currency</label>
                <Select value={costCurrency} onValueChange={(v) => setCostCurrency(v as Currency)}>
                  <SelectTrigger className="bg-muted border-border"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map(c => <SelectItem key={c.value} value={c.value}>{c.symbol} {c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">💰 Cost</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">{currencySymbol(costCurrency)}</span>
                  <Input type="number" step="0.01" placeholder="e.g. 15.99" value={cost} onChange={e => setCost(e.target.value)} className="bg-muted border-border pl-7" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">📊 Serves Per Day</label>
                <Input type="number" placeholder="e.g. 2" value={servesPerDay} onChange={e => setServesPerDay(e.target.value)} className="bg-muted border-border" />
              </div>
            </div>
            {servesPerProduct && servesPerDay && parseInt(servesPerDay) > 0 && (
              <div className="bg-muted/50 rounded-md px-3 py-2 text-sm text-foreground">
                ⏳ <span className="font-medium">Lasts approximately {Math.floor(parseInt(servesPerProduct) / parseInt(servesPerDay))} days</span>
                <span className="text-muted-foreground"> ({Math.floor(parseInt(servesPerProduct) / parseInt(servesPerDay) / 7)} weeks)</span>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">🌐 Website</label>
                <Input placeholder="e.g. https://pharmacy.com/product" value={website} onChange={e => setWebsite(e.target.value)} className="bg-muted border-border" list="med-website-suggestions" autoComplete="off" />
                <datalist id="med-website-suggestions">
                  {[...new Set(medications.map(s => s.website).filter(Boolean))].map(w => (
                    <option key={w} value={w} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-1.5 block">📦 In Stock (How Many)</label>
                <Input type="number" placeholder="e.g. 3" value={inStock} onChange={e => setInStock(e.target.value)} className="bg-muted border-border" />
              </div>
            </div>

            {/* Alarm / Reminder Section */}
            <div className="border border-border rounded-lg p-4 space-y-3 bg-muted/30">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Bell className="w-4 h-4" /> 🔔 Set Reminder Alarm
                </label>
                <Switch checked={alarmEnabled} onCheckedChange={setAlarmEnabled} />
              </div>
              {alarmEnabled && (
                <>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">⏰ Reminder Time</label>
                    <Input type="time" value={alarmTime} onChange={e => setAlarmTime(e.target.value)} className="bg-muted border-border w-40" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1.5 block">📅 Reminder Days</label>
                    <div className="flex flex-wrap gap-2">
                      {DAY_OPTIONS.map(d => (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => toggleAlarmDay(d.value)}
                          className={cn(
                            "px-3 py-1.5 rounded-md text-xs font-medium transition-colors border",
                            alarmDays.includes(d.value)
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-muted text-muted-foreground border-border hover:border-primary/40"
                          )}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Dose Tracking Toggle */}
            <div className="border border-border rounded-lg p-4 bg-muted/30">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-foreground flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> ✅ Enable Dose Tracking
                  </label>
                  <p className="text-xs text-muted-foreground mt-0.5">Check off each dose daily to track your routine</p>
                </div>
                <Switch checked={doseTrackingEnabled} onCheckedChange={setDoseTrackingEnabled} />
              </div>
            </div>

            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={resetForm}>Cancel</Button>
              <Button onClick={handleSave} disabled={!name.trim()}>
                {editingId ? "Update" : "Add"} Medication 💊
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading && <p className="text-center text-muted-foreground">Loading medications...</p>}

      {activeMeds.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            ✅ Active Medications ({activeMeds.length})
          </h2>
          {activeMeds.map(s => {
            const totalDoses = getDosesPerDay(s.frequency);
            const loggedCount = doseLogs.filter(l => l.medicationId === s.id).length;
            return (
              <Card key={s.id} className="border-border hover:border-primary/30 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground">{s.name}</span>
                        {s.brand && <Badge variant="secondary" className="text-[10px]">{s.brand}</Badge>}
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {s.dose && <span>💉 {s.dose} {unitLabel(s.doseUnit)}</span>}
                        {s.quantity && <span>🔢 {s.quantity}</span>}
                        <span>🔁 {freqLabel(s.frequency)}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {s.timesOfDay.map(t => (
                          <Badge key={t} variant="outline" className="text-[10px] font-normal">
                            {timeLabel(t)}
                          </Badge>
                        ))}
                      </div>
                      {s.startedDate && (
                        <p className="text-xs text-muted-foreground">
                          📅 Started: {format(new Date(s.startedDate + "T00:00:00"), "PPP")}
                        </p>
                      )}
                      {s.notes && (
                        <p className="text-xs text-muted-foreground mt-1 bg-muted/50 rounded px-2 py-1">
                          📝 {s.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mt-1">
                        {s.productSize && <span>📦 {s.productSize}</span>}
                        {s.servesPerProduct != null && <span>🔢 {s.servesPerProduct} serves</span>}
                        {s.cost > 0 && <span>💰 {currencySymbol(s.costCurrency)}{s.cost.toFixed(2)}</span>}
                        {s.inStock > 0 && <span>📦 {s.inStock} in stock</span>}
                      </div>
                      {s.servesPerProduct && s.servesPerDay && s.servesPerDay > 0 && (
                        <p className="text-xs text-muted-foreground">
                          ⏳ Lasts ~{Math.floor(s.servesPerProduct / s.servesPerDay)} days ({Math.floor(s.servesPerProduct / s.servesPerDay / 7)} weeks)
                        </p>
                      )}
                      {s.website && (
                        <a href={s.website.startsWith("http") ? s.website : `https://${s.website}`} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">
                          🌐 Purchase Link
                        </a>
                      )}
                      {s.alarmEnabled && (
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          🔔 Reminder at <span className="font-medium text-foreground">{s.alarmTime}</span>
                          <span className="ml-1">({s.alarmDays.map(d => d.charAt(0).toUpperCase() + d.slice(1)).join(", ")})</span>
                        </p>
                      )}

                      {/* Dose Tracking Checkboxes */}
                      {s.doseTrackingEnabled && (
                        <div className="mt-2 p-2.5 rounded-md bg-muted/50 border border-border space-y-1.5">
                          <p className="text-xs font-medium text-foreground">
                            Today's Doses ({loggedCount}/{totalDoses})
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {Array.from({ length: totalDoses }, (_, i) => i + 1).map(doseNum => {
                              const checked = isDoseLogged(s.id, doseNum);
                              return (
                                <button
                                  key={doseNum}
                                  onClick={() => toggleDoseLog(s.id, doseNum)}
                                  className={cn(
                                    "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-all",
                                    checked
                                      ? "bg-primary/15 border-primary text-primary"
                                      : "bg-muted border-border text-muted-foreground hover:border-primary/40"
                                  )}
                                >
                                  {checked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <div className="w-3.5 h-3.5 rounded-full border border-current" />}
                                  Dose {doseNum}
                                </button>
                              );
                            })}
                          </div>
                          {loggedCount === totalDoses && totalDoses > 0 && (
                            <p className="text-xs text-primary font-medium">🎉 All doses taken today!</p>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => toggleLock(s.id)} className={cn("p-1.5 rounded-md transition-colors", s.locked ? "text-primary hover:text-primary/80" : "text-muted-foreground hover:text-foreground")} title={s.locked ? "Unlock" : "Lock"}>
                        {s.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      {!s.locked && (
                        <>
                          <button onClick={() => toggleActive(s.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-accent-foreground transition-colors" title="Pause">
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleEdit(s)} className="p-1.5 rounded-md text-muted-foreground hover:text-foreground transition-colors" title="Edit">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => requestDelete(s.id)} className="p-1.5 rounded-md text-muted-foreground hover:text-destructive transition-colors" title="Delete">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {pausedMeds.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-muted-foreground flex items-center gap-2">
            ⏸️ Paused ({pausedMeds.length})
          </h2>
          {pausedMeds.map(s => (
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

      {!loading && medications.length === 0 && !showForm && (
        <Card className="border-dashed border-2 border-muted">
          <CardContent className="p-8 text-center space-y-3">
            <div className="text-4xl">💊</div>
            <h3 className="text-lg font-semibold text-foreground">No medications yet</h3>
            <p className="text-sm text-muted-foreground">Start tracking your medications and prescriptions to stay on top of your health routine.</p>
            <Button onClick={() => setShowForm(true)} variant="outline">
              <Plus className="w-4 h-4 mr-2" /> Add Your First Medication
            </Button>
          </CardContent>
        </Card>
      )}

      <DeleteConfirmDialog
        open={isOpen}
        onOpenChange={(open) => { if (!open) cancelDelete(); }}
        onConfirm={() => confirmDelete(handleDelete)}
        title="Delete Medication"
        description="Are you sure you want to delete this medication? This action cannot be undone."
      />

      <div className="text-center py-6 space-y-2">
        <p className="text-2xl">💊 Consistency is key to feeling your best 💪</p>
        <p className="text-sm text-muted-foreground">Stay on top of your medications for a healthier you</p>
      </div>
    </div>
  );
};

export default MyMedications;
