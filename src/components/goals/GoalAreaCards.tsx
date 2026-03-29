import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ChevronDown, ChevronRight, Plus, Pencil, Lock, Save, X, CheckCheck, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface PlanItem {
  id?: string;
  yearNumber: number;
  periodType: "yearly" | "quarterly" | "monthly" | "weekly" | "daily";
  quarterNumber?: number;
  monthNumber?: number;
  title: string;
  completed: boolean;
  completedAt?: string;
  locked: boolean;
  targetDate?: string;
  areaId?: string | null;
}

interface GoalArea {
  id: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
}

const PERIOD_COLORS: Record<string, { border: string; bg: string; text: string; checkbox: string; bar: string }> = {
  yearly: { border: "border-emerald-500/20", bg: "bg-emerald-500/5", text: "text-emerald-400", checkbox: "border-emerald-500/50 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500", bar: "bg-emerald-500" },
  quarterly: { border: "border-cyan-500/20", bg: "bg-cyan-500/5", text: "text-cyan-400", checkbox: "border-cyan-500/50 data-[state=checked]:bg-cyan-500 data-[state=checked]:border-cyan-500", bar: "bg-cyan-500" },
  monthly: { border: "border-blue-500/20", bg: "bg-blue-500/5", text: "text-blue-400", checkbox: "border-blue-500/50 data-[state=checked]:bg-blue-500 data-[state=checked]:border-blue-500", bar: "bg-blue-500" },
  weekly: { border: "border-amber-500/20", bg: "bg-amber-500/5", text: "text-amber-400", checkbox: "border-amber-500/50 data-[state=checked]:bg-amber-500 data-[state=checked]:border-amber-500", bar: "bg-amber-500" },
  daily: { border: "border-rose-500/20", bg: "bg-rose-500/5", text: "text-rose-400", checkbox: "border-rose-500/50 data-[state=checked]:bg-rose-500 data-[state=checked]:border-rose-500", bar: "bg-rose-500" },
};

const PERIOD_LABELS: Record<string, { label: string; emoji: string }> = {
  yearly: { label: "Yearly Goals", emoji: "🏆" },
  quarterly: { label: "Quarterly Goals", emoji: "📆" },
  monthly: { label: "Monthly Goals", emoji: "🗓️" },
  weekly: { label: "Weekly Goals", emoji: "📋" },
  daily: { label: "Daily Goals", emoji: "⚡" },
};

const AREA_ACCENT: Record<string, string> = {
  purple: "from-purple-500/10 to-purple-600/5 border-purple-500/30",
  red: "from-red-500/10 to-red-600/5 border-red-500/30",
  pink: "from-pink-500/10 to-pink-600/5 border-pink-500/30",
  blue: "from-blue-500/10 to-blue-600/5 border-blue-500/30",
  green: "from-green-500/10 to-green-600/5 border-green-500/30",
  amber: "from-amber-500/10 to-amber-600/5 border-amber-500/30",
  indigo: "from-indigo-500/10 to-indigo-600/5 border-indigo-500/30",
  orange: "from-orange-500/10 to-orange-600/5 border-orange-500/30",
  emerald: "from-emerald-500/10 to-emerald-600/5 border-emerald-500/30",
};

const AREA_COLORS = Object.keys(AREA_ACCENT);

const AREA_ICONS = ["🎯", "💰", "📈", "🏋️", "🧠", "❤️", "📚", "🎨", "🏠", "✈️", "🎵", "💼", "🌱", "⚡", "🔥", "🌟", "🏆", "💡", "🎓", "🛡️"];

interface GoalAreaCardsProps {
  areas: GoalArea[];
  items: PlanItem[];
  selectedYear: number;
  onToggleComplete: (id: string) => void;
  onToggleLock: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onAddItem: (periodType: PlanItem["periodType"], areaId: string, text: string) => void;
  onEditItem: (id: string, newTitle: string) => void;
  onCompleteAll: (periodType: PlanItem["periodType"], areaId: string) => void;
  onDeleteArea: (areaId: string) => void;
  onEditArea: (areaId: string, updates: { name?: string; icon?: string; color?: string }) => void;
}

