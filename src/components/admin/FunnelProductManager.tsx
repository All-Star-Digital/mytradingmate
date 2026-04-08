import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, Edit2, Image, Package, Save, X, Loader2, Lock, Unlock, Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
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
  status: string;
  locked: boolean;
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

const STATUS_OPTIONS = [
  { value: "draft", label: "Draft", color: "bg-muted text-muted-foreground" },
  { value: "inactive", label: "Inactive", color: "bg-yellow-500/20 text-yellow-400" },
  { value: "active", label: "Active", color: "bg-emerald-500/20 text-emerald-400" },
];

const currencySymbol = (c: string) => ({ USD: "$", AUD: "A$", EUR: "€", GBP: "£" }[c] || "$");

const FunnelProductManager = () => {
  const { user } = useAuth();
  const [products, setProducts] = useState<FunnelProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FunnelProduct | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<FunnelProduct | null>(null);
  const [form, setForm] = useState({
    name: "", description: "", price: 0, currency: "USD",
    product_type: "digital", video_url: "", image_urls: [] as string[], icon: "📦",
    priceText: undefined as string | undefined,
    price_monthly: 0, price_quarterly: 0, price_yearly: 0,
    priceMonthlyText: undefined as string | undefined,
    priceQuarterlyText: undefined as string | undefined,
    priceYearlyText: undefined as string | undefined,
    status: "draft",
  });

  useEffect(() => { fetchProducts(); }, []);

  const fetchProducts = async () => {
    const { data } = await supabase.from("funnel_products").select("*").order("created_at", { ascending: false });
    setProducts((data as any[]) || []);
    setLoading(false);
  };

  const startEdit = (p: FunnelProduct) => {
    if (p.locked) { toast({ title: "Product is locked", variant: "destructive" }); return; }
    setEditing(p);
    setForm({
      name: p.name, description: p.description, price: p.price,
      currency: p.currency, product_type: p.product_type,
      video_url: p.video_url, image_urls: p.image_urls || [],
      icon: (p as any).icon || "📦", priceText: undefined,
      price_monthly: p.price_monthly || 0, price_quarterly: p.price_quarterly || 0, price_yearly: p.price_yearly || 0,
      priceMonthlyText: undefined, priceQuarterlyText: undefined, priceYearlyText: undefined,
      status: p.status || "draft",
    });
    setAdding(false);
  };

  const startAdd = () => {
    setAdding(true);
    setEditing(null);
    setForm({ name: "", description: "", price: 0, currency: "USD", product_type: "digital", video_url: "", image_urls: [], icon: "📦", priceText: undefined, price_monthly: 0, price_quarterly: 0, price_yearly: 0, priceMonthlyText: undefined, priceQuarterlyText: undefined, priceYearlyText: undefined, status: "draft" });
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
    const payload = {
      name: form.name, description: form.description, price: form.price,
      currency: form.currency, product_type: form.product_type,
      video_url: form.video_url, image_urls: form.image_urls as any, icon: form.icon,
      price_monthly: form.price_monthly, price_quarterly: form.price_quarterly, price_yearly: form.price_yearly,
      status: form.status,
    };
    if (editing) {
      await supabase.from("funnel_products").update(payload as any).eq("id", editing.id);
      toast({ title: "Product updated" });
    } else {
      await supabase.from("funnel_products").insert({ ...payload, created_by: user.id } as any);
      toast({ title: "Product created" });
    }
    setSaving(false);
    cancel();
    fetchProducts();
  };

  const deleteProduct = async (id: string) => {
    const p = products.find(x => x.id === id);
    if (p?.locked) { toast({ title: "Product is locked", variant: "destructive" }); return; }
    if (!confirm("Delete this product?")) return;
    await supabase.from("funnel_products").delete().eq("id", id);
    toast({ title: "Product deleted" });
    fetchProducts();
  };

  const toggleLock = async (p: FunnelProduct) => {
    await supabase.from("funnel_products").update({ locked: !p.locked } as any).eq("id", p.id);
    fetchProducts();
  };

  const changeStatus = async (p: FunnelProduct, newStatus: string) => {
    if (p.locked) { toast({ title: "Product is locked", variant: "destructive" }); return; }
    await supabase.from("funnel_products").update({ status: newStatus } as any).eq("id", p.id);
    fetchProducts();
  };

  if (loading) return <div className="flex items-center justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  const statusInfo = (s: string) => STATUS_OPTIONS.find(o => o.value === s) || STATUS_OPTIONS[0];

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
                {([["Monthly", "price_monthly", "priceMonthlyText"], ["Quarterly", "price_quarterly", "priceQuarterlyText"], ["Yearly", "price_yearly", "priceYearlyText"]] as const).map(([label, key, textKey]) => (
                  <div key={key}>
                    <span className="text-[10px] text-muted-foreground">{label}</span>
                    <Input type="text" inputMode="decimal" value={(form as any)[textKey] ?? ((form as any)[key] === 0 ? "" : (form as any)[key].toString())} onChange={e => {
                      const val = e.target.value;
                      if (val === "" || /^\d*\.?\d{0,2}$/.test(val)) {
                        setForm(f => ({ ...f, [textKey]: val, [key]: val === "" ? 0 : parseFloat(val) || 0 }));
                      }
                    }} onBlur={() => setForm(f => ({ ...f, [textKey]: undefined }))} placeholder="0.00" className="h-8 text-xs" />
                  </div>
                ))}
              </div>
            </div>
          )}
          <div>
            <Label className="text-xs">Description</Label>
            <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} rows={2} className="text-xs mt-1" />
          </div>
          <div className="grid grid-cols-2 gap-3">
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
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                <SelectTrigger className="h-8 text-xs mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(s => (
                    <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
        {products.map(p => {
          const si = statusInfo(p.status);
          return (
            <div key={p.id} className={cn("flex items-center gap-3 bg-card border border-border rounded-lg px-3 py-2.5 transition-colors", p.status !== "active" && "opacity-60")}>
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
                    ? ` · ${currencySymbol(p.currency)}${(p.price_monthly || 0).toFixed(2)}/mo · ${currencySymbol(p.currency)}${(p.price_quarterly || 0).toFixed(2)}/qtr · ${currencySymbol(p.currency)}${(p.price_yearly || 0).toFixed(2)}/yr`
                    : ` · ${currencySymbol(p.currency)}${p.price.toFixed(2)}`}
                  {" "}{p.currency} {p.video_url && "· 🎬"}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Select value={p.status || "draft"} onValueChange={v => changeStatus(p, v)} disabled={p.locked}>
                  <SelectTrigger className={cn("h-7 px-2 text-[10px] font-medium border-0 w-auto min-w-[80px]", si.color)}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(s => (
                      <SelectItem key={s.value} value={s.value} className="text-xs">{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button onClick={() => setPreviewProduct(p)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="Preview">
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => toggleLock(p)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title={p.locked ? "Unlock" : "Lock"}>
                  {p.locked ? <Lock className="w-3.5 h-3.5 text-yellow-500" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button onClick={() => startEdit(p)} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors" title="Edit"><Edit2 className="w-3.5 h-3.5" /></button>
                <button onClick={() => deleteProduct(p.id)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Preview Dialog */}
      <Dialog open={!!previewProduct} onOpenChange={() => setPreviewProduct(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="text-xl">{(previewProduct as any)?.icon || "📦"}</span>
              {previewProduct?.name}
              <Badge className={cn("text-[10px] ml-2", statusInfo(previewProduct?.status || "draft").color)}>
                {statusInfo(previewProduct?.status || "draft").label}
              </Badge>
              {previewProduct?.locked && <Lock className="w-3.5 h-3.5 text-yellow-500" />}
            </DialogTitle>
          </DialogHeader>
          {previewProduct && (
            <div className="space-y-4">
              {/* Images */}
              {previewProduct.image_urls?.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {previewProduct.image_urls.map((url, i) => (
                    <img key={i} src={url} alt="" className="w-28 h-28 rounded-lg object-cover border border-border flex-shrink-0" />
                  ))}
                </div>
              )}
              {/* Video */}
              {previewProduct.video_url && (
                <div className="aspect-video rounded-lg overflow-hidden border border-border">
                  <iframe src={previewProduct.video_url} className="w-full h-full" allowFullScreen title="Product video" />
                </div>
              )}
              {/* Details */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-xs">{PRODUCT_TYPES.find(t => t.value === previewProduct.product_type)?.icon} {PRODUCT_TYPES.find(t => t.value === previewProduct.product_type)?.label}</Badge>
                  <Badge variant="secondary" className="text-xs">{previewProduct.currency}</Badge>
                </div>
                {previewProduct.description && (
                  <p className="text-sm text-muted-foreground">{previewProduct.description}</p>
                )}
                <div className="bg-muted/30 rounded-lg p-3 space-y-1">
                  {previewProduct.product_type === "subscription" ? (
                    <>
                      {previewProduct.price > 0 && <p className="text-sm"><span className="text-muted-foreground">Base:</span> <span className="font-semibold">{currencySymbol(previewProduct.currency)}{previewProduct.price.toFixed(2)}</span></p>}
                      {(previewProduct.price_monthly || 0) > 0 && <p className="text-sm"><span className="text-muted-foreground">Monthly:</span> <span className="font-semibold">{currencySymbol(previewProduct.currency)}{previewProduct.price_monthly.toFixed(2)}</span></p>}
                      {(previewProduct.price_quarterly || 0) > 0 && <p className="text-sm"><span className="text-muted-foreground">Quarterly:</span> <span className="font-semibold">{currencySymbol(previewProduct.currency)}{previewProduct.price_quarterly.toFixed(2)}</span></p>}
                      {(previewProduct.price_yearly || 0) > 0 && <p className="text-sm"><span className="text-muted-foreground">Yearly:</span> <span className="font-semibold">{currencySymbol(previewProduct.currency)}{previewProduct.price_yearly.toFixed(2)}</span></p>}
                    </>
                  ) : (
                    <p className="text-lg font-bold">{currencySymbol(previewProduct.currency)}{previewProduct.price.toFixed(2)} <span className="text-xs font-normal text-muted-foreground">{previewProduct.currency}</span></p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FunnelProductManager;
