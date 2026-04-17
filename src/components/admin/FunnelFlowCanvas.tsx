import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, ZoomIn, ZoomOut, Maximize2, Loader2, Edit2, ArrowRight, Save, Lock, Unlock, Eye, X, PlayCircle, Copy, Filter, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import FunnelNodeEditor from "./FunnelNodeEditor";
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
  created_at?: string;
}

interface FlowEdge {
  id: string;
  funnel_id: string;
  source_node_id: string;
  target_node_id: string;
  edge_type: string;
}

interface FunnelProduct {
  id: string;
  name: string;
  price: number;
  currency: string;
  image_urls: string[];
}

interface Props {
  funnelId: string;
  funnelName: string;
  onBack: () => void;
}

const NODE_STYLES: Record<string, { icon: string; color: string; border: string }> = {
  landing: { icon: "🏠", color: "bg-blue-500/10", border: "border-blue-500/40" },
  checkout: { icon: "💳", color: "bg-emerald-500/10", border: "border-emerald-500/40" },
  upsell: { icon: "⬆️", color: "bg-purple-500/10", border: "border-purple-500/40" },
  downsell: { icon: "⬇️", color: "bg-orange-500/10", border: "border-orange-500/40" },
  oto: { icon: "⚡", color: "bg-yellow-500/10", border: "border-yellow-500/40" },
  thankyou: { icon: "🎉", color: "bg-pink-500/10", border: "border-pink-500/40" },
};

const ADD_NODE_TYPES = [
  { value: "landing", label: "Landing Page" },
  { value: "checkout", label: "Checkout" },
  { value: "upsell", label: "Upsell" },
  { value: "downsell", label: "Downsell" },
  { value: "oto", label: "OTO" },
  { value: "thankyou", label: "Thank You" },
];

