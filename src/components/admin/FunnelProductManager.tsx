import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, Edit2, Image, Video, Package, Save, X, Loader2, Info, Map, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import FunnelFlowCanvas from "./FunnelFlowCanvas";
import FunnelNodeEditor from "./FunnelNodeEditor";
import InlineEmojiButton from "./InlineEmojiButton";
import AIFlowMapGenerator from "./AIFlowMapGenerator";

interface FunnelProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  product_type: string;
  image_urls: string[];
  video_url: string;
  is_active: boolean;
  created_at: string;
}

const PRODUCT_TYPES = [
  { value: "digital", label: "Digital Product", icon: "📦", tip: "A downloadable or access-based product like an ebook, course, or template — purchased once." },
  { value: "subscription", label: "Subscription", icon: "🔄", tip: "Recurring billing product — customers are charged weekly, monthly, quarterly or yearly." },
  { value: "bundle", label: "Bundle", icon: "📚", tip: "A grouped package of multiple products sold together at a combined price." },
  { value: "oto", label: "One Time Offer", icon: "⚡", tip: "A limited-time, single-chance offer shown during checkout or post-purchase — typically discounted." },
];

const CURRENCIES = [
  { value: "USD", label: "USD ($)" },
  { value: "AUD", label: "AUD (A$)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "GBP", label: "GBP (£)" },
];

const FunnelProductManager = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<FunnelProduct[]>([]);
  const [funnels, setFunnels] = useState<{ id: string; name: string; icon: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FunnelProduct | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "", description: "", price: 0, currency: "USD",
    product_type: "digital", video_url: "", image_urls: [] as string[], icon: "📦",
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [flowMapFunnel, setFlowMapFunnel] = useState<{ id: string; name: string } | null>(null);
  const [aiGenFunnel, setAiGenFunnel] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => { fetchProducts(); fetchFunnels(); }, []);

  const fetchFunnels = async () => {
    const { data } = await supabase.from("funnels").select("id,name,icon").order("created_at", { ascending: false });
    setFunnels((data as any[]) || []);
  };

  const fetchProducts = async () => {
    const { data } = await supabase.from("funnel_products").select("*").order("created_at", { ascending: false });
    setProducts((data as any[]) || []);
    setLoading(false);
  };

  const startEdit = (p: FunnelProduct) => {
    setEditing(p);
    setForm({
      name: p.name, description: p.description, price: p.price,
      currency: p.currency, product_type: p.product_type,
      video_url: p.video_url, image_urls: p.image_urls || [],
      icon: (p as any).icon || "📦",
    });
    setAdding(false);
  };

  const startAdd = () => {
    setAdding(true);
    setEditing(null);
    setForm({ name: "", description: "", price: 0, currency: "USD", product_type: "digital", video_url: "", image_urls: [], icon: "📦" });
  };

  const cancel = () => { setAdding(false); setEditing(null); };

  const uploadImage = async (file: File) => {
    if (!user) return;
    setUploadingImage(true);
    const ext = file.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("funnel-products").upload(path, file);
    if (error) { toast({ title: "Upload failed", description: error.message, variant: "destructive" }); setUploadingImage(false); return; }
    const { data: urlData } = supabase.storage.from("funnel-products").getPublicUrl(path);
    setForm(f => ({ ...f, image_urls: [...f.image_urls, urlData.publicUrl] }));
    setUploadingImage(false);
  };

  const removeImage = (idx: number) => {
    setForm(f => ({ ...f, image_urls: f.image_urls.filter((_, i) => i !== idx) }));
  };

  const saveProduct = async (goToFlow = false) => {
    if (!form.name.trim() || !user) return;
    setSaving(true);
    if (editing) {
      await supabase.from("funnel_products").update({
        name: form.name, description: form.description, price: form.price,
        currency: form.currency, product_type: form.product_type,
        video_url: form.video_url, image_urls: form.image_urls as any, icon: form.icon,
      } as any).eq("id", editing.id);
      toast({ title: "Product updated" });
    } else {
      await supabase.from("funnel_products").insert({
        created_by: user.id, name: form.name, description: form.description,
        price: form.price, currency: form.currency, product_type: form.product_type,
        video_url: form.video_url, image_urls: form.image_urls as any, icon: form.icon,
      } as any);
      toast({ title: "Product created" });
    }
    setSaving(false);
    cancel();
    fetchProducts();
    if (goToFlow && funnels.length > 0) {
      setFlowMapFunnel({ id: funnels[0].id, name: funnels[0].name });
    } else if (goToFlow) {
      setCreatingFunnel(true);
    }
  };

  const [creatingFunnel, setCreatingFunnel] = useState(false);
  const [newFunnelName, setNewFunnelName] = useState("");

  const createFunnelFromCatalog = async () => {
    if (!newFunnelName.trim() || !user) return;
    const { data, error } = await supabase.from("funnels").insert({
      name: newFunnelName.trim(),
      created_by: user.id,
      status: "draft",
    } as any).select("id,name").single();
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setNewFunnelName("");
    setCreatingFunnel(false);
    fetchFunnels();
    toast({ title: "Funnel created — opening Flow Map" });
    if (data) setFlowMapFunnel({ id: (data as any).id, name: (data as any).name });
  };

  const deleteProduct = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    await supabase.from("funnel_products").delete().eq("id", id);
    toast({ title: "Product deleted" });
    fetchProducts();
  };

  const toggleActive = async (p: FunnelProduct) => {
    await supabase.from("funnel_products").update({ is_active: !p.is_active } as any).eq("id", p.id);
    fetchProducts();
  };

  if (loading) return <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  if (flowMapFunnel) {
    return (
      <FunnelFlowCanvas
        funnelId={flowMapFunnel.id}
        funnelName={flowMapFunnel.name}
        onBack={() => setFlowMapFunnel(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground flex items-center gap-2"><Package className="w-4 h-4" /> Product Catalog</h3>
        <button onClick={startAdd} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 transition-colors">
          <Plus className="w-3.5 h-3.5" /> Add Product
        </button>
      </div>

      {(adding || editing) && (
        <div className="bg-muted/30 border border-border rounded-xl p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Name & Icon</Label>
              <div className="flex gap-2 mt-1 items-center">
                <InlineEmojiButton onInsert={(emoji) => setForm(f => ({ ...f, icon: emoji }))} />
                <span className="text-lg w-6 text-center">{form.icon}</span>
                <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="h-8 text-xs flex-1" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Price</Label>
              <div className="flex gap-2 mt-1">
                <Input type="text" inputMode="decimal" value={form.price === 0 ? "" : form.price.toString()} onChange={e => {
                  const val = e.target.value;
                  if (val === "" || /^\d*\.?\d{0,2}$/.test(val)) {
                    setForm(f => ({ ...f, price: val === "" ? 0 : parseFloat(val) || 0 }));
                  }
                }} placeholder="0.00" className="h-8 text-xs flex-1" />
                <select value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))} className="h-8 px-2 text-xs bg-muted border border-border rounded-md">
                  {CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div>
            <Label className="text-xs">Description</Label>
            <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} className="text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs">Product Type</Label>
            <div className="flex gap-2 mt-1 flex-wrap">
              <TooltipProvider delayDuration={200}>
              {PRODUCT_TYPES.map(t => (
                <Tooltip key={t.value}>
                  <TooltipTrigger asChild>
                    <button onClick={() => setForm(f => ({ ...f, product_type: t.value }))}
                      className={cn("px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                        form.product_type === t.value ? "border-primary bg-primary/10 text-foreground" : "border-border bg-muted/30 text-muted-foreground hover:border-primary/30"
                      )}>
                      {t.icon} {t.label}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-[220px] text-xs">{t.tip}</TooltipContent>
                </Tooltip>
              ))}
              </TooltipProvider>
            </div>
          </div>
          <div>
            <Label className="text-xs">Video URL (YouTube/Vimeo embed)</Label>
            <Input value={form.video_url} onChange={e => setForm(f => ({ ...f, video_url: e.target.value }))} placeholder="https://youtube.com/embed/..." className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1.5"><Image className="w-3 h-3" /> Product Images</Label>
            <div className="flex gap-2 mt-1 flex-wrap">
              {form.image_urls.map((url, i) => (
                <div key={i} className="relative w-16 h-16 rounded-lg overflow-hidden border border-border group">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button onClick={() => removeImage(i)} className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <X className="w-4 h-4 text-white" />
                  </button>
                </div>
              ))}
              <label className={cn("w-16 h-16 rounded-lg border-2 border-dashed border-border flex items-center justify-center cursor-pointer hover:border-primary/50 transition-colors", uploadingImage && "opacity-50 pointer-events-none")}>
                {uploadingImage ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 text-muted-foreground" />}
                <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadImage(e.target.files[0])} />
              </label>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => saveProduct(false)} disabled={saving || !form.name.trim()} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} {editing ? "Update" : "Create"}
            </button>
            {!editing && (
              <button onClick={() => saveProduct(true)} disabled={saving || !form.name.trim()} className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-500 disabled:opacity-50 transition-colors">
                <Map className="w-3.5 h-3.5" /> Create & Go to Flow Map
              </button>
            )}
            <button onClick={cancel} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80 transition-colors">Cancel</button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {products.length === 0 && !adding && (
          <p className="text-center text-sm text-muted-foreground py-8">No products yet. Add your first product above.</p>
        )}
        {products.map(p => (
          <div key={p.id} className={cn("flex items-center gap-3 bg-card border border-border rounded-lg px-3 py-2.5 transition-colors", !p.is_active && "opacity-50")}>
            {p.image_urls?.[0] ? (
              <img src={p.image_urls[0]} alt="" className="w-10 h-10 rounded object-cover border border-border" />
            ) : (
              <div className="w-10 h-10 rounded bg-muted flex items-center justify-center text-lg">
                {(p as any).icon || PRODUCT_TYPES.find(t => t.value === p.product_type)?.icon || "📦"}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{p.name}</p>
              <p className="text-[10px] text-muted-foreground">{p.product_type} · ${p.price.toFixed(2)} {p.currency} {p.video_url && "· 🎬"}</p>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => toggleActive(p)} className={cn("px-2 py-1 rounded text-[10px] font-medium", p.is_active ? "bg-emerald-500/20 text-emerald-400" : "bg-muted text-muted-foreground")}>
                {p.is_active ? "Active" : "Inactive"}
              </button>
              <button onClick={() => startEdit(p)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
              <button onClick={() => deleteProduct(p.id)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        ))}
      </div>

      {/* AI Flow Map Generator */}
      {funnels.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-border">
          <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> AI Flow Map Generator
          </h4>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Select a funnel to generate a flow map for:</Label>
            <div className="flex flex-wrap gap-2">
              {funnels.map(f => (
                <button key={f.id} onClick={() => setAiGenFunnel(aiGenFunnel?.id === f.id ? null : { id: f.id, name: f.name })}
                  className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                    aiGenFunnel?.id === f.id ? "bg-purple-600 text-white border-purple-500" : "bg-muted border-border text-muted-foreground hover:border-purple-500/40"
                  )}>
                  <span>{f.icon || "🔗"}</span> {f.name}
                </button>
              ))}
            </div>
            {aiGenFunnel && (
              <AIFlowMapGenerator
                funnelId={aiGenFunnel.id}
                onCreated={(newFunnel) => { setAiGenFunnel(null); if (newFunnel) setFlowMapFunnel(newFunnel); else setFlowMapFunnel(aiGenFunnel); }}
              />
            )}
          </div>
        </div>
      )}

      {/* Flow Map Quick Access */}
      <div className="space-y-2 pt-2 border-t border-border">
        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <Map className="w-3.5 h-3.5" /> Funnel Flow Maps
        </h4>
        <div className="flex flex-wrap gap-2">
          {funnels.map(f => (
            <button
              key={f.id}
              onClick={() => setFlowMapFunnel({ id: f.id, name: f.name })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-600 text-white hover:bg-purple-500 border border-purple-500 transition-colors"
            >
              <span>{f.icon || "🔗"}</span> {f.name}
            </button>
          ))}
          {!creatingFunnel ? (
            <button
              onClick={() => setCreatingFunnel(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Funnel
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <input
                value={newFunnelName}
                onChange={e => setNewFunnelName(e.target.value)}
                placeholder="Funnel name..."
                className="h-7 px-2 text-xs bg-muted border border-border rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                onKeyDown={e => e.key === "Enter" && createFunnelFromCatalog()}
                autoFocus
              />
              <button onClick={createFunnelFromCatalog} disabled={!newFunnelName.trim()} className="px-2.5 py-1 text-xs font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50">Create</button>
              <button onClick={() => { setCreatingFunnel(false); setNewFunnelName(""); }} className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground">Cancel</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FunnelProductManager;
