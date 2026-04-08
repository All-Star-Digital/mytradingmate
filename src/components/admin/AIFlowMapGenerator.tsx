import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Sparkles, Loader2, Wand2, Check, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useAdminTones } from "@/hooks/useAdminTones";
import ToneManager from "@/components/admin/ToneManager";
import type { FunnelContext } from "@/components/admin/AIFunnelGenerator";

interface GeneratedNode {
  node_type: string;
  title: string;
  position_x: number;
  position_y: number;
  icon: string;
  config: {
    headline?: string;
    body?: string;
    cta_text?: string;
    decline_text?: string;
    one_click_enabled?: boolean;
    oto_timer_minutes?: number;
  };
}

interface GeneratedEdge {
  source_index: number;
  target_index: number;
  edge_type: string;
}

interface GeneratedFlow {
  nodes: GeneratedNode[];
  edges: GeneratedEdge[];
  summary: string;
}

interface Props {
  funnelId?: string;
  onCreated: (newFunnel?: { id: string; name: string }) => void;
  funnelContext?: FunnelContext | null;
  autoGenerate?: boolean;
}

const FLOW_TEMPLATES = [
  { value: "simple", label: "Simple Sales", desc: "Landing → Checkout → Thank You" },
  { value: "upsell", label: "With Upsell", desc: "Landing → Checkout → Upsell → Thank You" },
  { value: "full", label: "Full Funnel", desc: "Landing → Checkout → Upsell → Downsell → OTO → Thank You" },
  { value: "custom", label: "Custom", desc: "Describe exactly what you need" },
];