export default function GoalAreaCards({
  areas,
  items,
  selectedYear,
  onToggleComplete,
  onToggleLock,
  onDeleteItem,
  onAddItem,
  onEditItem,
  onCompleteAll,
  onDeleteArea,
  onEditArea,
}: GoalAreaCardsProps) {
  const [expandedAreas, setExpandedAreas] = useState<Set<string>>(new Set());
  const [expandedPeriods, setExpandedPeriods] = useState<Set<string>>(new Set());
  const [newTexts, setNewTexts] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [editAreaName, setEditAreaName] = useState("");
  const [editAreaIcon, setEditAreaIcon] = useState("");
  const [editAreaColor, setEditAreaColor] = useState("");
  const [showIconPicker, setShowIconPicker] = useState(false);

  const toggleArea = (id: string) => {
    setExpandedAreas(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const togglePeriod = (key: string) => {
    setExpandedPeriods(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const getAreaItems = (areaId: string) =>
    items.filter(i => i.yearNumber === selectedYear && i.areaId === areaId);

  const getAreaPeriodItems = (areaId: string, periodType: string) =>
    items.filter(i => i.yearNumber === selectedYear && i.areaId === areaId && i.periodType === periodType);

  const startEdit = (item: PlanItem) => {
    if (item.locked) return;
    setEditingId(item.id || null);
    setEditText(item.title);
  };

  const saveEdit = (id: string) => {
    if (editText.trim()) {
      onEditItem(id, editText.trim());
    }
    setEditingId(null);
    setEditText("");
  };

  const startEditArea = (area: GoalArea) => {
    setEditingAreaId(area.id);
    setEditAreaName(area.name);
    setEditAreaIcon(area.icon);
    setEditAreaColor(area.color);
    setShowIconPicker(false);
  };

  const saveAreaEdit = () => {
    if (!editingAreaId || !editAreaName.trim()) return;
    const area = areas.find(a => a.id === editingAreaId);
    if (!area) return;
    const updates: { name?: string; icon?: string; color?: string } = {};
    if (editAreaName.trim() !== area.name) updates.name = editAreaName.trim();
    if (editAreaIcon !== area.icon) updates.icon = editAreaIcon;
    if (editAreaColor !== area.color) updates.color = editAreaColor;
    if (Object.keys(updates).length > 0) {
      onEditArea(editingAreaId, updates);
    }
    setEditingAreaId(null);
    setShowIconPicker(false);
  };

  const cancelAreaEdit = () => {
    setEditingAreaId(null);
    setShowIconPicker(false);
  };

  if (areas.length === 0) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
        🏷️ Goal Areas Dashboard
      </h3>
      <div className="grid sm:grid-cols-2 gap-3">
        {areas.map(area => {
          const areaItems = getAreaItems(area.id);
          const completed = areaItems.filter(i => i.completed).length;
          const total = areaItems.length;
          const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
          const isExpanded = expandedAreas.has(area.id);
          const isEditingThis = editingAreaId === area.id;
          const accent = AREA_ACCENT[isEditingThis ? editAreaColor : area.color] || AREA_ACCENT.emerald;

          return (
            <Card
              key={area.id}
              className={cn(
                "overflow-hidden border transition-all bg-gradient-to-br",
                accent,
                isExpanded && "col-span-full",
                !isEditingThis && "cursor-pointer"
              )}
            >
              <div className="p-4" onClick={() => !isEditingThis && toggleArea(area.id)}>
                {isEditingThis ? (
                  <div className="space-y-3" onClick={e => e.stopPropagation()}>
                    {/* Edit area header */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowIconPicker(!showIconPicker)}
                        className="text-3xl hover:scale-110 transition-transform"
                        title="Change icon"
                      >
                        {editAreaIcon}
                      </button>
                      <Input
                        value={editAreaName}
                        onChange={e => setEditAreaName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === "Enter") saveAreaEdit();
                          if (e.key === "Escape") cancelAreaEdit();
                        }}
                        className="h-8 text-sm font-semibold bg-background/80 border-primary/30"
                        autoFocus
                      />
                      <button onClick={saveAreaEdit} className="text-emerald-400 hover:text-emerald-300">
                        <Save className="w-4 h-4" />
                      </button>
                      <button onClick={cancelAreaEdit} className="text-muted-foreground hover:text-foreground">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Icon picker */}
                    {showIconPicker && (
                      <div className="flex flex-wrap gap-1.5 p-2 rounded-md bg-background/80 border border-border">
                        {AREA_ICONS.map(icon => (
                          <button
                            key={icon}
                            onClick={() => { setEditAreaIcon(icon); setShowIconPicker(false); }}
                            className={cn(
                              "text-xl p-1 rounded hover:bg-muted/80 transition-colors",
                              editAreaIcon === icon && "bg-primary/20 ring-1 ring-primary/50"
                            )}
                          >
                            {icon}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Color picker */}
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wider mr-1">Color:</span>
                      {AREA_COLORS.map(color => (
                        <button
                          key={color}
                          onClick={() => setEditAreaColor(color)}
                          className={cn(
                            "w-5 h-5 rounded-full border-2 transition-all",
                            `bg-${color}-500`,
                            editAreaColor === color ? "border-foreground scale-110" : "border-transparent opacity-60 hover:opacity-100"
                          )}
                          title={color}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{area.icon}</span>
                        <div>
                          <p className="font-semibold text-foreground">{area.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {total} goal{total !== 1 ? "s" : ""} · {completed} completed
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => { e.stopPropagation(); startEditArea(area); }}
                          className="text-muted-foreground hover:text-foreground transition-colors"
                          title="Edit area"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {pct}%
                        </Badge>
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                    {/* Progress bar */}
                    {total > 0 && (
                      <div className="mt-3 h-1.5 rounded-full bg-muted/50 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Expanded: show goals by period type */}
              {isExpanded && !isEditingThis && (
                <CardContent className="pt-0 pb-4 space-y-3">
                  {(["yearly", "quarterly", "monthly", "weekly", "daily"] as const).map(period => {
                    const periodItems = getAreaPeriodItems(area.id, period);
                    const periodKey = `${area.id}-${period}`;
                    const isPeriodOpen = expandedPeriods.has(periodKey);
                    const colors = PERIOD_COLORS[period];
                    const periodInfo = PERIOD_LABELS[period];
                    const periodCompleted = periodItems.filter(i => i.completed).length;
                    const inputKey = `area-${area.id}-${period}`;
                    const inputText = newTexts[inputKey] || "";

                    return (
                      <div key={period} className={cn("rounded-lg border p-2", colors.border)}>
                        <button
                          onClick={(e) => { e.stopPropagation(); togglePeriod(periodKey); }}
                          className="flex items-center justify-between w-full text-left p-1"
                        >
                          <span className={cn("text-xs font-semibold flex items-center gap-1.5", colors.text)}>
                            {periodInfo.emoji} {periodInfo.label}
                            <span className="text-[10px] text-muted-foreground font-normal">
                              ({periodCompleted}/{periodItems.length})
                            </span>
                          </span>
                          {isPeriodOpen ? <ChevronDown className="w-3 h-3 text-muted-foreground" /> : <ChevronRight className="w-3 h-3 text-muted-foreground" />}
                        </button>

                        {isPeriodOpen && (
                          <div className="mt-2 space-y-1.5">
                            {periodItems.map(item => (
                              <div key={item.id} className={cn(
                                "flex items-center gap-2 rounded-md border p-2 text-xs transition-all",
                                item.completed ? `${colors.bg} ${colors.border} opacity-70` : "bg-muted/50 border-border"
                              )}>
                                <Checkbox
                                  checked={item.completed}
                                  onCheckedChange={() => item.id && onToggleComplete(item.id)}
                                  disabled={item.locked}
                                  className={cn("h-3.5 w-3.5", colors.checkbox)}
                                />
                                {editingId === item.id ? (
                                  <div className="flex-1 flex items-center gap-1">
                                    <Input
                                      value={editText}
                                      onChange={e => setEditText(e.target.value)}
                                      onKeyDown={e => {
                                        if (e.key === "Enter") saveEdit(item.id!);
                                        if (e.key === "Escape") { setEditingId(null); setEditText(""); }
                                      }}
                                      className="h-6 text-xs bg-background border-primary/50"
                                      autoFocus
                                      onClick={e => e.stopPropagation()}
                                    />
                                    <button onClick={(e) => { e.stopPropagation(); saveEdit(item.id!); }} className="text-emerald-400"><Save className="w-3 h-3" /></button>
                                    <button onClick={(e) => { e.stopPropagation(); setEditingId(null); }} className="text-muted-foreground"><X className="w-3 h-3" /></button>
                                  </div>
                                ) : (
                                  <span
                                    className={cn("flex-1 cursor-pointer", item.completed && "line-through text-muted-foreground")}
                                    onDoubleClick={(e) => { e.stopPropagation(); startEdit(item); }}
                                  >
                                    {item.title}
                                  </span>
                                )}
                                {item.completedAt && editingId !== item.id && (
                                  <span className="text-[9px] text-muted-foreground whitespace-nowrap">
                                    ✓ {format(new Date(item.completedAt), "dd MMM")}
                                  </span>
                                )}
                                {editingId !== item.id && (
                                  <div className="flex items-center gap-0.5">
                                    {!item.locked && <button onClick={(e) => { e.stopPropagation(); startEdit(item); }} className="text-muted-foreground hover:text-foreground"><Pencil className="w-3 h-3" /></button>}
                                    <button onClick={(e) => { e.stopPropagation(); item.id && onToggleLock(item.id); }} className={cn(item.locked ? "text-primary" : "text-muted-foreground")}><Lock className="w-3 h-3" /></button>
                                    {!item.locked && <button onClick={(e) => { e.stopPropagation(); item.id && onDeleteItem(item.id); }} className="text-muted-foreground hover:text-destructive"><X className="w-3 h-3" /></button>}
                                  </div>
                                )}
                              </div>
                            ))}

                            <div className="flex gap-1.5">
                              <Input
                                placeholder={`Add ${period} goal...`}
                                value={inputText}
                                onChange={e => setNewTexts(prev => ({ ...prev, [inputKey]: e.target.value }))}
                                onKeyDown={e => {
                                  if (e.key === "Enter" && inputText.trim()) {
                                    onAddItem(period, area.id, inputText.trim());
                                    setNewTexts(prev => ({ ...prev, [inputKey]: "" }));
                                  }
                                }}
                                onClick={e => e.stopPropagation()}
                                className="h-7 text-xs bg-muted/50 border-border"
                              />
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={!inputText.trim()}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (inputText.trim()) {
                                    onAddItem(period, area.id, inputText.trim());
                                    setNewTexts(prev => ({ ...prev, [inputKey]: "" }));
                                  }
                                }}
                                className={cn("h-7 px-2", colors.border, colors.text)}
                              >
                                <Plus className="w-3 h-3" />
                              </Button>
                            </div>

                            {periodItems.length > 0 && (
                              <div className="flex items-center gap-2 pt-1">
                                <div className="flex-1 h-1 rounded-full bg-muted overflow-hidden">
                                  <div className={cn("h-full rounded-full transition-all", colors.bar)} style={{ width: `${periodItems.length > 0 ? (periodCompleted / periodItems.length) * 100 : 0}%` }} />
                                </div>
                                <button
                                  onClick={(e) => { e.stopPropagation(); onCompleteAll(period, area.id); }}
                                  className="text-[9px] text-muted-foreground hover:text-foreground flex items-center gap-0.5"
                                >
                                  <CheckCheck className="w-2.5 h-2.5" />
                                  {periodCompleted === periodItems.length ? "Undo" : "All"}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="pt-2 border-t border-border/50">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-muted-foreground hover:text-destructive gap-1 h-7"
                      onClick={(e) => { e.stopPropagation(); onDeleteArea(area.id); }}
                    >
                      <Trash2 className="w-3 h-3" /> Remove Area
                    </Button>
                  </div>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
