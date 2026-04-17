import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, Edit2, Eye, EyeOff, ExternalLink, Copy, ChevronDown, ChevronUp, Loader2, Lock, Unlock, Globe, Rocket, FlaskConical, RotateCcw, Archive, GripVertical, Save, Map, Package, PaintBucket, ArrowLeft, ArrowRight, ArrowRightCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import FunnelPageEditor from "./FunnelPageEditor";
import AIFunnelGenerator, { type FunnelContext } from "./AIFunnelGenerator";
import FunnelFlowCanvas from "./FunnelFlowCanvas";
import FunnelProductManager from "./FunnelProductManager";
import AIFlowMapGenerator from "./AIFlowMapGenerator";
import AIPageBuilderGenerator from "./AIPageBuilderGenerator";
import { syncFunnelToStaticPage } from "@/lib/syncFunnelToStaticPage";

interface Funnel {
  id: string;
  name: string;
  description: string;
  status: string;
  icon: string;
  locked: boolean;
  created_at: string;
  generation_context: any;
}

interface FunnelPage {
  id: string;
  funnel_id: string;
  slug: string;
  title: string;
  template: string;
  is_published: boolean;
  sort_order: number;
  page_content: any;
  locked: boolean;
  deleted_at: string | null;
}

const TEMPLATES = [
  { value: "hero-cta", label: "Hero + CTA", desc: "Bold headline with call-to-action button" },
  { value: "features-grid", label: "Features Grid", desc: "Feature cards with hero section" },
  { value: "minimal", label: "Minimal", desc: "Clean, text-focused landing page" },
];