const FunnelFlowCanvas = ({ funnelId, funnelName, onBack }: Props) => {
  const { user } = useAuth();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<FlowNode[]>([]);
  const [edges, setEdges] = useState<FlowEdge[]>([]);
  const [products, setProducts] = useState<FunnelProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [connecting, setConnecting] = useState<{ nodeId: string; type: string } | null>(null);
  const [editingNode, setEditingNode] = useState<FlowNode | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [previewNode, setPreviewNode] = useState<FlowNode | null>(null);
  const [showFullPreview, setShowFullPreview] = useState(false);
  const [previewPageSlug, setPreviewPageSlug] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [activeFlowFilter, setActiveFlowFilter] = useState<string>("all");
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [renamingBatch, setRenamingBatch] = useState<string | null>(null);
  const [batchRenameValue, setBatchRenameValue] = useState("");
  const [batchLabels, setBatchLabels] = useState<Record<string, string>>({});

  // Group nodes into "flow batches" by creation timestamp (within 30s = same batch)
  const flowBatches = (() => {
    if (nodes.length === 0) return [];
    const sorted = [...nodes].sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
    const batches: { id: string; label: string; nodeIds: Set<string>; date: string; locked: boolean }[] = [];
    let currentBatch: typeof batches[0] | null = null;
    let lastTime = 0;
    sorted.forEach((n, i) => {
      const t = new Date((n as any).created_at || 0).getTime();
      if (!currentBatch || t - lastTime > 30000) {
        const date = new Date(t);
        const batchId = `batch-${batches.length}`;
        currentBatch = {
          id: batchId,
          label: batchLabels[batchId] || `Flow ${batches.length + 1}`,
          nodeIds: new Set([n.id]),
          date: date.toLocaleDateString() + " " + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          locked: n.locked,
        };
        batches.push(currentBatch);
      } else {
        currentBatch.nodeIds.add(n.id);
        if (!n.locked) currentBatch.locked = false;
      }
      lastTime = t;
    });
    batches.forEach(b => {
      const batchNodes = nodes.filter(n => b.nodeIds.has(n.id));
      b.locked = batchNodes.length > 0 && batchNodes.every(n => n.locked);
    });
    return batches;
  })();

  const visibleNodeIds = activeFlowFilter === "all"
    ? new Set(nodes.map(n => n.id))
    : flowBatches.find(b => b.id === activeFlowFilter)?.nodeIds || new Set(nodes.map(n => n.id));

  const visibleNodes = nodes.filter(n => visibleNodeIds.has(n.id));
  const visibleEdges = edges.filter(e => visibleNodeIds.has(e.source_node_id) && visibleNodeIds.has(e.target_node_id));

  useEffect(() => { fetchAll(); }, [funnelId]);

  useEffect(() => {
    if (!showFullPreview || !previewPageSlug) return;
    window.open(`/go/${previewPageSlug}?test`, "_blank", "noopener,noreferrer");
    setShowFullPreview(false);
  }, [showFullPreview, previewPageSlug]);

  const fetchAll = async () => {
    setLoading(true);
    const [nodeRes, edgeRes, prodRes, pageRes] = await Promise.all([
      supabase.from("funnel_flow_nodes").select("*").eq("funnel_id", funnelId).order("sort_order"),
      supabase.from("funnel_flow_edges").select("*").eq("funnel_id", funnelId),
      supabase.from("funnel_products").select("id,name,price,currency,image_urls").eq("status", "active"),
      supabase
        .from("funnel_pages")
        .select("slug, template, sort_order, page_content")
        .eq("funnel_id", funnelId)
        .is("deleted_at", null)
        .order("sort_order"),
    ]);
    setNodes((nodeRes.data as any[]) || []);
    setEdges((edgeRes.data as any[]) || []);
    setProducts((prodRes.data as any[]) || []);

    const realPreviewPage = ((pageRes.data as any[]) || []).find((page) => !(page.page_content as any)?.is_external_link && page.template !== "external-link");
    setPreviewPageSlug(realPreviewPage?.slug || null);
    setLoading(false);
  };

  const addNode = async (nodeType: string) => {
    if (!user) return;
    const canvasEl = canvasRef.current;
    const viewW = canvasEl ? canvasEl.clientWidth : 800;
    const viewH = canvasEl ? canvasEl.clientHeight : 500;
    const x = Math.round(((viewW / 2) - pan.x) / zoom - 90 + (Math.random() * 40 - 20));
    const y = Math.round(((viewH / 2) - pan.y) / zoom - 40 + (Math.random() * 40 - 20));
    await supabase.from("funnel_flow_nodes").insert({
      funnel_id: funnelId, node_type: nodeType, title: `New ${nodeType}`,
      position_x: x, position_y: y, sort_order: nodes.length, icon: NODE_STYLES[nodeType]?.icon || "📦", locked: false,
      config: { cta_text: nodeType === "thankyou" ? "Continue" : "Yes, I Want This!", decline_text: "No thanks", one_click_enabled: nodeType !== "landing" && nodeType !== "checkout" },
    } as any);
    setShowAddMenu(false);
    fetchAll();
  };

  const toggleLock = async (node: FlowNode) => {
    await supabase.from("funnel_flow_nodes").update({ locked: !node.locked } as any).eq("id", node.id);
    setNodes(ns => ns.map(n => n.id === node.id ? { ...n, locked: !n.locked } : n));
    toast({ title: node.locked ? "Node unlocked" : "Node locked" });
  };

  const updateNodeIcon = async (nodeId: string, emoji: string) => {
    await supabase.from("funnel_flow_nodes").update({ icon: emoji } as any).eq("id", nodeId);
    setNodes(ns => ns.map(n => n.id === nodeId ? { ...n, icon: emoji } : n));
  };

  const duplicateNode = async (node: FlowNode) => {
    if (!user) return;
    const { data, error } = await supabase.from("funnel_flow_nodes").insert({
      funnel_id: funnelId, node_type: node.node_type, title: `${node.title} (Copy)`,
      position_x: node.position_x + 40, position_y: node.position_y + 40,
      sort_order: nodes.length, icon: node.icon, locked: false,
      config: { ...node.config }, product_id: node.product_id,
    } as any).select().single();
    if (error) {
      toast({ title: "Error duplicating node", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Node duplicated — edit it now" });
      fetchAll();
      if (data) setEditingNode(data as any);
    }
  };

  // Batch actions
  const lockBatch = async (batchId: string) => {
    const batch = flowBatches.find(b => b.id === batchId);
    if (!batch) return;
    const newLocked = !batch.locked;
    const batchNodeIds = Array.from(batch.nodeIds);
    await Promise.all(batchNodeIds.map(id =>
      supabase.from("funnel_flow_nodes").update({ locked: newLocked } as any).eq("id", id)
    ));
    setNodes(ns => ns.map(n => batchNodeIds.includes(n.id) ? { ...n, locked: newLocked } : n));
    toast({ title: newLocked ? `${batch.label} locked` : `${batch.label} unlocked` });
  };

  const deleteBatch = async (batchId: string) => {
    const batch = flowBatches.find(b => b.id === batchId);
    if (!batch) return;
    if (!confirm(`Delete all ${batch.nodeIds.size} nodes in "${batch.label}" and their connections?`)) return;
    const batchNodeIds = Array.from(batch.nodeIds);
    await Promise.all(batchNodeIds.map(id =>
      supabase.from("funnel_flow_nodes").delete().eq("id", id)
    ));
    setShowFilterMenu(false);
    if (activeFlowFilter === batchId) setActiveFlowFilter("all");
    toast({ title: `${batch.label} deleted` });
    fetchAll();
  };

  const renameBatch = (batchId: string) => {
    const batch = flowBatches.find(b => b.id === batchId);
    if (!batch) return;
    setRenamingBatch(batchId);
    setBatchRenameValue(batch.label);
  };

  const confirmRenameBatch = () => {
    if (renamingBatch && batchRenameValue.trim()) {
      setBatchLabels(prev => ({ ...prev, [renamingBatch]: batchRenameValue.trim() }));
      toast({ title: `Renamed to "${batchRenameValue.trim()}"` });
    }
    setRenamingBatch(null);
    setBatchRenameValue("");
  };

  const backupFlow = async () => {
    try {
      const flowData = { nodes, edges, funnelId, funnelName, backed_up_at: new Date().toISOString() };
      const backupSlug = `flow-backup-${funnelId}`;
      const { data: existing } = await supabase.from("static_pages").select("id").eq("slug", backupSlug).maybeSingle();
      const payload = {
        slug: backupSlug, title: `[Flow Backup] ${funnelName}`,
        description: `Auto-backup of flow map "${funnelName}" with ${nodes.length} nodes and ${edges.length} edges.`,
        page_content: flowData, is_active: false, locked: true, updated_at: new Date().toISOString(),
      };
      if (existing) {
        await supabase.from("static_pages").update(payload as any).eq("id", existing.id);
      } else {
        await supabase.from("static_pages").insert(payload as any);
      }
    } catch (err) {
      console.error("Flow backup failed:", err);
    }
  };

  const saveAll = async () => {
    const updates = nodes.map(n =>
      supabase.from("funnel_flow_nodes").update({
        position_x: Math.round(n.position_x), position_y: Math.round(n.position_y), sort_order: n.sort_order,
      } as any).eq("id", n.id)
    );
    await Promise.all(updates);
    await backupFlow();
    toast({ title: "Flow map saved & backed up ✓" });
  };

  const deleteNode = async (id: string) => {
    if (!confirm("Delete this node and its connections?")) return;
    await supabase.from("funnel_flow_nodes").delete().eq("id", id);
    fetchAll();
  };

  const addEdge = async (sourceId: string, targetId: string, edgeType: string) => {
    const exists = edges.find(e => e.source_node_id === sourceId && e.target_node_id === targetId);
    if (exists || sourceId === targetId) return;
    await supabase.from("funnel_flow_edges").insert({
      funnel_id: funnelId, source_node_id: sourceId, target_node_id: targetId, edge_type: edgeType,
    } as any);
    fetchAll();
  };

  const deleteEdge = async (id: string) => {
    await supabase.from("funnel_flow_edges").delete().eq("id", id);
    fetchAll();
  };

  const startDrag = (e: React.MouseEvent, node: FlowNode) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    setDragging(node.id);
    setDragOffset({ x: e.clientX - node.position_x * zoom - pan.x, y: e.clientY - node.position_y * zoom - pan.y });
  };

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragging) {
      const newX = (e.clientX - dragOffset.x - pan.x) / zoom;
      const newY = (e.clientY - dragOffset.y - pan.y) / zoom;
      setNodes(ns => ns.map(n => n.id === dragging ? { ...n, position_x: newX, position_y: newY } : n));
    }
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
    }
  }, [dragging, dragOffset, pan, zoom, isPanning, panStart]);

  const onMouseUp = useCallback(async () => {
    if (dragging) {
      const node = nodes.find(n => n.id === dragging);
      if (node) {
        await supabase.from("funnel_flow_nodes").update({
          position_x: Math.round(node.position_x), position_y: Math.round(node.position_y),
        } as any).eq("id", node.id);
      }
      setDragging(null);
    }
    setIsPanning(false);
  }, [dragging, nodes]);

  const startPan = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current || (e.target as HTMLElement).classList.contains("canvas-bg")) {
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const startConnect = (nodeId: string, type: string) => {
    setConnecting({ nodeId, type });
    toast({ title: "Click another node to connect", description: `Creating ${type} connection` });
  };

  const finishConnect = (targetId: string) => {
    if (connecting && connecting.nodeId !== targetId) {
      addEdge(connecting.nodeId, targetId, connecting.type);
    }
    setConnecting(null);
  };

  const getNodeCenter = (node: FlowNode) => ({
    x: node.position_x + 90,
    y: node.position_y + 40,
  });

  const getProductForNode = (node: FlowNode) => {
    return node.product_id ? products.find(p => p.id === node.product_id) : null;
  };

  const getOrderedFlow = () => {
    const startNodes = visibleNodes.filter(n => !visibleEdges.some(e => e.target_node_id === n.id));
    const visited = new Set<string>();
    const flow: { node: FlowNode; edges: (FlowEdge & { targetNode?: FlowNode })[] }[] = [];
    const walk = (nodeId: string) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      const node = visibleNodes.find(n => n.id === nodeId);
      if (!node) return;
      const outEdges = visibleEdges.filter(e => e.source_node_id === nodeId).map(e => ({
        ...e, targetNode: visibleNodes.find(n => n.id === e.target_node_id),
      }));
      flow.push({ node, edges: outEdges });
      outEdges.forEach(e => walk(e.target_node_id));
    };
    if (startNodes.length > 0) startNodes.forEach(n => walk(n.id));
    visibleNodes.forEach(n => { if (!visited.has(n.id)) flow.push({ node: n, edges: [] }); });
    return flow;
  };

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <button onClick={onBack} className="px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs hover:text-foreground transition-colors">← Back</button>
          <h3 className="font-bold text-foreground text-sm">🗺️ Flow Map: {funnelName}</h3>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {nodes.length > 0 && (
            <button onClick={() => setShowFullPreview(true)} className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-500 transition-colors">
              <PlayCircle className="w-3.5 h-3.5" /> Preview Flow
            </button>
          )}
          <div className="relative">
            <button onClick={() => setShowAddMenu(!showAddMenu)} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 transition-colors">
              <Plus className="w-3.5 h-3.5" /> Add Node
            </button>
            {showAddMenu && (
              <div className="absolute top-full right-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-30 py-1 w-44">
                {ADD_NODE_TYPES.map(t => (
                  <button key={t.value} onClick={() => addNode(t.value)}
                    className="w-full px-3 py-2 text-xs text-left hover:bg-muted transition-colors flex items-center gap-2">
                    <span>{NODE_STYLES[t.value]?.icon}</span> {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button onClick={saveAll} className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 transition-colors">
            <Save className="w-3.5 h-3.5" /> Save
          </button>
          {/* Flow filter with batch actions */}
          {flowBatches.length >= 1 && (
            <div className="relative">
              <button onClick={() => setShowFilterMenu(!showFilterMenu)} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors", activeFlowFilter !== "all" ? "bg-purple-600 text-white border-purple-500" : "bg-muted text-muted-foreground border-border hover:border-purple-500/40")}>
                <Filter className="w-3.5 h-3.5" /> {activeFlowFilter === "all" ? `All Flows (${flowBatches.length})` : flowBatches.find(b => b.id === activeFlowFilter)?.label || "Filter"}
              </button>
              {showFilterMenu && (
                <div className="absolute top-full right-0 mt-1 bg-card border border-border rounded-lg shadow-xl z-30 py-1 w-72">
                  <button onClick={() => { setActiveFlowFilter("all"); setShowFilterMenu(false); }}
                    className={cn("w-full px-3 py-2 text-xs text-left hover:bg-muted transition-colors", activeFlowFilter === "all" && "bg-muted font-semibold")}>
                    🔍 All Flows ({nodes.length} nodes)
                  </button>
                  <div className="border-t border-border my-1" />
                  {flowBatches.map(b => (
                    <div key={b.id} className={cn("px-3 py-2 hover:bg-muted transition-colors", activeFlowFilter === b.id && "bg-muted")}>
                      {renamingBatch === b.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            value={batchRenameValue}
                            onChange={e => setBatchRenameValue(e.target.value)}
                            onKeyDown={e => e.key === "Enter" && confirmRenameBatch()}
                            className="flex-1 bg-background border border-border rounded px-2 py-1 text-xs"
                            autoFocus
                          />
                          <button onClick={confirmRenameBatch} className="p-1 text-emerald-400 hover:text-emerald-300"><Save className="w-3 h-3" /></button>
                          <button onClick={() => setRenamingBatch(null)} className="p-1 text-muted-foreground hover:text-foreground"><X className="w-3 h-3" /></button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <button
                            onClick={() => { setActiveFlowFilter(b.id); setShowFilterMenu(false); }}
                            className="flex-1 text-left text-xs"
                          >
                            📊 <strong>{b.label}</strong> · {b.nodeIds.size} nodes
                            <span className="text-muted-foreground ml-1 text-[10px]">{b.date}</span>
                          </button>
                          <div className="flex items-center gap-0.5 ml-2">
                            <button onClick={(e) => { e.stopPropagation(); renameBatch(b.id); }} className="p-1 text-muted-foreground hover:text-foreground rounded" title="Rename">
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); lockBatch(b.id); }} className={cn("p-1 rounded", b.locked ? "text-amber-400" : "text-muted-foreground hover:text-foreground")} title={b.locked ? "Unlock all" : "Lock all"}>
                              {b.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); deleteBatch(b.id); }} className="p-1 text-muted-foreground hover:text-destructive rounded" title="Delete batch">
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <button onClick={() => setZoom(z => Math.min(z + 0.1, 2))} className="p-1.5 bg-muted rounded-lg hover:bg-muted/80"><ZoomIn className="w-4 h-4 text-muted-foreground" /></button>
          <span className="text-[10px] text-muted-foreground w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom(z => Math.max(z - 0.1, 0.3))} className="p-1.5 bg-muted rounded-lg hover:bg-muted/80"><ZoomOut className="w-4 h-4 text-muted-foreground" /></button>
          <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="p-1.5 bg-muted rounded-lg hover:bg-muted/80"><Maximize2 className="w-4 h-4 text-muted-foreground" /></button>
        </div>
      </div>

      {connecting && (
        <div className="bg-primary/10 border border-primary/30 rounded-lg px-3 py-2 text-xs text-primary flex items-center gap-2">
          <ArrowRight className="w-3.5 h-3.5" /> Click a target node to create a <strong>{connecting.type}</strong> connection. <button onClick={() => setConnecting(null)} className="ml-auto underline">Cancel</button>
        </div>
      )}

      {/* Canvas */}
      <div
        ref={canvasRef}
        className="relative bg-muted/20 border border-border rounded-xl overflow-hidden cursor-grab active:cursor-grabbing"
        style={{ height: 500 }}
        onMouseDown={startPan}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        {/* Grid background */}
        <div className="canvas-bg absolute inset-0" style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--border)) 1px, transparent 1px)",
          backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }} />

        {/* SVG edges with arrowheads */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 1 }}>
          <defs>
            <marker id="arrow-accept" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L0,8 L10,4 z" fill="#22c55e" />
            </marker>
            <marker id="arrow-decline" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L0,8 L10,4 z" fill="#ef4444" />
            </marker>
            <marker id="arrow-default" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L0,8 L10,4 z" fill="#6b7280" />
            </marker>
          </defs>
          {visibleEdges.map(edge => {
            const source = nodes.find(n => n.id === edge.source_node_id);
            const target = nodes.find(n => n.id === edge.target_node_id);
            if (!source || !target) return null;
            const s = getNodeCenter(source);
            const t = getNodeCenter(target);
            const sx = s.x * zoom + pan.x;
            const sy = s.y * zoom + pan.y;
            const tx = t.x * zoom + pan.x;
            const ty = t.y * zoom + pan.y;
            const mx = (sx + tx) / 2;
            const my = (sy + ty) / 2;
            const color = edge.edge_type === "accept" ? "#22c55e" : edge.edge_type === "decline" ? "#ef4444" : "#6b7280";
            const markerId = edge.edge_type === "accept" ? "arrow-accept" : edge.edge_type === "decline" ? "arrow-decline" : "arrow-default";
            return (
              <g key={edge.id} style={{ pointerEvents: "auto" }}>
                <path d={`M ${sx} ${sy} C ${mx} ${sy}, ${mx} ${ty}, ${tx} ${ty}`}
                  fill="none" stroke={color} strokeWidth={2.5}
                  strokeDasharray={edge.edge_type === "decline" ? "6,4" : "none"}
                  markerEnd={`url(#${markerId})`} />
                <rect x={mx - 30} y={my - 12} width={60} height={18} rx={9} fill="hsl(var(--card))" stroke={color} strokeWidth={1} />
                <text x={mx} y={my + 2} textAnchor="middle" fill={color} fontSize={9} fontWeight="bold">
                  {edge.edge_type === "accept" ? "✓ Accept" : edge.edge_type === "decline" ? "✗ Decline" : "→ Link"}
                </text>
                <circle cx={mx + 35} cy={my - 5} r={7} fill="hsl(var(--card))" stroke={color} strokeWidth={1.5}
                  className="cursor-pointer hover:fill-destructive/20" onClick={() => deleteEdge(edge.id)} />
                <text x={mx + 35} y={my - 1} textAnchor="middle" fill="hsl(var(--destructive))" fontSize={8} className="cursor-pointer pointer-events-none">×</text>
              </g>
            );
          })}
        </svg>

        {/* Nodes */}
        {visibleNodes.map(node => {
          const style = NODE_STYLES[node.node_type] || NODE_STYLES.landing;
          const product = getProductForNode(node);
          return (
            <div
              key={node.id}
              className={cn(
                "absolute rounded-xl border-2 shadow-lg select-none transition-shadow",
                style.color, style.border,
                dragging === node.id && "shadow-xl ring-2 ring-primary",
                connecting && "cursor-crosshair hover:ring-2 hover:ring-primary",
              )}
              style={{
                left: node.position_x * zoom + pan.x,
                top: node.position_y * zoom + pan.y,
                width: 180 * zoom,
                zIndex: dragging === node.id ? 20 : 10,
              }}
              onMouseDown={e => connecting ? finishConnect(node.id) : (!node.locked && startDrag(e, node))}
            >
              <div className="px-3 py-2" style={{ fontSize: 11 * zoom }}>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold flex items-center gap-1">
                    <span style={{ fontSize: 14 * zoom }}>{node.icon || style.icon}</span> {node.title || node.node_type}
                  </span>
                  {node.locked && <Lock style={{ width: 10 * zoom, height: 10 * zoom }} className="text-amber-400" />}
                </div>
                {product && (
                  <div className="flex items-center gap-1.5 mb-1">
                    {product.image_urls?.[0] && (
                      <img src={product.image_urls[0]} alt="" className="rounded border border-border" style={{ width: 20 * zoom, height: 20 * zoom, objectFit: "cover" }} />
                    )}
                    <span className="text-muted-foreground truncate" style={{ fontSize: 9 * zoom }}>${product.price} {product.currency}</span>
                  </div>
                )}
                {node.config?.headline && (
                  <p className="text-muted-foreground truncate" style={{ fontSize: 9 * zoom }}>{node.config.headline}</p>
                )}
                <div className="flex items-center gap-1 mt-2 border-t border-border/50 pt-1.5">
                  <button onClick={e => { e.stopPropagation(); if (!node.locked) setEditingNode(node); }} className={cn("p-1 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground", node.locked && "opacity-40 cursor-not-allowed")} title="Edit">
                    <Edit2 style={{ width: 11 * zoom, height: 11 * zoom }} />
                  </button>
                  <div onClick={e => e.stopPropagation()} className="flex items-center">
                    <InlineEmojiButton onInsert={(emoji) => updateNodeIcon(node.id, emoji)} />
                  </div>
                  <button onClick={e => { e.stopPropagation(); toggleLock(node); }} className={cn("p-1 rounded hover:bg-muted/50", node.locked ? "text-amber-400" : "text-muted-foreground hover:text-foreground")} title={node.locked ? "Unlock" : "Lock"}>
                    {node.locked ? <Lock style={{ width: 11 * zoom, height: 11 * zoom }} /> : <Unlock style={{ width: 11 * zoom, height: 11 * zoom }} />}
                  </button>
                  <button onClick={e => { e.stopPropagation(); setPreviewNode(previewNode?.id === node.id ? null : node); }} className="p-1 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground" title="Preview">
                    <Eye style={{ width: 11 * zoom, height: 11 * zoom }} />
                  </button>
                  <button onClick={e => { e.stopPropagation(); duplicateNode(node); }} className="p-1 rounded hover:bg-muted/50 text-muted-foreground hover:text-foreground" title="Duplicate Node">
                    <Copy style={{ width: 11 * zoom, height: 11 * zoom }} />
                  </button>
                  <button onClick={e => { e.stopPropagation(); startConnect(node.id, "accept"); }} className="p-1 rounded hover:bg-emerald-500/20 text-emerald-400" title="Connect (Accept)" style={{ fontSize: 9 * zoom }}>✓</button>
                  <button onClick={e => { e.stopPropagation(); startConnect(node.id, "decline"); }} className="p-1 rounded hover:bg-red-500/20 text-red-400" title="Connect (Decline)" style={{ fontSize: 9 * zoom }}>✗</button>
                  <button onClick={e => { e.stopPropagation(); startConnect(node.id, "link"); }} className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground" title="Connect (Link)" style={{ fontSize: 9 * zoom }}>→</button>
                  <button onClick={e => { e.stopPropagation(); if (!node.locked) deleteNode(node.id); }} className={cn("p-1 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive ml-auto", node.locked && "opacity-40 cursor-not-allowed")} title="Delete">
                    <Trash2 style={{ width: 11 * zoom, height: 11 * zoom }} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {nodes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
            Click "Add Node" to start building your funnel flow
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-emerald-500 inline-block rounded" /> Accept path</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-red-500 inline-block rounded border-dashed" style={{ borderTop: "2px dashed #ef4444", height: 0 }} /> Decline path</span>
        <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-gray-500 inline-block rounded" /> Default link</span>
        <span>• Drag nodes to position • Click ✓/✗ then click target to connect • Click × on edge to remove</span>
      </div>

      {/* Full Flow Preview Modal */}
      {showFullPreview && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setShowFullPreview(false)}>
          <div className="bg-card border border-border rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-border sticky top-0 bg-card z-10">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <PlayCircle className="w-4 h-4 text-indigo-400" /> Full Flow Preview: {funnelName}
              </h4>
              <button onClick={() => setShowFullPreview(false)} className="p-1.5 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {getOrderedFlow().map(({ node, edges: outEdges }, i) => {
                const style = NODE_STYLES[node.node_type] || NODE_STYLES.landing;
                const prod = node.product_id ? products.find(p => p.id === node.product_id) : null;
                return (
                  <div key={node.id}>
                    <div className={cn("border-2 rounded-xl p-5 space-y-3", style.color, style.border)}>
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{node.icon || style.icon}</span>
                        <div className="flex-1">
                          <p className="font-bold text-foreground text-sm">Step {i + 1}: {node.title}</p>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{node.node_type}</p>
                        </div>
                        <button onClick={() => deleteNode(node.id)} className="p-1.5 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors" title="Delete this step">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {node.config?.headline && <h3 className="font-bold text-foreground text-lg">{node.config.headline}</h3>}
                      {node.config?.body && <p className="text-xs text-muted-foreground">{node.config.body}</p>}
                      {prod && (
                        <div className="border border-border rounded-lg p-3 flex items-center gap-3 bg-card/50">
                          {prod.image_urls?.[0] && <img src={prod.image_urls[0]} alt="" className="w-12 h-12 rounded object-cover border border-border" />}
                          <div>
                            <p className="text-sm font-semibold text-foreground">{prod.name}</p>
                            <p className="text-xs text-muted-foreground">${node.config?.price_override || prod.price} {node.config?.currency_override || prod.currency}</p>
                          </div>
                        </div>
                      )}
                      {node.config?.cta_text && (
                        <button className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold">{node.config.cta_text}</button>
                      )}
                      {node.config?.decline_text && (node.node_type === "upsell" || node.node_type === "downsell" || node.node_type === "oto") && (
                        <button className="w-full py-1.5 text-muted-foreground text-xs underline">{node.config.decline_text}</button>
                      )}
                      {node.config?.one_click_enabled && <p className="text-[10px] text-emerald-400">⚡ 1-Click Purchase</p>}
                    </div>
                    {outEdges.length > 0 && (
                      <div className="flex flex-col items-center py-2 gap-1">
                        {outEdges.map(e => (
                          <div key={e.id} className="flex items-center gap-2 text-xs">
                            <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-semibold",
                              e.edge_type === "accept" ? "bg-emerald-500/20 text-emerald-400" : e.edge_type === "decline" ? "bg-red-500/20 text-red-400" : "bg-muted text-muted-foreground"
                            )}>
                              {e.edge_type === "accept" ? "✓ Accept" : e.edge_type === "decline" ? "✗ Decline" : "→ Link"}
                            </span>
                            <span className="text-muted-foreground">→</span>
                            <span className="text-foreground font-medium">{e.targetNode?.title || "Unknown"}</span>
                          </div>
                        ))}
                        <div className="w-0.5 h-4 bg-border" />
                      </div>
                    )}
                  </div>
                );
              })}
              {visibleNodes.length === 0 && <p className="text-center text-muted-foreground text-sm py-8">No nodes in this flow yet.</p>}
            </div>
          </div>
        </div>
      )}

      {/* Single Node Preview */}
      {previewNode && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setPreviewNode(null)}>
          <div className="bg-card border border-border rounded-xl w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                <Eye className="w-4 h-4" /> Page Preview: {previewNode.title}
              </h4>
              <button onClick={() => setPreviewNode(null)} className="p-1.5 text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5">
              <div className="bg-muted/20 border border-border rounded-xl p-5 max-w-sm mx-auto space-y-3 shadow-lg">
                <div className="text-center">
                  <span className="text-2xl">{previewNode.icon || "📦"}</span>
                  <h2 className="font-bold text-foreground text-lg mt-1">{previewNode.config?.headline || previewNode.title}</h2>
                  {previewNode.config?.body && <p className="text-xs text-muted-foreground mt-1">{previewNode.config.body}</p>}
                </div>
                {previewNode.product_id && (() => {
                  const prod = products.find(p => p.id === previewNode.product_id);
                  if (!prod) return null;
                  return (
                    <div className="border border-border rounded-lg p-3 flex items-center gap-3">
                      {prod.image_urls?.[0] && <img src={prod.image_urls[0]} alt="" className="w-12 h-12 rounded object-cover border border-border" />}
                      <div>
                        <p className="text-sm font-semibold text-foreground">{prod.name}</p>
                        <p className="text-xs text-muted-foreground">${previewNode.config?.price_override || prod.price} {previewNode.config?.currency_override || prod.currency}</p>
                      </div>
                    </div>
                  );
                })()}
                {previewNode.config?.cta_text && (
                  <button className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-semibold">{previewNode.config.cta_text}</button>
                )}
                {previewNode.config?.decline_text && (previewNode.node_type === "upsell" || previewNode.node_type === "downsell" || previewNode.node_type === "oto") && (
                  <button className="w-full py-1.5 text-muted-foreground text-xs underline">{previewNode.config.decline_text}</button>
                )}
                {previewNode.config?.one_click_enabled && (
                  <p className="text-[10px] text-center text-emerald-400">⚡ 1-Click Purchase enabled</p>
                )}
              </div>
              <p className="text-[10px] text-muted-foreground text-center mt-3">Preview — actual page may vary</p>
            </div>
          </div>
        </div>
      )}

      {editingNode && (
        <FunnelNodeEditor
          node={editingNode}
          onClose={() => setEditingNode(null)}
          onSave={() => { setEditingNode(null); fetchAll(); }}
        />
      )}
    </div>
  );
};

export default FunnelFlowCanvas;
