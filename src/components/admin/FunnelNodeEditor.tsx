import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { X, Save, Loader2, Image, Video, Package, Lock, Unlock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import InlineEmojiButton from "./InlineEmojiButton";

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
  const [title, setTitle] = useState(node.title);
  const [nodeType, setNodeType] = useState(node.node_type);
  const [productId, setProductId] = useState(node.product_id || "");
  const [config, setConfig] = useState<any>(node.config || {});
  const [icon, setIcon] = useState(node.icon || "📦");
  const [locked, setLocked] = useState(node.locked || false);
  const [products, setProducts] = useState<FunnelProduct[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("funnel_products").select("*").eq("is_active", true).order("name")
      .then(({ data }) => setProducts((data as any[]) || []));
  }, []);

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

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-card border border-border rounded-xl w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-bold text-foreground">Edit Node</h3>
          <button onClick={onClose} className="p-1.5 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
        </div>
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
                <select value={productId} onChange={e => setProductId(e.target.value)}
                  className="w-full h-8 px-2 text-xs bg-muted border border-border rounded-md mt-1">
                  <option value="">— No product —</option>
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} (${p.price} {p.currency})</option>
                  ))}
                </select>
              </div>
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
                    className="h-8 px-2 text-xs bg-muted border border-border rounded-md">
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
            <Label className="text-xs">CTA Button Text</Label>
            <Input value={config.cta_text || ""} onChange={e => setConfig((c: any) => ({ ...c, cta_text: e.target.value }))}
              placeholder="Yes, I Want This!" className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs">Decline Button Text (for upsells/downsells)</Label>
            <Input value={config.decline_text || ""} onChange={e => setConfig((c: any) => ({ ...c, decline_text: e.target.value }))}
              placeholder="No thanks, skip this offer" className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs">Page Headline</Label>
            <Input value={config.headline || ""} onChange={e => setConfig((c: any) => ({ ...c, headline: e.target.value }))}
              className="h-8 text-xs mt-1" />
          </div>
          <div>
            <Label className="text-xs">Page Description</Label>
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