const FunnelBuilderSection = () => {
  const { user } = useAuth();
  const [funnels, setFunnels] = useState<Funnel[]>([]);
  const [pages, setPages] = useState<FunnelPage[]>([]);
  const [deletedPages, setDeletedPages] = useState<FunnelPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedFunnel, setExpandedFunnel] = useState<string | null>(null);
  const [editingPage, setEditingPage] = useState<string | null>(null);
  const [showRecycleBin, setShowRecycleBin] = useState(false);
  const [newFunnelName, setNewFunnelName] = useState("");
  const [addingPage, setAddingPage] = useState<string | null>(null);
  const [newPageSlug, setNewPageSlug] = useState("");
  const [newPageTitle, setNewPageTitle] = useState("");
  const [newPageTemplate, setNewPageTemplate] = useState("hero-cta");
  const [newPageUrl, setNewPageUrl] = useState("");
  const [draggedPageId, setDraggedPageId] = useState<string | null>(null);
  const [dragOverTarget, setDragOverTarget] = useState<{ funnelId: string; index: number } | null>(null);
  const [editingUrlPageId, setEditingUrlPageId] = useState<string | null>(null);
  const [inlineUrl, setInlineUrl] = useState("");
  const [flowMapFunnel, setFlowMapFunnel] = useState<{ id: string; name: string } | null>(null);
  const [generateFlowForFunnelId, setGenerateFlowForFunnelId] = useState<string | null>(null);
  const [compareFlowFunnel, setCompareFlowFunnel] = useState<{ id: string; name: string } | null>(null);
  const [activeTab, setActiveTab] = useState<"funnels" | "products" | "page-builder" | "flow-map">("funnels");
  const [pageBuilderPageId, setPageBuilderPageId] = useState<string | null>(null);
  
  // Guided workflow state
  type WorkflowStep = "idle" | "funnel-created" | "flow-created" | "products-done";
  const [workflowStep, setWorkflowStep] = useState<WorkflowStep>("idle");
  const [workflowFunnel, setWorkflowFunnel] = useState<{ id: string; name: string } | null>(null);
  const [workflowFunnelContext, setWorkflowFunnelContext] = useState<FunnelContext | null>(null);

  // Tab reordering
  type TabKey = "funnels" | "page-builder" | "products" | "flow-map";
  const TAB_META: Record<TabKey, { label: string; icon: string }> = {
    funnels: { label: "🔗 Funnels", icon: "🔗" },
    "flow-map": { label: "Flow Map", icon: "🗺️" },
    "page-builder": { label: "Page Builder", icon: "🎨" },
    products: { label: "Product Catalog", icon: "📦" },
  };
  const [tabOrder, setTabOrder] = useState<TabKey[]>(() => {
    try {
      const saved = localStorage.getItem("funnel-builder-tab-order");
      if (saved) {
        const parsed = JSON.parse(saved) as TabKey[];
        if (!parsed.includes("flow-map")) parsed.splice(1, 0, "flow-map");
        return parsed;
      }
    } catch {}
    return ["funnels", "flow-map", "page-builder", "products"];
  });
  const moveTab = useCallback((idx: number, dir: -1 | 1) => {
    setTabOrder(prev => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      localStorage.setItem("funnel-builder-tab-order", JSON.stringify(next));
      return next;
    });
  }, []);

  const handlePageDragStart = (e: React.DragEvent, pageId: string) => {
    setDraggedPageId(pageId);
    e.dataTransfer.effectAllowed = "move";
  };
  const handlePageDragOver = (e: React.DragEvent, funnelId: string, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverTarget({ funnelId, index });
  };
  const handleFunnelDragOver = (e: React.DragEvent, funnelId: string, pageCount: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverTarget({ funnelId, index: pageCount });
  };
  const handlePageDrop = async (targetFunnelId: string, targetIndex: number) => {
    if (!draggedPageId) { setDraggedPageId(null); setDragOverTarget(null); return; }
    const draggedPage = pages.find(p => p.id === draggedPageId);
    if (!draggedPage) { setDraggedPageId(null); setDragOverTarget(null); return; }

    const sourceFunnelId = draggedPage.funnel_id;
    const isCrossFunnel = sourceFunnelId !== targetFunnelId;

    // Build new target funnel page list with the dragged page inserted
    const targetPages = pages.filter(p => p.funnel_id === targetFunnelId && p.id !== draggedPageId);
    targetPages.splice(targetIndex, 0, draggedPage);

    // Update target funnel sort_order + funnel_id for dragged page
    const updates = targetPages.map((p, i) => {
      const payload: any = { sort_order: i };
      if (p.id === draggedPageId) payload.funnel_id = targetFunnelId;
      return supabase.from("funnel_pages").update(payload).eq("id", p.id);
    });

    // If cross-funnel, re-index source funnel
    if (isCrossFunnel) {
      const sourcePages = pages.filter(p => p.funnel_id === sourceFunnelId && p.id !== draggedPageId);
      sourcePages.forEach((p, i) => {
        updates.push(supabase.from("funnel_pages").update({ sort_order: i } as any).eq("id", p.id));
      });
    }

    await Promise.all(updates);
    setDraggedPageId(null);
    setDragOverTarget(null);
    toast({ title: isCrossFunnel ? "Page moved to funnel" : "Page order updated" });
    fetchAll();
  };

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [funnelRes, pageRes] = await Promise.all([
      supabase.from("funnels").select("*").order("created_at", { ascending: false }),
      supabase.from("funnel_pages").select("*").order("sort_order"),
    ]);
    const allPages = (pageRes.data as any[]) || [];
    setFunnels((funnelRes.data as any[]) || []);
    setPages(allPages.filter(p => !p.deleted_at));
    setDeletedPages(allPages.filter(p => p.deleted_at));
    setLoading(false);
  };

  const createFunnel = async () => {
    if (!newFunnelName.trim() || !user) return;
    const { error } = await supabase.from("funnels").insert({
      name: newFunnelName.trim(),
      created_by: user.id,
      status: "draft",
      generation_context: {
        instructions: newFunnelName.trim(),
        tones: [],
        description: "",
        referenceUrls: [],
        generated_at: new Date().toISOString(),
        source: "manual",
      },
    } as any);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setNewFunnelName("");
    toast({ title: "Funnel created as Draft — activate when ready" });
    fetchAll();
  };

  const deleteFunnel = async (id: string) => {
    if (!confirm("Delete this funnel and all its pages?")) return;
    await supabase.from("funnels").delete().eq("id", id);
    toast({ title: "Funnel deleted" });
    fetchAll();
  };

  const toggleFunnelStatus = async (funnel: Funnel) => {
    const cycle: Record<string, string> = { draft: "testing", testing: "active", active: "draft" };
    const newStatus = cycle[funnel.status] || "draft";
    await supabase.from("funnels").update({ status: newStatus } as any).eq("id", funnel.id);
    const labels: Record<string, string> = { draft: "set to Draft", testing: "set to Test Mode 🧪", active: "activated ✅" };
    toast({ title: `Funnel ${labels[newStatus]}` });
    fetchAll();
  };

  const createPage = async (funnelId: string) => {
    if (!newPageTitle.trim() || !user) return;
    const hasExternalUrl = newPageUrl.trim().length > 0;
    const slug = newPageSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-") || (hasExternalUrl ? `link-${Date.now()}` : "");
    if (!slug) return;
    const { error } = await supabase.from("funnel_pages").insert({
      funnel_id: funnelId,
      created_by: user.id,
      slug,
      title: newPageTitle.trim(),
      template: hasExternalUrl ? "external-link" : newPageTemplate,
      sort_order: pages.filter(p => p.funnel_id === funnelId).length,
      is_published: hasExternalUrl,
      page_content: {
        cta_url: newPageUrl.trim() || "/auth",
        cta_text: "Get Started",
        external_url: newPageUrl.trim() || "",
        is_external_link: hasExternalUrl,
      },
    } as any);
    if (error) {
      toast({ title: "Error", description: error.message.includes("unique") ? "Slug already in use" : error.message, variant: "destructive" });
      return;
    }
    // Auto-backup to static_pages (Page Manager)
    syncFunnelToStaticPage({
      slug,
      title: newPageTitle.trim(),
      template: hasExternalUrl ? "external-link" : newPageTemplate,
      page_content: {
        cta_url: newPageUrl.trim() || "/auth",
        cta_text: "Get Started",
        external_url: newPageUrl.trim() || "",
        is_external_link: hasExternalUrl,
      },
    });
    setAddingPage(null);
    setNewPageSlug("");
    setNewPageTitle("");
    setNewPageTemplate("hero-cta");
    setNewPageUrl("");
    toast({ title: hasExternalUrl ? "Link added to funnel" : "Page created" });
    fetchAll();
  };

  const deletePage = async (id: string) => {
    const page = pages.find(p => p.id === id);
    if (page?.locked) { toast({ title: "Page is locked", description: "Unlock it before deleting.", variant: "destructive" }); return; }
    if (!confirm("Move this page to the recycle bin?")) return;
    await supabase.from("funnel_pages").update({ deleted_at: new Date().toISOString() } as any).eq("id", id);
    toast({ title: "Page moved to recycle bin" });
    fetchAll();
  };

  const restorePage = async (id: string) => {
    await supabase.from("funnel_pages").update({ deleted_at: null } as any).eq("id", id);
    toast({ title: "Page restored" });
    fetchAll();
  };

  const permanentlyDeletePage = async (id: string) => {
    if (!confirm("Permanently delete this page? This cannot be undone.")) return;
    await supabase.from("funnel_pages").delete().eq("id", id);
    toast({ title: "Page permanently deleted" });
    fetchAll();
  };

  const togglePublish = async (page: FunnelPage) => {
    await supabase.from("funnel_pages").update({ is_published: !page.is_published } as any).eq("id", page.id);
    toast({ title: page.is_published ? "Page unpublished" : "Page published" });
    fetchAll();
  };

  const togglePageLock = async (page: FunnelPage) => {
    await supabase.from("funnel_pages").update({ locked: !page.locked } as any).eq("id", page.id);
    toast({ title: page.locked ? "Page unlocked" : "Page locked" });
    fetchAll();
  };

  const saveInlineUrl = async (page: FunnelPage) => {
    const url = inlineUrl.trim();
    const updatedContent = {
      ...page.page_content,
      external_url: url || "",
      cta_url: url || (page.page_content as any)?.cta_url || "/auth",
      is_external_link: !!url,
    };
    const updatePayload: any = { page_content: updatedContent };
    if (url) updatePayload.template = "external-link";
    await supabase.from("funnel_pages").update(updatePayload).eq("id", page.id);
    toast({ title: url ? "Destination URL saved" : "URL removed" });
    // Sync backup
    syncFunnelToStaticPage({
      slug: page.slug,
      title: page.title,
      template: url ? "external-link" : page.template,
      page_content: updatedContent,
    });
    setEditingUrlPageId(null);
    setInlineUrl("");
    fetchAll();
  };

  // Use published domain for shareable links
  const getPublishedBaseUrl = () => {
    return "https://mytradingmate.app";
  };

  const copyPageUrl = (slug: string) => {
    const url = `${getPublishedBaseUrl()}/go/${slug}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Link copied!", description: url });
  };

  const copyUtmUrl = (page: FunnelPage) => {
    const content = page.page_content || {};
    const params = new URLSearchParams();
    if (content.utm_source) params.set("utm_source", content.utm_source);
    if (content.utm_medium) params.set("utm_medium", content.utm_medium);
    if (content.utm_campaign) params.set("utm_campaign", content.utm_campaign);
    if (content.utm_content) params.set("utm_content", content.utm_content);
    if (content.utm_term) params.set("utm_term", content.utm_term);
    const base = `${getPublishedBaseUrl()}/go/${page.slug}`;
    const url = params.toString() ? `${base}?${params}` : base;
    navigator.clipboard.writeText(url);
    toast({ title: "UTM link copied!", description: url });
  };

  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;
  }

  if (editingPage) {
    const page = pages.find(p => p.id === editingPage);
    if (page) {
      return (
        <FunnelPageEditor
          page={page}
          onBack={() => { setEditingPage(null); fetchAll(); }}
        />
      );
    }
  }



  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">🔗 Funnel Builder</h2>
          <p className="text-xs text-muted-foreground">Create campaign landing pages & funnels</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={async () => {
              for (const p of pages) {
                await syncFunnelToStaticPage({ slug: p.slug, title: p.title, template: p.template, page_content: p.page_content });
              }
              toast({ title: `${pages.length} funnel pages synced to Page Manager` });
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted text-muted-foreground hover:text-foreground transition-colors"
          >
            <Save className="w-3.5 h-3.5" />
            Sync All Backups
          </button>
          <button onClick={() => setShowRecycleBin(!showRecycleBin)} className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors", showRecycleBin ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground hover:text-foreground")}>
            <Archive className="w-3.5 h-3.5" />
            Recycle Bin {deletedPages.length > 0 && `(${deletedPages.length})`}
          </button>
        </div>
      </div>

      {/* Tabs: Funnels / Products - Reorderable */}
      <div className="flex gap-1 border-b border-border pb-2 items-center">
        {tabOrder.map((tab, idx) => (
          <div key={tab} className="flex items-center gap-0">
            <button
              onClick={() => moveTab(idx, -1)}
              disabled={idx === 0}
              className="p-0.5 text-muted-foreground/40 hover:text-foreground disabled:opacity-0 transition-all"
              title="Move tab left"
            >
              <ArrowLeft className="w-3 h-3" />
            </button>
            <button
              onClick={() => setActiveTab(tab)}
              className={cn(
                "flex items-center gap-1.5 px-4 py-2 rounded-t-lg text-xs font-medium transition-colors",
                activeTab === tab
                  ? "bg-primary/10 text-primary border-b-2 border-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab === "flow-map" && <Map className="w-3.5 h-3.5" />}
              {tab === "page-builder" && <PaintBucket className="w-3.5 h-3.5" />}
              {tab === "products" && <Package className="w-3.5 h-3.5" />}
              {TAB_META[tab].label}
            </button>
            <button
              onClick={() => moveTab(idx, 1)}
              disabled={idx === tabOrder.length - 1}
              className="p-0.5 text-muted-foreground/40 hover:text-foreground disabled:opacity-0 transition-all"
              title="Move tab right"
            >
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>

      {/* Guided Workflow Banner */}
      {workflowStep !== "idle" && workflowFunnel && (
        <div className="bg-gradient-to-r from-primary/10 to-purple-500/10 border border-primary/20 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2">🚀 Building: {workflowFunnel.name}</h4>
            <button onClick={() => { setWorkflowStep("idle"); setWorkflowFunnel(null); }} className="text-[10px] text-muted-foreground hover:text-foreground transition-colors">✕ Dismiss</button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Funnel Created
            </div>
            <ArrowRightCircle className="w-4 h-4 text-muted-foreground/50" />
            <button
              onClick={() => { setActiveTab("flow-map"); setFlowMapFunnel(workflowFunnel); setWorkflowStep("flow-created"); }}
              disabled={workflowStep !== "funnel-created"}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                workflowStep === "funnel-created" ? "border-primary bg-primary/10 text-primary animate-pulse cursor-pointer hover:bg-primary/20"
                  : workflowStep === "flow-created" || workflowStep === "products-done" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-border bg-muted/30 text-muted-foreground"
              )}
            >
              {workflowStep === "funnel-created" ? <><Map className="w-3.5 h-3.5" /> Create Flow Map →</> : <><CheckCircle2 className="w-3.5 h-3.5" /> Flow Map</>}
            </button>
            <ArrowRightCircle className="w-4 h-4 text-muted-foreground/50" />
            <button
              onClick={() => { setActiveTab("products"); setWorkflowStep("products-done"); }}
              disabled={workflowStep !== "flow-created"}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                workflowStep === "flow-created" ? "border-primary bg-primary/10 text-primary animate-pulse cursor-pointer hover:bg-primary/20"
                  : workflowStep === "products-done" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-border bg-muted/30 text-muted-foreground"
              )}
            >
              {workflowStep === "products-done" ? <><CheckCircle2 className="w-3.5 h-3.5" /> Products</> : <><Package className="w-3.5 h-3.5" /> Add Products →</>}
            </button>
            <ArrowRightCircle className="w-4 h-4 text-muted-foreground/50" />
            <button
              onClick={() => { setActiveTab("page-builder"); setWorkflowStep("idle"); setWorkflowFunnel(null); }}
              disabled={workflowStep !== "products-done"}
              className={cn("flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                workflowStep === "products-done" ? "border-primary bg-primary/10 text-primary animate-pulse cursor-pointer hover:bg-primary/20"
                  : "border-border bg-muted/30 text-muted-foreground"
              )}
            >
              <PaintBucket className="w-3.5 h-3.5" /> Build Pages →
            </button>
          </div>
        </div>
      )}

      {activeTab === "page-builder" ? (
        pageBuilderPageId ? (
          (() => {
            const page = pages.find(p => p.id === pageBuilderPageId);
            if (!page) return <p className="text-sm text-muted-foreground text-center py-8">Page not found</p>;
            return (
              <FunnelPageEditor
                page={page}
                onBack={() => { setPageBuilderPageId(null); fetchAll(); }}
              />
            );
          })()
        ) : (
          <div className="space-y-4">
            {/* AI Page Builder Generator */}
            <AIPageBuilderGenerator
              funnels={funnels.map(f => ({ id: f.id, name: f.name, icon: f.icon }))}
              onCreated={(pageId) => { fetchAll().then(() => setPageBuilderPageId(pageId)); }}
            />

            <p className="text-xs text-muted-foreground">Or select an existing page to edit</p>
            {funnels.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No funnels yet. Create one in the Funnels tab first.</p>
            ) : (
              <div className="space-y-3">
                {funnels.map(funnel => {
                  const funnelPages = pages.filter(p => p.funnel_id === funnel.id && !(p.page_content as any)?.is_external_link);
                  if (funnelPages.length === 0) return null;
                  return (
                    <div key={funnel.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
                      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <span>{funnel.icon || "🔗"}</span> {funnel.name}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {funnelPages.map(page => (
                          <button
                            key={page.id}
                            onClick={() => setPageBuilderPageId(page.id)}
                            className="flex items-center gap-3 bg-muted/30 hover:bg-primary/5 border border-border hover:border-primary/30 rounded-lg px-3 py-3 text-left transition-all group"
                          >
                            <PaintBucket className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{page.title}</p>
                              <p className="text-[10px] text-muted-foreground font-mono truncate">/go/{page.slug}</p>
                            </div>
                            {page.locked && <Lock className="w-3 h-3 text-yellow-500 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : activeTab === "products" ? (
        <FunnelProductManager />
      ) : activeTab === "flow-map" ? (
        <div className="space-y-4">
          {/* AI Flow Map Generator */}
          <AIFlowMapGenerator
            funnelId={generateFlowForFunnelId || flowMapFunnel?.id || funnels[0]?.id}
            funnelContext={workflowFunnelContext}
            autoGenerate={!!generateFlowForFunnelId && !!workflowFunnelContext}
            onCreated={(newFunnel) => {
              if (newFunnel) setFlowMapFunnel(newFunnel);
              setWorkflowFunnelContext(null);
              setGenerateFlowForFunnelId(null);
              fetchAll();
            }}
          />

          {/* Select existing funnel to view/edit flow map */}
          {funnels.length > 0 && !flowMapFunnel && (
            <div className="space-y-3">
              <p className="text-xs font-medium text-muted-foreground">Or open an existing funnel's flow map:</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {funnels.map(f => (
                  <button
                    key={f.id}
                    onClick={() => setFlowMapFunnel({ id: f.id, name: f.name })}
                    className="flex items-center gap-2 bg-muted/30 hover:bg-primary/5 border border-border hover:border-primary/30 rounded-lg px-3 py-3 text-left transition-all group"
                  >
                    <Map className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{f.icon || "🔗"} {f.name}</p>
                      <p className="text-[10px] text-muted-foreground">{f.status}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Inline flow map canvas */}
          {flowMapFunnel && (
            <div className="space-y-4">
              {!compareFlowFunnel && funnels.length > 1 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-muted-foreground">Compare with:</span>
                  {funnels.filter(f => f.id !== flowMapFunnel.id).map(f => (
                    <button key={f.id} onClick={() => setCompareFlowFunnel({ id: f.id, name: f.name })}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-muted border border-border text-muted-foreground hover:border-primary/40 transition-colors">
                      <span>{f.icon || "🔗"}</span> {f.name}
                    </button>
                  ))}
                </div>
              )}
              {compareFlowFunnel && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Comparing: <strong>{flowMapFunnel.name}</strong> vs <strong>{compareFlowFunnel.name}</strong></span>
                  <button onClick={() => setCompareFlowFunnel(null)} className="px-2 py-1 text-xs bg-muted text-muted-foreground rounded hover:text-foreground">✕ Exit Compare</button>
                </div>
              )}
              <div className={cn(compareFlowFunnel ? "grid grid-cols-2 gap-4" : "")}>
                <FunnelFlowCanvas
                  funnelId={flowMapFunnel.id}
                  funnelName={flowMapFunnel.name}
                  onBack={() => { setFlowMapFunnel(null); setCompareFlowFunnel(null); }}
                />
                {compareFlowFunnel && (
                  <FunnelFlowCanvas
                    funnelId={compareFlowFunnel.id}
                    funnelName={compareFlowFunnel.name}
                    onBack={() => setCompareFlowFunnel(null)}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
      <>
      {/* AI Funnel Page Generator */}
      <AIFunnelGenerator
        onCreated={fetchAll}
        savedPrompts={funnels
          .filter(f => f.generation_context && f.generation_context.instructions)
          .map(f => ({
            funnelId: f.id,
            funnelName: f.name,
            instructions: f.generation_context.instructions || "",
            tones: f.generation_context.tones || [],
            referenceUrls: f.generation_context.referenceUrls || [],
            source: f.generation_context.source || "manual",
            generated_at: f.generation_context.generated_at || f.created_at,
          }))}
        onFunnelCreated={(funnel, context) => {
          setWorkflowFunnel(funnel);
          setWorkflowFunnelContext(context);
          setWorkflowStep("funnel-created");
          toast({ title: "Next step: Create a Flow Map", description: "Click 'Create Flow Map' in the workflow banner above, or switch to Flow Map tab for auto-generation." });
        }}
      />


      {/* Create funnel manually */}
      <div className="flex gap-2">
        <input
          value={newFunnelName}
          onChange={e => setNewFunnelName(e.target.value)}
          placeholder="New funnel name..."
          className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
          onKeyDown={e => e.key === "Enter" && createFunnel()}
        />
        <button onClick={createFunnel} disabled={!newFunnelName.trim()} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
          <Plus className="w-4 h-4" /> Create Funnel
        </button>
      </div>

      {/* Funnels list */}
      {funnels.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          No funnels yet. Create one above to get started.
        </div>
      ) : (
        <div className="space-y-3">
          {funnels.map(funnel => {
            const funnelPages = pages.filter(p => p.funnel_id === funnel.id);
            const isExpanded = expandedFunnel === funnel.id;
            return (
              <div key={funnel.id} className="bg-card border border-border rounded-xl overflow-hidden">
                <div
                  className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => setExpandedFunnel(isExpanded ? null : funnel.id)}
                  onDragOver={e => {
                    if (draggedPageId) {
                      e.preventDefault();
                      if (!isExpanded) setExpandedFunnel(funnel.id);
                    }
                  }}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-lg">{funnel.icon}</span>
                    <div>
                      <h3 className="font-semibold text-foreground text-sm">{funnel.name}</h3>
                      <p className="text-xs text-muted-foreground">{funnelPages.length} page{funnelPages.length !== 1 ? "s" : ""} · {funnel.status}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={e => { e.stopPropagation(); setFlowMapFunnel({ id: funnel.id, name: funnel.name }); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-purple-600 text-white hover:bg-purple-500 border border-purple-500 transition-colors"
                    >
                      <Map className="w-3.5 h-3.5" /> 🗺️ Flow Map
                    </button>
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        const ctx = funnel.generation_context;
                        if (ctx && ctx.instructions) {
                          const funnelContext: FunnelContext = {
                            instructions: ctx.instructions || "",
                            tones: ctx.tones || [],
                            description: ctx.description || funnel.description || "",
                            pages: ctx.pages || [],
                            referenceUrls: ctx.referenceUrls || [],
                          };
                          setWorkflowFunnelContext(funnelContext);
                        }
                        setFlowMapFunnel(null);
                        setGenerateFlowForFunnelId(funnel.id);
                        setActiveTab("flow-map");
                        toast({ title: "Flow Map tab opened", description: ctx?.instructions ? "Saved prompts loaded — use Auto-Generate for instant flow map" : "Create a flow map for this funnel" });
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-500 border border-emerald-500 transition-colors"
                    >
                      <Rocket className="w-3.5 h-3.5" /> Generate Flow
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); toggleFunnelStatus(funnel); }}
                      className={cn("px-2.5 py-1 rounded-md text-xs font-medium transition-colors",
                        funnel.status === "active" ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                          : funnel.status === "testing" ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      )}
                      title="Click to cycle: Draft → Testing → Active"
                    >
                      {funnel.status === "active" ? <><Globe className="w-3 h-3 inline mr-1" />Active</>
                        : funnel.status === "testing" ? <><FlaskConical className="w-3 h-3 inline mr-1" />Testing</>
                        : "Draft"}
                    </button>
                    <button onClick={e => { e.stopPropagation(); deleteFunnel(funnel.id); }} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  </div>
                </div>

                {/* Expanded content */}
                {isExpanded && (
                  <div className="border-t border-border px-4 py-4 space-y-3">
                    {/* Pages */}
                    {funnelPages.map((page, i) => (
                      <div
                        key={page.id}
                        draggable
                        onDragStart={e => handlePageDragStart(e, page.id)}
                        onDragOver={e => handlePageDragOver(e, funnel.id, i)}
                        onDrop={() => handlePageDrop(funnel.id, i)}
                        onDragEnd={() => { setDraggedPageId(null); setDragOverTarget(null); }}
                        className={cn(
                          "flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2.5 transition-all",
                          dragOverTarget?.funnelId === funnel.id && dragOverTarget?.index === i && "border-2 border-dashed border-primary bg-primary/5",
                          draggedPageId === page.id && "opacity-40",
                          draggedPageId !== page.id && !(dragOverTarget?.funnelId === funnel.id && dragOverTarget?.index === i) && "border-2 border-transparent"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <div className="cursor-grab active:cursor-grabbing flex items-center">
                            <GripVertical className="w-4 h-4 text-muted-foreground/50" />
                          </div>
                          <span className="text-xs font-mono text-muted-foreground w-5 text-center">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <div>
                            <p className="text-sm font-medium text-foreground">{page.title}</p>
                            {(page.page_content as any)?.is_external_link ? (
                              <p className="text-xs text-muted-foreground font-mono truncate max-w-[250px]">↗ {(page.page_content as any)?.external_url}</p>
                            ) : (
                              <p className="text-xs text-muted-foreground font-mono">/go/{page.slug}</p>
                            )}
                          </div>
                          {/* Shareable link row */}
                          {!(page.page_content as any)?.is_external_link && (
                            <div className="flex items-center gap-1.5 mt-1.5 bg-card/60 border border-border rounded px-2 py-1 max-w-fit">
                              <Globe className="w-3 h-3 text-primary shrink-0" />
                              <span className="text-[10px] font-mono text-muted-foreground truncate max-w-[280px]">
                                {getPublishedBaseUrl()}/go/{page.slug}
                              </span>
                              <button
                                onClick={e => { e.stopPropagation(); copyPageUrl(page.slug); }}
                                className="text-[10px] text-primary hover:text-primary/80 font-medium flex items-center gap-0.5 shrink-0"
                              >
                                <Copy className="w-3 h-3" /> Copy
                              </button>
                            </div>
                          )}
                          {/* Inline URL editor */}
                          {editingUrlPageId === page.id && (
                            <div className="flex items-center gap-2 mt-2" onClick={e => e.stopPropagation()}>
                              <input
                                value={inlineUrl}
                                onChange={e => setInlineUrl(e.target.value)}
                                placeholder="Paste destination URL (e.g. /sales or https://...)"
                                className="flex-1 bg-muted border border-border rounded px-2.5 py-1.5 text-xs font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                                autoFocus
                                onKeyDown={e => {
                                  if (e.key === "Enter") saveInlineUrl(page);
                                  if (e.key === "Escape") { setEditingUrlPageId(null); setInlineUrl(""); }
                                }}
                              />
                              <button onClick={() => saveInlineUrl(page)} className="px-2.5 py-1.5 bg-primary text-primary-foreground rounded text-xs font-medium hover:bg-primary/90">
                                Save
                              </button>
                              <button onClick={() => { setEditingUrlPageId(null); setInlineUrl(""); }} className="px-2.5 py-1.5 bg-muted text-muted-foreground rounded text-xs hover:bg-muted/80">
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              if (editingUrlPageId === page.id) {
                                setEditingUrlPageId(null);
                                setInlineUrl("");
                              } else {
                                setEditingUrlPageId(page.id);
                                setInlineUrl((page.page_content as any)?.external_url || "");
                              }
                            }}
                            title="Set destination URL"
                            className={cn("p-1.5 transition-colors", editingUrlPageId === page.id ? "text-primary" : "text-muted-foreground hover:text-primary")}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          {!(page.page_content as any)?.is_external_link ? (
                            <>
                              <button
                                onClick={e => {
                                  e.stopPropagation();
                                  window.location.href = `/go/${page.slug}?test`;
                                }}
                                title="Test mode"
                                className="p-1.5 text-yellow-500 hover:text-yellow-400 transition-colors"
                              >
                                <FlaskConical className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={e => {
                                  e.stopPropagation();
                                  window.location.href = page.is_published ? `/go/${page.slug}` : `/go/${page.slug}?test`;
                                }}
                                title={page.is_published ? "Preview" : "Preview (test mode)"}
                                className="p-1.5 text-muted-foreground hover:text-primary transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => copyPageUrl(page.slug)} title="Copy URL" className="p-1.5 text-muted-foreground hover:text-foreground transition-colors">
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => togglePublish(page)} title={page.is_published ? "Unpublish" : "Publish"} className={cn("p-1.5 transition-colors", page.is_published ? "text-emerald-400 hover:text-emerald-300" : "text-muted-foreground hover:text-foreground")}>
                                {page.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                              <button onClick={() => setEditingPage(page.id)} className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => togglePageLock(page)} title={page.locked ? "Unlock" : "Lock"} className={cn("p-1.5 transition-colors", page.locked ? "text-yellow-500 hover:text-yellow-400" : "text-muted-foreground hover:text-foreground")}>
                                {page.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                              </button>
                            </>
                          ) : (
                            <>
                              <a href={(() => { const u = (page.page_content as any)?.external_url || ""; return u.startsWith("http") ? u : `https://${u}`; })()} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} title="Preview link" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                                <Eye className="w-3.5 h-3.5" />
                              </a>
                              <button onClick={() => setEditingPage(page.id)} title="Edit page" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button onClick={() => togglePublish(page)} title={page.is_published ? "Unpublish" : "Publish"} className={cn("p-1.5 transition-colors", page.is_published ? "text-emerald-400 hover:text-emerald-300" : "text-muted-foreground hover:text-foreground")}>
                                {page.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                              <button onClick={() => togglePageLock(page)} title={page.locked ? "Unlock" : "Lock"} className={cn("p-1.5 transition-colors", page.locked ? "text-yellow-500 hover:text-yellow-400" : "text-muted-foreground hover:text-foreground")}>
                                {page.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                              </button>
                            </>
                          )}
                          <button onClick={() => deletePage(page.id)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Cross-funnel drop zone */}
                    {draggedPageId && (
                      <div
                        onDragOver={e => handleFunnelDragOver(e, funnel.id, funnelPages.length)}
                        onDrop={() => handlePageDrop(funnel.id, funnelPages.length)}
                        className={cn(
                          "border-2 border-dashed rounded-lg px-3 py-3 text-center text-xs text-muted-foreground transition-all",
                          dragOverTarget?.funnelId === funnel.id && dragOverTarget?.index === funnelPages.length
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-border"
                        )}
                      >
                        Drop page here
                      </div>
                    )}

                    {/* Add page form */}
                    {addingPage === funnel.id ? (
                      <div className="bg-muted/20 border border-border rounded-lg p-3 space-y-3">
                        <input
                          value={newPageTitle}
                          onChange={e => {
                            const title = e.target.value;
                            setNewPageTitle(title);
                            if (!newPageSlug || newPageSlug === newPageTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")) {
                              setNewPageSlug(title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
                            }
                          }}
                          placeholder="Page title"
                          className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                        <input
                          value={newPageUrl}
                          onChange={e => setNewPageUrl(e.target.value)}
                          placeholder="External URL (leave empty to create a funnel page)"
                          className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                        <input
                          value={newPageSlug}
                          onChange={e => setNewPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                          placeholder="custom-url-slug (optional for links)"
                          className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                        />
                        {newPageSlug.trim() && (
                          <div className="flex items-center gap-1.5 bg-card/60 border border-border rounded px-2.5 py-1.5">
                            <Globe className="w-3 h-3 text-primary shrink-0" />
                            <span className="text-xs font-mono text-foreground">{getPublishedBaseUrl()}/go/{newPageSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-")}</span>
                          </div>
                        )}
                        {newPageUrl.trim() ? (
                          <p className="text-xs text-muted-foreground">↗ This will link directly to <span className="font-mono text-foreground">{newPageUrl.trim()}</span></p>
                        ) : (
                          <>
                            <div className="grid grid-cols-3 gap-2">
                              {TEMPLATES.map(t => (
                                <button
                                  key={t.value}
                                  onClick={() => setNewPageTemplate(t.value)}
                                  className={cn("text-left p-2.5 rounded-lg border transition-all text-xs", newPageTemplate === t.value ? "border-primary bg-primary/10 text-foreground" : "border-border bg-muted/30 text-muted-foreground hover:border-primary/30")}
                                >
                                  <p className="font-medium">{t.label}</p>
                                  <p className="text-[10px] mt-0.5 opacity-70">{t.desc}</p>
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                        <div className="flex gap-2">
                          <button onClick={() => createPage(funnel.id)} disabled={!newPageTitle.trim() || (!newPageUrl.trim() && !newPageSlug.trim())} className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-50">
                            {newPageUrl.trim() ? "Add Link" : "Create Page"}
                          </button>
                          <button onClick={() => setAddingPage(null)} className="px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button onClick={() => setAddingPage(funnel.id)} className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors">
                        <Plus className="w-3.5 h-3.5" /> Add Page
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Recycle Bin */}
      {showRecycleBin && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Archive className="w-4 h-4" /> Recycle Bin
            </h3>
            {deletedPages.length > 0 && (
              <button
                onClick={async () => {
                  if (!confirm("Permanently delete all items in the recycle bin?")) return;
                  await Promise.all(deletedPages.map(p => supabase.from("funnel_pages").delete().eq("id", p.id)));
                  toast({ title: "Recycle bin emptied" });
                  fetchAll();
                }}
                className="text-xs text-destructive hover:text-destructive/80 transition-colors"
              >
                Empty Bin
              </button>
            )}
          </div>
          {deletedPages.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4 text-center">No deleted pages</p>
          ) : (
            <div className="space-y-2">
              {deletedPages.map(page => {
                const funnel = funnels.find(f => f.id === page.funnel_id);
                return (
                  <div key={page.id} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-foreground">{page.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {funnel?.name || "Unknown funnel"} · Deleted {new Date(page.deleted_at!).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => restorePage(page.id)} title="Restore" className="p-1.5 text-primary hover:text-primary/80 transition-colors">
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => permanentlyDeletePage(page.id)} title="Delete permanently" className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      </>
      )}
    </div>
  );
};

export default FunnelBuilderSection;
