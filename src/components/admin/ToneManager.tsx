import { useState } from "react";
import { Plus, Trash2, Pencil, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminTone } from "@/hooks/useAdminTones";

interface Props {
  tones: AdminTone[];
  selectedTone?: string;
  selectedTones?: string[];
  onSelect: (name: string) => void;
  onToggle?: (name: string) => void;
  multiSelect?: boolean;
  onAdd: (name: string, icon: string) => Promise<void>;
  onUpdate: (id: string, name: string, icon: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  compact?: boolean;
}

const ToneManager = ({ tones, selectedTone, selectedTones, onSelect, onToggle, multiSelect, onAdd, onUpdate, onDelete, compact }: Props) => {
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState("🎯");
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editIcon, setEditIcon] = useState("");
  const [manage, setManage] = useState(false);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await onAdd(newName, newIcon);
    setNewName("");
    setNewIcon("🎯");
    setShowAdd(false);
  };

  const startEdit = (t: AdminTone) => {
    setEditId(t.id);
    setEditName(t.name);
    setEditIcon(t.icon);
  };

  const saveEdit = async () => {
    if (!editId || !editName.trim()) return;
    await onUpdate(editId, editName, editIcon);
    setEditId(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Tone</span>
        <button
          onClick={() => setManage(!manage)}
          className="text-[10px] text-purple-400 hover:text-purple-300 transition-colors"
        >
          {manage ? "Done" : "Manage"}
        </button>
      </div>

      <div className="flex gap-2 flex-wrap">
        {tones.map(t =>
          editId === t.id ? (
            <div key={t.id} className="flex items-center gap-1 border border-purple-500 rounded-lg px-2 py-1">
              <input value={editIcon} onChange={e => setEditIcon(e.target.value)} className="w-6 text-center bg-transparent text-sm" maxLength={2} />
              <input value={editName} onChange={e => setEditName(e.target.value)} className="w-20 bg-transparent text-xs text-foreground border-b border-border focus:outline-none" />
              <button onClick={saveEdit} className="text-emerald-400 hover:text-emerald-300"><Check className="w-3 h-3" /></button>
              <button onClick={() => setEditId(null)} className="text-muted-foreground hover:text-foreground"><X className="w-3 h-3" /></button>
            </div>
          ) : (
            <div key={t.id} className="flex items-center gap-0.5">
              <button
                onClick={() => multiSelect && onToggle ? onToggle(t.name.toLowerCase()) : onSelect(t.name.toLowerCase())}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                  (multiSelect ? selectedTones?.includes(t.name.toLowerCase()) : selectedTone === t.name.toLowerCase())
                    ? "border-purple-500 bg-purple-500/10 text-foreground"
                    : "border-border bg-muted/30 text-muted-foreground hover:border-purple-500/30"
                )}
              >
                {t.icon} {t.name}
              </button>
              {manage && (
                <div className="flex gap-0.5 ml-0.5">
                  <button onClick={() => startEdit(t)} className="text-muted-foreground hover:text-foreground p-0.5"><Pencil className="w-3 h-3" /></button>
                  <button onClick={() => onDelete(t.id)} className="text-muted-foreground hover:text-destructive p-0.5"><Trash2 className="w-3 h-3" /></button>
                </div>
              )}
            </div>
          )
        )}

        {showAdd ? (
          <div className="flex items-center gap-1 border border-dashed border-purple-500/40 rounded-lg px-2 py-1">
            <input value={newIcon} onChange={e => setNewIcon(e.target.value)} className="w-6 text-center bg-transparent text-sm" maxLength={2} placeholder="🎯" />
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="w-20 bg-transparent text-xs text-foreground border-b border-border focus:outline-none placeholder:text-muted-foreground"
              placeholder="Tone name"
              onKeyDown={e => { if (e.key === "Enter") handleAdd(); }}
              autoFocus
            />
            <button onClick={handleAdd} className="text-emerald-400 hover:text-emerald-300"><Check className="w-3 h-3" /></button>
            <button onClick={() => { setShowAdd(false); setNewName(""); }} className="text-muted-foreground hover:text-foreground"><X className="w-3 h-3" /></button>
          </div>
        ) : (
          <button
            onClick={() => setShowAdd(true)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-dashed border-border text-muted-foreground hover:border-purple-500/40 hover:text-foreground transition-all flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> Add
          </button>
        )}
      </div>
    </div>
  );
};

export default ToneManager;