const AIFlowMapGenerator = ({ funnelId, onCreated, funnelContext, autoGenerate }: Props) => {
  const { user } = useAuth();
  const { tones, addTone, updateTone, deleteTone } = useAdminTones();
  const [step, setStep] = useState<"template" | "describe" | "preview">("template");
  const [selectedTemplate, setSelectedTemplate] = useState("");
  const [instructions, setInstructions] = useState("");
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState<GeneratedFlow | null>(null);
  const [saving, setSaving] = useState(false);
  const [flowName, setFlowName] = useState("");
  const [tone, setTone] = useState("professional");
  const [autoGenerating, setAutoGenerating] = useState(false);

  // Pre-fill from funnel context
  useEffect(() => {
    if (funnelContext) {
      setFlowName(funnelContext.description ? funnelContext.description.slice(0, 100) : "");
      if (funnelContext.tones.length > 0) setTone(funnelContext.tones[0]);
      const pageDesc = funnelContext.pages.map(p => `${p.template}: "${p.title}"${p.headline ? ` - ${p.headline}` : ""}`).join(", ");
      setInstructions(funnelContext.instructions + (pageDesc ? `\n\nFunnel pages: ${pageDesc}` : ""));
    }
  }, [funnelContext]);

  // Auto-generate flow map when triggered from funnel list
  const [didAutoGenerate, setDidAutoGenerate] = useState(false);
  useEffect(() => {
    if (autoGenerate && funnelContext && !didAutoGenerate && !autoGenerating && !generating && !preview) {
      setDidAutoGenerate(true);
      autoGenerateFromContext();
    }
  }, [autoGenerate, funnelContext, didAutoGenerate]);

  const NODE_ICONS: Record<string, string> = {
    landing: "🏠", checkout: "💳", upsell: "⬆️", downsell: "⬇️", oto: "⚡", thankyou: "🎉",
  };

  const generateFromTemplate = (template: string) => {
    const templates: Record<string, GeneratedFlow> = {
      simple: {
        summary: "Simple sales funnel: Landing → Checkout → Thank You",
        nodes: [
          { node_type: "landing", title: "Landing Page", position_x: 100, position_y: 200, icon: "🏠", config: { headline: "Welcome", cta_text: "Get Started", decline_text: "" } },
          { node_type: "checkout", title: "Checkout", position_x: 350, position_y: 200, icon: "💳", config: { headline: "Complete Your Purchase", cta_text: "Buy Now", decline_text: "" } },
          { node_type: "thankyou", title: "Thank You", position_x: 600, position_y: 200, icon: "🎉", config: { headline: "Thank You!", cta_text: "Continue", decline_text: "" } },
        ],
        edges: [
          { source_index: 0, target_index: 1, edge_type: "accept" },
          { source_index: 1, target_index: 2, edge_type: "accept" },
        ],
      },
      upsell: {
        summary: "Sales funnel with upsell: Landing → Checkout → Upsell → Thank You",
        nodes: [
          { node_type: "landing", title: "Landing Page", position_x: 100, position_y: 200, icon: "🏠", config: { headline: "Welcome", cta_text: "Get Started", decline_text: "" } },
          { node_type: "checkout", title: "Checkout", position_x: 320, position_y: 200, icon: "💳", config: { headline: "Complete Your Purchase", cta_text: "Buy Now", decline_text: "" } },
          { node_type: "upsell", title: "Special Upgrade", position_x: 540, position_y: 150, icon: "⬆️", config: { headline: "Unlock Premium!", cta_text: "Yes, Upgrade Me!", decline_text: "No thanks", one_click_enabled: true } },
          { node_type: "thankyou", title: "Thank You", position_x: 760, position_y: 200, icon: "🎉", config: { headline: "Thank You!", cta_text: "Continue", decline_text: "" } },
        ],
        edges: [
          { source_index: 0, target_index: 1, edge_type: "accept" },
          { source_index: 1, target_index: 2, edge_type: "accept" },
          { source_index: 2, target_index: 3, edge_type: "accept" },
          { source_index: 2, target_index: 3, edge_type: "decline" },
        ],
      },
      full: {
        summary: "Full funnel: Landing → Checkout → Upsell → Downsell → OTO → Thank You",
        nodes: [
          { node_type: "landing", title: "Landing Page", position_x: 50, position_y: 200, icon: "🏠", config: { headline: "Welcome", cta_text: "Get Started", decline_text: "" } },
          { node_type: "checkout", title: "Checkout", position_x: 250, position_y: 200, icon: "💳", config: { headline: "Complete Purchase", cta_text: "Buy Now", decline_text: "" } },
          { node_type: "upsell", title: "Premium Upgrade", position_x: 450, position_y: 120, icon: "⬆️", config: { headline: "Go Premium!", cta_text: "Yes, Upgrade!", decline_text: "No thanks", one_click_enabled: true } },
          { node_type: "downsell", title: "Lite Option", position_x: 450, position_y: 300, icon: "⬇️", config: { headline: "How About This?", cta_text: "Yes, I'll Take It", decline_text: "Skip", one_click_enabled: true } },
          { node_type: "oto", title: "One-Time Bonus", position_x: 650, position_y: 200, icon: "⚡", config: { headline: "Exclusive Bonus!", cta_text: "Add This Now!", decline_text: "No thanks", one_click_enabled: true, oto_timer_minutes: 15 } },
          { node_type: "thankyou", title: "Thank You", position_x: 850, position_y: 200, icon: "🎉", config: { headline: "You're All Set!", cta_text: "Go to Dashboard", decline_text: "" } },
        ],
        edges: [
          { source_index: 0, target_index: 1, edge_type: "accept" },
          { source_index: 1, target_index: 2, edge_type: "accept" },
          { source_index: 2, target_index: 4, edge_type: "accept" },
          { source_index: 2, target_index: 3, edge_type: "decline" },
          { source_index: 3, target_index: 4, edge_type: "accept" },
          { source_index: 3, target_index: 5, edge_type: "decline" },
          { source_index: 4, target_index: 5, edge_type: "accept" },
          { source_index: 4, target_index: 5, edge_type: "decline" },
        ],
      },
    };
    return templates[template] || null;
  };

  const handleTemplateSelect = (template: string) => {
    setSelectedTemplate(template);
    if (template === "custom") {
      setStep("describe");
    } else {
      const flow = generateFromTemplate(template);
      if (flow) {
        setPreview(flow);
        setStep("preview");
      }
    }
  };

  const generateCustom = async () => {
    if (!instructions.trim()) return;
    setGenerating(true);
    setPreview(null);

    try {
      const { data, error } = await supabase.functions.invoke("generate-funnel", {
        body: {
          instructions: `Generate a flow map with nodes and edges for a funnel. Return JSON with: nodes (array of {node_type, title, position_x, position_y, icon, config: {headline, body, cta_text, decline_text, one_click_enabled}}), edges (array of {source_index, target_index, edge_type}), summary. Node types: landing, checkout, upsell, downsell, oto, thankyou. Edge types: accept, decline. Position nodes horizontally spaced 220px apart. User request: ${instructions.trim()}`,
          tone,
          referenceUrls: [],
        },
      });

      if (error || data?.error) {
        toast({ title: "Error", description: error?.message || data?.error || "Failed", variant: "destructive" });
        setGenerating(false);
        return;
      }

      // Try to parse AI response into our flow format
      if (data?.pages) {
        // Convert funnel generator format to flow format
        const nodes: GeneratedNode[] = data.pages.map((p: any, i: number) => ({
          node_type: p.template === "hero" ? "landing" : p.template === "checkout" ? "checkout" : p.template === "upsell" ? "upsell" : p.template === "downsell" ? "downsell" : p.template === "oto" ? "oto" : p.template === "thankyou" ? "thankyou" : "landing",
          title: p.title,
          position_x: 100 + i * 220,
          position_y: 200,
          icon: NODE_ICONS[p.template] || "📦",
          config: { headline: p.headline, body: p.body || p.subheadline, cta_text: p.cta_text, decline_text: "No thanks", one_click_enabled: i > 1 },
        }));
        const edges: GeneratedEdge[] = [];
        for (let i = 0; i < nodes.length - 1; i++) {
          edges.push({ source_index: i, target_index: i + 1, edge_type: "accept" });
        }
        setPreview({ nodes, edges, summary: data.funnel_description || "AI-generated flow" });
      } else if (data?.nodes) {
        setPreview(data as GeneratedFlow);
      }
      setStep("preview");
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setGenerating(false);
  };

  const autoGenerateFromContext = async () => {
    if (!funnelContext) return;
    setAutoGenerating(true);
    setPreview(null);
    if (!flowName.trim()) setFlowName(funnelContext.description?.slice(0, 100) || "Auto Flow");

    try {
      const pageDesc = funnelContext.pages.map(p => `${p.template}: "${p.title}"${p.headline ? ` - ${p.headline}` : ""}`).join(", ");
      const autoInstructions = `Generate a flow map for this funnel. Original prompt: ${funnelContext.instructions}. Pages: ${pageDesc}`;

      const { data, error } = await supabase.functions.invoke("generate-funnel", {
        body: {
          instructions: autoInstructions,
          tone: funnelContext.tones.join(", "),
          referenceUrls: funnelContext.referenceUrls || [],
        },
      });

      if (error || data?.error) {
        // Fallback: auto-map pages to flow nodes
        const nodes: GeneratedNode[] = funnelContext.pages.map((p, i) => ({
          node_type: p.template === "hero" || p.template === "hero-cta" ? "landing" : p.template === "checkout" ? "checkout" : p.template === "upsell" ? "upsell" : p.template === "downsell" ? "downsell" : p.template === "oto" ? "oto" : p.template === "thankyou" ? "thankyou" : i === 0 ? "landing" : i === funnelContext.pages.length - 1 ? "thankyou" : "upsell",
          title: p.title,
          position_x: 100 + i * 220,
          position_y: 200,
          icon: NODE_ICONS[p.template] || (i === 0 ? "🏠" : i === funnelContext.pages.length - 1 ? "🎉" : "📦"),
          config: { headline: p.headline || p.title, body: p.body || "", cta_text: p.cta_text || "Continue", decline_text: i > 1 ? "No thanks" : "" },
        }));
        const edges: GeneratedEdge[] = [];
        for (let i = 0; i < nodes.length - 1; i++) {
          edges.push({ source_index: i, target_index: i + 1, edge_type: "accept" });
        }
        setPreview({ nodes, edges, summary: `Auto-generated from funnel: ${funnelContext.description}` });
        setStep("preview");
        setAutoGenerating(false);
        return;
      }

      if (data?.pages) {
        const nodes: GeneratedNode[] = data.pages.map((p: any, i: number) => ({
          node_type: p.template === "hero" ? "landing" : p.template === "checkout" ? "checkout" : p.template === "upsell" ? "upsell" : p.template === "downsell" ? "downsell" : p.template === "oto" ? "oto" : p.template === "thankyou" ? "thankyou" : "landing",
          title: p.title,
          position_x: 100 + i * 220,
          position_y: 200,
          icon: NODE_ICONS[p.template] || "📦",
          config: { headline: p.headline, body: p.body || p.subheadline, cta_text: p.cta_text, decline_text: "No thanks", one_click_enabled: i > 1 },
        }));
        const edges: GeneratedEdge[] = [];
        for (let i = 0; i < nodes.length - 1; i++) {
          edges.push({ source_index: i, target_index: i + 1, edge_type: "accept" });
        }
        setPreview({ nodes, edges, summary: data.funnel_description || "AI-generated flow from funnel context" });
      } else if (data?.nodes) {
        setPreview(data as GeneratedFlow);
      }
      setStep("preview");
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setAutoGenerating(false);
  };


  const saveFlow = async () => {
    if (!preview || !user) return;
    if (!flowName.trim()) {
      toast({ title: "Please enter a flow name", variant: "destructive" });
      return;
    }
    setSaving(true);

    try {
      let targetFunnelId = funnelId;

      // Always create a new funnel for the flow
      const { data: newFunnel, error: funnelError } = await supabase.from("funnels").insert({
        name: flowName.trim(),
        created_by: user.id,
        status: "draft",
        description: preview.summary || "",
      } as any).select("id, name").single();

      if (funnelError) throw funnelError;
      targetFunnelId = (newFunnel as any).id;

      const insertedNodeIds: string[] = [];
      for (let i = 0; i < preview.nodes.length; i++) {
        const n = preview.nodes[i];
        const { data, error } = await supabase.from("funnel_flow_nodes").insert({
          funnel_id: targetFunnelId,
          node_type: n.node_type,
          title: n.title,
          position_x: n.position_x,
          position_y: n.position_y,
          sort_order: i,
          icon: n.icon || NODE_ICONS[n.node_type] || "📦",
          locked: false,
          config: n.config || {},
        } as any).select("id").single();
        if (error) throw error;
        insertedNodeIds.push((data as any).id);
      }

      for (const e of preview.edges) {
        if (insertedNodeIds[e.source_index] && insertedNodeIds[e.target_index]) {
          await supabase.from("funnel_flow_edges").insert({
            funnel_id: targetFunnelId,
            source_node_id: insertedNodeIds[e.source_index],
            target_node_id: insertedNodeIds[e.target_index],
            edge_type: e.edge_type,
          } as any);
        }
      }

      toast({ title: "Flow map created!", description: `${preview.nodes.length} nodes and ${preview.edges.length} connections added` });
      onCreated({ id: targetFunnelId!, name: flowName.trim() });
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setSaving(false);
  };

  const EDGE_COLORS: Record<string, string> = { accept: "text-emerald-400", decline: "text-red-400" };

  return (
    <div className="bg-gradient-to-br from-purple-500/5 to-primary/5 border border-purple-500/20 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-purple-400" />
        <h4 className="font-semibold text-sm text-foreground">AI Flow Map Generator</h4>
      </div>

      {step === "template" && (
        <div className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground">Flow Name</Label>
            <input
              type="text"
              value={flowName}
              onChange={e => setFlowName(e.target.value)}
              placeholder="E.g. Crypto Course Funnel"
              maxLength={100}
              className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-card text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            />
          </div>
          {/* Auto-generate from funnel context */}
          {funnelContext && (
            <button
              onClick={() => { if (!flowName.trim()) setFlowName(funnelContext.description?.slice(0, 100) || "Auto Flow"); autoGenerateFromContext(); }}
              disabled={autoGenerating}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-primary/20 to-purple-500/20 border-2 border-dashed border-primary/40 rounded-lg text-sm font-semibold text-primary hover:border-primary/60 hover:from-primary/30 hover:to-purple-500/30 transition-all"
            >
              {autoGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              {autoGenerating ? "Auto-generating from funnel..." : "⚡ Auto-Generate from Funnel Data"}
            </button>
          )}
          {funnelContext && <p className="text-[10px] text-muted-foreground text-center">Uses your funnel's pages, tones & instructions to build the flow map automatically</p>}
          <p className="text-xs text-muted-foreground">{funnelContext ? "Or choose a template:" : "Choose a starting template or describe your own flow:"}</p>
          <div className="grid grid-cols-2 gap-2">
            {FLOW_TEMPLATES.map(t => (
              <button key={t.value} onClick={() => { if (!flowName.trim()) { toast({ title: "Please enter a flow name first", variant: "destructive" }); return; } handleTemplateSelect(t.value); }}
                className={cn("text-left p-3 rounded-lg border transition-all",
                  "border-border bg-card hover:border-purple-500/40 hover:bg-purple-500/5"
                )}>
                <p className="text-xs font-semibold text-foreground">{t.label}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{t.desc}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === "describe" && (
        <div className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground">Describe the flow you want to create</Label>
            <Textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              placeholder="E.g. Create a funnel for a crypto trading course. Start with a landing page, then checkout, add an upsell for premium mentorship, a downsell for a lite version, and end with a thank you page."
              rows={4}
              maxLength={2000}
              className="mt-1 text-sm"
            />
            <p className="text-[10px] text-muted-foreground mt-1 text-right">{instructions.length}/2000</p>
          </div>
          <ToneManager
            tones={tones}
            selectedTone={tone}
            onSelect={setTone}
            onAdd={addTone}
            onUpdate={updateTone}
            onDelete={deleteTone}
            compact
          />
          <div className="flex gap-2">
            <button onClick={generateCustom} disabled={generating || !instructions.trim()}
              className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-500 disabled:opacity-50 transition-colors">
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              {generating ? "Generating..." : "Generate Flow"}
            </button>
            <button onClick={() => setStep("template")} className="px-3 py-2 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80 transition-colors">
              ← Back
            </button>
          </div>
        </div>
      )}

      {step === "preview" && preview && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">{preview.summary}</p>
          <div className="space-y-2">
            {preview.nodes.map((n, i) => {
              const outEdges = preview.edges.filter(e => e.source_index === i);
              return (
                <div key={i} className="bg-card border border-border rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{n.icon}</span>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-foreground">{n.title}</p>
                      <p className="text-[10px] text-muted-foreground">{n.node_type} {n.config?.headline ? `· "${n.config.headline}"` : ""}</p>
                    </div>
                  </div>
                  {outEdges.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {outEdges.map((e, ei) => (
                        <span key={ei} className={cn("text-[10px] font-medium", EDGE_COLORS[e.edge_type] || "text-muted-foreground")}>
                          {e.edge_type === "accept" ? "✓" : "✗"} → {preview.nodes[e.target_index]?.title || "?"}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={saveFlow} disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              {saving ? "Creating..." : "Create Flow Map"}
            </button>
            <button onClick={() => { setPreview(null); setStep("template"); }}
              className="flex items-center gap-1.5 px-3 py-2 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80 transition-colors">
              <X className="w-3.5 h-3.5" /> Discard
            </button>
            {selectedTemplate === "custom" && (
              <button onClick={() => setStep("describe")} className="flex items-center gap-1.5 px-3 py-2 bg-purple-600/20 text-purple-400 rounded-lg text-xs hover:bg-purple-600/30 transition-colors">
                <Wand2 className="w-3.5 h-3.5" /> Regenerate
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIFlowMapGenerator;
