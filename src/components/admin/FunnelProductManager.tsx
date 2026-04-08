import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, Edit2, Image, Package, Save, X, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import InlineEmojiButton from "./InlineEmojiButton";

interface FunnelProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  price_monthly: number;
  price_quarterly: number;
  price_yearly: number;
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
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FunnelProduct | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [form, setForm] = useState({
    name: "", description: "", price: 0, currency: "USD",
    product_type: "digital", video_url: "", image_urls: [] as string[], icon: "📦",
    priceText: undefined as string | undefined,
    price_monthly: 0, price_quarterly: 0, price_yearly: 0,
    priceMonthlyText: undefined as string | undefined,
    priceQuarterlyText: undefined as string | undefined,
    priceYearlyText: undefined as string | undefined,
  });

  useEffect(() => { fetchProducts(); }, []);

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
      icon: (p as any).icon || "📦", priceText: undefined,
      price_monthly: p.price_monthly || 0, price_quarterly: p.price_quarterly || 0, price_yearly: p.price_yearly || 0,
      priceMonthlyText: undefined, priceQuarterlyText: undefined, priceYearlyText: undefined,
    });
    setAdding(false);
  };

  const startAdd = () => {
    setAdding(true);
    setEditing(null);
    setForm({ name: "", description: "", price: 0, currency: "USD", product_type: "digital", video_url: "", image_urls: [], icon: "📦", priceText: undefined, price_monthly: 0, price_quarterly: 0, price_yearly: 0, priceMonthlyText: undefined, priceQuarterlyText: undefined, priceYearlyText: undefined });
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

  const saveProduct = async () => {
    if (!form.name.trim() || !user) return;
    setSaving(true);
    if (editing) {
      await supabase.from("funnel_products").update({
        name: form.name, description: form.description, price: form.price,
        currency: form.currency, product_type: form.product_type,
        video_url: form.video_url, image_urls: form.image_urls as any, icon: form.icon,
        price_monthly: form.price_monthly, price_quarterly: form.price_quarterly, price_yearly: form.price_yearly,
      } as any).eq("id", editing.id);
      toast({ title: "Product updated" });
    } else {
      await supabase.from("funnel_products").insert({
        created_by: user.id, name: form.name, description: form.description,
        price: form.price, currency: form.currency, product_type: form.product_type,
        video_url: form.video_url, image_urls: form.image_urls as any, icon: form.icon,
        price_monthly: form.price_monthly, price_quarterly: form.price_quarterly, price_yearly: form.price_yearly,
      } as any);
      toast({ title: "Product created" });
    }
    setSaving(false);
    cancel();
    fetchProducts();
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
              <Label className="text-xs">{form.product_type === "subscription" ? "Base Price" : "Price"}</Label>
              <div className="flex gap-2 mt-1">
                <Input type="text" inputMode="decimal" value={form.priceText ?? (form.price === 0 ? "" : form.price.toString())} onChange={e => {
                  const val = e.target.value;
                  if (val === "" || /^\d*\.?\d{0,2}$/.test(val)) {
                    setForm(f => ({ ...f, priceText: val, price: val === "" ? 0 : parseFloat(val) || 0 }));
                  }
                }} onBlur={() => setForm(f => ({ ...f, priceText: undefined }))} placeholder="0.00" className="h-8 text-xs flex-1" />
                <select value={form.currency} onChange={e => setForm(f => ({ ...f, currency: e.target.value }))} className="h-8 px-2 text-xs bg-muted border border-border rounded-md">
                  {CURRENCIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>
            </div>
          </div>
          {form.product_type === "subscription" && (
            <div>
              <Label className="text-xs">Subscription Pricing</Label>
              <div className="grid grid-cols-3 gap-3 mt-1">
                <div>
                  <span className="text-[10px] text-muted-foreground">Monthly</span>
                  <Input type="text" inputMode="decimal" value={form.priceMonthlyText ?? (form.price_monthly === 0 ? "" : form.price_monthly.toString())} onChange={e => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d{0,2}$/.test(val)) {
                      setForm(f => ({ ...f, priceMonthlyText: val, price_monthly: val === "" ? 0 : parseFloat(val) || 0 }));
                    }
                  }} onBlur={() => setForm(f => ({ ...f, priceMonthlyText: undefined }))} placeholder="0.00" className="h-8 text-xs" />
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Quarterly</span>
                  <Input type="text" inputMode="decimal" value={form.priceQuarterlyText ?? (form.price_quarterly === 0 ? "" : form.price_quarterly.toString())} onChange={e => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d{0,2}$/.test(val)) {
                      setForm(f => ({ ...f, priceQuarterlyText: val, price_quarterly: val === "" ? 0 : parseFloat(val) || 0 }));
                    }
                  }} onBlur={() => setForm(f => ({ ...f, priceQuarterlyText: undefined }))} placeholder="0.00" className="h-8 text-xs" />
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Yearly</span>
                  <Input type="text" inputMode="decimal" value={form.priceYearlyText ?? (form.price_yearly === 0 ? "" : form.price_yearly.toString())} onChange={e => {
                    const val = e.target.value;
                    if (val === "" || /^\d*\.?\d{0,2}$/.test(val)) {
                      setForm(f => ({ ...f, priceYearlyText: val, price_yearly: val === "" ? 0 : parseFloat(val) || 0 }));
                    }
                  }} onBlur={() => setForm(f => ({ ...f, priceYearlyText: undefined }))} placeholder="0.00" className="h-8 text-xs" />
                </div>
              </div>
            </div>
          )}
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
            <button onClick={() => saveProduct()} disabled={saving || !form.name.trim()} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} {editing ? "Update" : "Create"}
            </button>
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
              <p className="text-[10px] text-muted-foreground">
                {p.product_type}
                {p.product_type === "subscription" && (p.price_monthly || p.price_quarterly || p.price_yearly)
                  ? ` · $${(p.price_monthly || 0).toFixed(2)}/mo · $${(p.price_quarterly || 0).toFixed(2)}/qtr · $${(p.price_yearly || 0).toFixed(2)}/yr`
                  : ` · $${p.price.toFixed(2)}`}
                {" "}{p.currency} {p.video_url && "· 🎬"}
              </p>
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
    </div>
  );
};

export default FunnelProductManager;
