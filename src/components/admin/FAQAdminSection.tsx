import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { HelpCircle, ChevronDown, Lock, Unlock, Pencil, Plus, Save, Trash2, X, ToggleLeft, ToggleRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DeleteConfirmDialog, useDeleteConfirm } from "@/components/ui/delete-confirm-dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_active: boolean;
  locked: boolean;
}

const FAQ_CATEGORIES = ["General", "Getting Started", "Features", "Billing", "Security", "Support"];

const FAQAdminSection = () => {
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState("");
  const [editAnswer, setEditAnswer] = useState("");
  const [editCategory, setEditCategory] = useState("General");
  const [editOrder, setEditOrder] = useState(0);
  const [addMode, setAddMode] = useState(false);
  const [newQuestion, setNewQuestion] = useState("");
  const [newAnswer, setNewAnswer] = useState("");
  const [newCategory, setNewCategory] = useState("General");
  const deleteConfirm = useDeleteConfirm();

  useEffect(() => { fetchFaqs(); }, []);

  const fetchFaqs = async () => {
    const { data } = await supabase.from("faqs").select("*").order("sort_order", { ascending: true });
    if (data) setFaqs(data as any);
    setLoading(false);
  };

  const startEdit = (f: FAQ) => {
    if (f.locked) return;
    setEditingId(f.id);
    setEditQuestion(f.question);
    setEditAnswer(f.answer);
    setEditCategory(f.category);
    setEditOrder(f.sort_order);
  };

  const saveEdit = async () => {
    if (!editingId || !editQuestion.trim() || !editAnswer.trim()) return;
    await supabase.from("faqs").update({ question: editQuestion.trim(), answer: editAnswer.trim(), category: editCategory, sort_order: editOrder, updated_at: new Date().toISOString() } as any).eq("id", editingId);
    setFaqs(prev => prev.map(f => f.id === editingId ? { ...f, question: editQuestion.trim(), answer: editAnswer.trim(), category: editCategory, sort_order: editOrder } : f).sort((a, b) => a.sort_order - b.sort_order));
    setEditingId(null);
    toast.success("FAQ updated ✅");
  };

  const toggleLock = async (f: FAQ) => {
    const newLocked = !f.locked;
    await supabase.from("faqs").update({ locked: newLocked } as any).eq("id", f.id);
    setFaqs(prev => prev.map(faq => faq.id === f.id ? { ...faq, locked: newLocked } : faq));
  };

  const toggleActive = async (f: FAQ) => {
    if (f.locked) return;
    const newActive = !f.is_active;
    await supabase.from("faqs").update({ is_active: newActive } as any).eq("id", f.id);
    setFaqs(prev => prev.map(faq => faq.id === f.id ? { ...faq, is_active: newActive } : faq));
  };

  const deleteFaq = async (id: string) => {
    await supabase.from("faqs").delete().eq("id", id);
    setFaqs(prev => prev.filter(f => f.id !== id));
    toast.success("FAQ removed");
  };

  const addFaq = async () => {
    if (!newQuestion.trim() || !newAnswer.trim()) return;
    const nextOrder = faqs.length > 0 ? Math.max(...faqs.map(f => f.sort_order)) + 1 : 1;
    const { data } = await supabase.from("faqs").insert({ question: newQuestion.trim(), answer: newAnswer.trim(), category: newCategory, sort_order: nextOrder } as any).select("*").single();
    if (data) {
      setFaqs(prev => [...prev, data as any].sort((a, b) => a.sort_order - b.sort_order));
      setNewQuestion(""); setNewAnswer(""); setNewCategory("General"); setAddMode(false);
      toast.success("FAQ added ✅");
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full p-4 border-b border-border flex items-center justify-between hover:bg-muted/30 transition-colors">
        <h2 className="font-semibold text-foreground flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-primary" /> FAQs
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold">{faqs.filter(f => f.is_active).length} active</span>
        </h2>
        <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="p-4 space-y-2">
          {loading ? <p className="text-center text-muted-foreground py-6">Loading...</p> : faqs.length === 0 ? <p className="text-center text-muted-foreground py-6">No FAQs</p> : (
            <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
              {faqs.map(f => (
                <div key={f.id} className={cn("rounded-lg border p-3 transition-all", !f.is_active ? "opacity-50 border-border bg-muted/30" : "border-border bg-muted/50", f.locked && "border-primary/20")}>
                  {editingId === f.id ? (
                    <div className="space-y-2">
                      <Input value={editQuestion} onChange={e => setEditQuestion(e.target.value)} placeholder="Question" className="text-sm h-8" />
                      <Textarea value={editAnswer} onChange={e => setEditAnswer(e.target.value)} placeholder="Answer" className="text-sm min-h-[60px]" />
                      <div className="flex gap-2">
                        <Select value={editCategory} onValueChange={setEditCategory}>
                          <SelectTrigger className="h-8 text-xs w-40"><SelectValue /></SelectTrigger>
                          <SelectContent>{FAQ_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                        </Select>
                        <Input type="number" min={0} value={editOrder} onChange={e => setEditOrder(parseInt(e.target.value) || 0)} className="w-20 h-8 text-xs" placeholder="Order" />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={saveEdit} className="gap-1.5 h-7 text-xs"><Save className="w-3.5 h-3.5" /> Save</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)} className="h-7 text-xs">Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-[10px] font-bold shrink-0 mt-0.5">{f.sort_order}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{f.question}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{f.answer}</p>
                        <span className="text-[9px] text-muted-foreground/60 mt-1 inline-block">{f.category}</span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button onClick={() => toggleActive(f)} className={cn("p-1.5 rounded transition-colors", f.is_active ? "text-accent hover:bg-accent/10" : "text-muted-foreground hover:bg-muted")} title={f.is_active ? "Disable" : "Enable"}>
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
              ))}
            </div>
          )}

          {addMode ? (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2">
              <p className="text-xs font-semibold text-primary">Add New FAQ</p>
              <Input value={newQuestion} onChange={e => setNewQuestion(e.target.value)} placeholder="Question" className="text-sm h-8" />
              <Textarea value={newAnswer} onChange={e => setNewAnswer(e.target.value)} placeholder="Answer" className="text-sm min-h-[60px]" />
              <Select value={newCategory} onValueChange={setNewCategory}>
                <SelectTrigger className="h-8 text-xs w-40"><SelectValue /></SelectTrigger>
                <SelectContent>{FAQ_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
              <div className="flex gap-2">
                <Button size="sm" onClick={addFaq} disabled={!newQuestion.trim() || !newAnswer.trim()} className="gap-1.5 h-7 text-xs"><Plus className="w-3.5 h-3.5" /> Add</Button>
                <Button size="sm" variant="ghost" onClick={() => setAddMode(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setAddMode(true)} className="gap-1.5 w-full text-xs">
              <Plus className="w-3.5 h-3.5" /> Add FAQ
            </Button>
          )}
        </div>
      )}
      <DeleteConfirmDialog open={deleteConfirm.isOpen} onOpenChange={() => deleteConfirm.cancelDelete()} onConfirm={() => deleteConfirm.confirmDelete(deleteFaq)} title="Delete FAQ" description="Are you sure you want to remove this FAQ?" />
    </div>
  );
};

export default FAQAdminSection;
