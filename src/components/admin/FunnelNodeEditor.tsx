import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { X, Save, Loader2, Video, Package, Lock, Unlock, Eye, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import InlineEmojiButton from "./InlineEmojiButton";
import { useAuth } from "@/hooks/useAuth";

interface FlowNode {
  id: string;
  funnel_id: string;
  node_type: string;
  title: string;
  position_x: number;
  position_y: number;
  config: any;
  product_id: string | null;
  sort_order: number;
  icon: string;
  locked: boolean;
}

interface FunnelProduct {
  id: string;
  name: string;
  price: number;
  currency: string;
  product_type: string;
  image_urls: string[];
  video_url: string;
  status: string;
}

interface Props {
  node: FlowNode;
  onClose: () => void;
  onSave: () => void;
}

const NODE_TYPES = [
  { value: "landing", label: "Landing Page", icon: "🏠", color: "bg-blue-500/20 text-blue-400" },
  { value: "checkout", label: "Checkout", icon: "💳", color: "bg-emerald-500/20 text-emerald-400" },
  { value: "upsell", label: "Upsell", icon: "⬆️", color: "bg-purple-500/20 text-purple-400" },
  { value: "downsell", label: "Downsell", icon: "⬇️", color: "bg-orange-500/20 text-orange-400" },
  { value: "oto", label: "One Time Offer", icon: "⚡", color: "bg-yellow-500/20 text-yellow-400" },
  { value: "thankyou", label: "Thank You", icon: "🎉", color: "bg-pink-500/20 text-pink-400" },
];

const FunnelNodeEditor = ({ node, onClose, onSave }: Props) => {
  const { user } = useAuth();
  const [title, setTitle] = useState(node.title);
  const [nodeType, setNodeType] = useState(node.node_type);
  const [productId, setProductId] = useState(node.product_id || "");
  const [config, setConfig] = useState<any>(node.config || {});
  const [icon, setIcon] = useState(node.icon || "📦");
  const [locked, setLocked] = useState(node.locked || false);
  const [products, setProducts] = useState<FunnelProduct[]>([]);
  const [saving, setSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showCreateProduct, setShowCreateProduct] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", price: "", currency: "USD", product_type: "one_time" });
  const [creatingProduct, setCreatingProduct] = useState(false);

  const fetchProducts = () => {
    supabase.from("funnel_products").select("*").order("name")
      .then(({ data }) => setProducts((data as any[]) || []));
  };

  useEffect(() => { fetchProducts(); }, []);

  const selectedProduct = products.find(p => p.id === productId);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.from("funnel_flow_nodes").update({
      title, node_type: nodeType, product_id: productId || null, config, icon, locked,
    } as any).eq("id", node.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Node updated" });
      onSave();
    }
    setSaving(false);
  };

  const createProduct = async () => {
    if (!newProduct.name || !newProduct.price || !user) return;
    setCreatingProduct(true);
    const { data, error } = await supabase.from("funnel_products").insert({
      name: newProduct.name,
      price: parseFloat(newProduct.price) || 0,
      currency: newProduct.currency,
      product_type: newProduct.product_type,
      created_by: user.id,
      status: "draft",
    } as any).select().single();
    if (error) {
      toast({ title: "Error creating product", description: error.message, variant: "destructive" });
    } else if (data) {
      toast({ title: "Product created" });
      setProductId((data as any).id);
      setShowCreateProduct(false);
      setNewProduct({ name: "", price: "", currency: "USD", product_type: "one_time" });
      fetchProducts();
    }
    setCreatingProduct(false);
  };

  const hasContent = !!(title && (config.headline || config.body || config.cta_text || productId));

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-xl w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-bold text-foreground">Edit Node</h3>
          <div className="flex items-center gap-2">
            {hasContent && (
              <button onClick={() => setShowPreview(!showPreview)}
                className={cn("flex items-center gap-1 px-2 py-1 rounded-lg text-xs border transition-all",
                  showPreview ? "bg-primary/10 border-primary/30 text-primary" : "border-border text-muted-foreground hover:text-foreground"
                )}>
                <Eye className="w-3 h-3" /> Preview
              </button>
            )}
            <button onClick={onClose} className="p-1.5 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
          </div>
        </div>

        {showPreview && (
          <div className="border-b border-border bg-muted/20 p-4">
            <div className="bg-card border border-border rounded-xl p-5 max-w-sm mx-auto space-y-3 shadow-lg">
              <div className="text-center">
                <span className="text-2xl">{icon}</span>
                <h2 className="font-bold text-foreground text-lg mt-1">{config.headline || title}</h2>
                {config.body && <p className="text-xs text-muted-foreground mt-1">{config.body}</p>}
              </div>
              {selectedProduct && (
                <div className="border border-border rounded-lg p-3 flex items-center gap-3">
                  {selectedProduct.image_urls?.[0] && (
                    <img src={selectedProduct.image_urls[0]} alt="" className="w-12 h-12 rounded object-cover border border-border" />
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-foreground">{selectedProduct.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {config.price_override ? `$${config.price_override}` : `$${selectedProduct.price}`} {config.currency_override || selectedProduct.currency}
                    </p>
                  </div>
                </div>
              )}
              {config.cta_text && (
                <button className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold">
                  {config.cta_text}
                </button>
              )}
              {config.decline_text && (nodeType === "upsell" || nodeType === "downsell" || nodeType === "oto") && (
                <button className="w-full py-1.5 text-muted-foreground text-xs underline">
                  {config.decline_text}
                </button>
              )}
              {config.one_click_enabled && (
                <p className="text-[10px] text-center text-emerald-400">⚡ 1-Click Purchase enabled</p>
              )}
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2">Preview — actual page may vary</p>
          </div>
        )}

        <div className="p-5 space-y-4">
          <div>
            <Label className="text-xs">Title & Icon</Label>
            <div className="flex gap-2 mt-1 items-center">
              <InlineEmojiButton onInsert={(emoji) => setIcon(emoji)} />
              <span className="text-lg w-6 text-center">{icon}</span>
              <Input value={title} onChange={e => setTitle(e.target.value)} className="h-8 text-xs flex-1" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLocked(!locked)}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                locked ? "bg-amber-500/10 border-amber-500/40 text-amber-400" : "bg-muted border-border text-muted-foreground hover:text-foreground"
              )}>
              {locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              {locked ? "Locked" : "Unlocked"}
            </button>
            <span className="text-[10px] text-muted-foreground">Locked nodes can't be dragged or deleted</span>
          </div>
          <div>
            <Label className="text-xs">Node Type</Label>
            <div className="flex gap-2 mt-1 flex-wrap">
              {NODE_TYPES.map(t => (
                <button key={t.value} onClick={() => setNodeType(t.value)}
                  className={cn("px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                    nodeType === t.value ? `border-primary ${t.color}` : "border-border bg-muted/30 text-muted-foreground hover:border-primary/30"
                  )}>
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
          </div>

          {(nodeType === "checkout" || nodeType === "upsell" || nodeType === "downsell" || nodeType === "oto") && (
            <>
              <div>
                <Label className="text-xs flex items-center gap-1.5"><Package className="w-3 h-3" /> Link Product</Label>
                <div className="flex gap-2 mt-1">
                  <select value={productId} onChange={e => setProductId(e.target.value)}
                    className="flex-1 h-8 px-2 text-xs bg-muted border border-border rounded-md text-foreground">
                    <option value="">— No product —</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (${p.price} {p.currency}){p.status !== "active" ? ` [${p.status}]` : ""}</option>
                    ))}
                  </select>
                  <button onClick={() => setShowCreateProduct(!showCreateProduct)}
                    className="flex items-center gap-1 px-2 py-1 bg-primary text-primary-foreground rounded-md text-xs hover:bg-primary/90 transition-colors">
                    <Plus className="w-3 h-3" /> New
                  </button>
                </div>
              </div>

              {showCreateProduct && (
                <div className="bg-muted/30 border border-border rounded-lg p-3 space-y-2">
                  <p className="text-xs font-semibold text-foreground">Quick Create Product</p>
                  <Input value={newProduct.name} onChange={e => setNewProduct(p => ({ ...p, name: e.target.value }))}
                    placeholder="Product name" className="h-8 text-xs" />
                  <div className="flex gap-2">
                    <Input type="number" step="0.01" value={newProduct.price} onChange={e => setNewProduct(p => ({ ...p, price: e.target.value }))}
                      placeholder="Price" className="h-8 text-xs flex-1" />
                    <select value={newProduct.currency} onChange={e => setNewProduct(p => ({ ...p, currency: e.target.value }))}
                      className="h-8 px-2 text-xs bg-muted border border-border rounded-md text-foreground">
                      <option value="USD">USD</option><option value="AUD">AUD</option><option value="EUR">EUR</option><option value="GBP">GBP</option>
                    </select>
                  </div>
                  <select value={newProduct.product_type} onChange={e => setNewProduct(p => ({ ...p, product_type: e.target.value }))}
                    className="w-full h-8 px-2 text-xs bg-muted border border-border rounded-md text-foreground">
                    <option value="one_time">One Time</option><option value="subscription">Subscription</option>
                    <option value="bundle">Bundle</option><option value="custom">Custom Offer</option>
                  </select>
                  <div className="flex gap-2">
                    <button onClick={createProduct} disabled={creatingProduct || !newProduct.name || !newProduct.price}
                      className="flex items-center gap-1 px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-xs font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
                      {creatingProduct ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />} Create & Link
                    </button>
                    <button onClick={() => setShowCreateProduct(false)} className="px-3 py-1.5 bg-muted text-muted-foreground rounded-md text-xs">Cancel</button>
                  </div>
                </div>
              )}

              {selectedProduct && (
                <div className="bg-muted/30 border border-border rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    {selectedProduct.image_urls?.[0] && (
                      <img src={selectedProduct.image_urls[0]} alt="" className="w-10 h-10 rounded object-cover border border-border" />
                    )}
                    <div>
                      <p className="text-xs font-semibold text-foreground">{selectedProduct.name}</p>
                      <p className="text-[10px] text-muted-foreground">${selectedProduct.price} {selectedProduct.currency}</p>
                    </div>
                  </div>
                  {selectedProduct.video_url && (
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1"><Video className="w-3 h-3" /> Video attached</p>
                  )}
                  {(selectedProduct.image_urls?.length || 0) > 1 && (
                    <div className="flex gap-1">
                      {selectedProduct.image_urls.slice(0, 4).map((url, i) => (
                        <img key={i} src={url} alt="" className="w-8 h-8 rounded object-cover border border-border" />
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div>
                <Label className="text-xs">Custom Price Override (leave 0 to use product price)</Label>
                <div className="flex gap-2 mt-1">
                  <Input type="number" value={config.price_override || 0}
                    onChange={e => setConfig((c: any) => ({ ...c, price_override: parseFloat(e.target.value) || 0 }))}
                    className="h-8 text-xs flex-1" />
                  <select value={config.currency_override || "USD"}
                    onChange={e => setConfig((c: any) => ({ ...c, currency_override: e.target.value }))}
                    className="h-8 px-2 text-xs bg-muted border border-border rounded-md text-foreground">
                    <option value="USD">USD</option><option value="AUD">AUD</option><option value="EUR">EUR</option><option value="GBP">GBP</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {nodeType === "oto" && (
            <div>
              <Label className="text-xs">OTO Timer (minutes, 0 = no timer)</Label>
              <Input type="number" value={config.oto_timer_minutes || 0}
                onChange={e => setConfig((c: any) => ({ ...c, oto_timer_minutes: parseInt(e.target.value) || 0 }))}
                className="h-8 text-xs mt-1" />
            </div>
          )}

          <div>
            <Label className="text-xs flex items-center gap-1.5">CTA Button Text <InlineEmojiButton onInsert={(emoji) => setConfig((c: any) => ({ ...c, cta_text: (c.cta_text || "") + emoji }))} /></Label>
            <Input value={config.cta_text || ""} onChange={e => setConfig((c: any) => ({ ...c, cta_text: e.target.value }))}
              placeholder="Yes, I Want This!" className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1.5">Decline Button Text <InlineEmojiButton onInsert={(emoji) => setConfig((c: any) => ({ ...c, decline_text: (c.decline_text || "") + emoji }))} /></Label>
            <Input value={config.decline_text || ""} onChange={e => setConfig((c: any) => ({ ...c, decline_text: e.target.value }))}
              placeholder="No thanks, skip this offer" className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1.5">Page Headline <InlineEmojiButton onInsert={(emoji) => setConfig((c: any) => ({ ...c, headline: (c.headline || "") + emoji }))} /></Label>
            <Input value={config.headline || ""} onChange={e => setConfig((c: any) => ({ ...c, headline: e.target.value }))}
              className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1.5">Page Description <InlineEmojiButton onInsert={(emoji) => setConfig((c: any) => ({ ...c, body: (c.body || "") + emoji }))} /></Label>
            <Textarea value={config.body || ""} onChange={e => setConfig((c: any) => ({ ...c, body: e.target.value }))}
              rows={3} className="text-xs mt-1" />
          </div>
          <div className="flex items-center gap-2 pt-2">
            <label className="flex items-center gap-2 text-xs text-foreground">
              <input type="checkbox" checked={config.one_click_enabled || false}
                onChange={e => setConfig((c: any) => ({ ...c, one_click_enabled: e.target.checked }))}
                className="rounded" />
              1-Click Purchase (no re-entry of details)
            </label>
          </div>
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-border">
          <button onClick={save} disabled={saving} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Save
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80 transition-colors">Cancel</button>
        </div>
      </div>
    </div>
  );
};

export default FunnelNodeEditor;