import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Copy, Edit2, Eye, EyeOff, ExternalLink, Loader2, Lock, Plus, Save, Trash2, ArrowLeft, Unlock, X, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface StaticPage {
  id: string;
  slug: string;
  title: string;
  description: string;
  is_active: boolean;
  locked: boolean;
  page_content: Record<string, any>;
  created_at: string;
  updated_at: string;
}

interface FunnelPage {
  id: string;
  slug: string;
  title: string;
  template: string;
  is_published: boolean;
  locked: boolean;
  page_content: Record<string, any>;
  created_at: string;
  deleted_at: string | null;
}

// ... keep existing code (CONTENT_FIELDS)
const LINK_FIELD_KEYS = ["primary_cta_link", "secondary_cta_link", "bottom_cta_link"];

const CONTENT_FIELDS: { key: string; label: string; type: "text" | "textarea" | "boolean" | "link" }[] = [
  { key: "hero_badge", label: "Hero Badge Text", type: "text" },
  { key: "hero_headline", label: "Hero Headline", type: "text" },
  { key: "hero_headline_highlight", label: "Hero Highlight Word(s)", type: "text" },
  { key: "hero_subtitle", label: "Hero Subtitle", type: "textarea" },
  { key: "primary_cta_text", label: "Primary CTA Button Text", type: "text" },
  { key: "primary_cta_link", label: "Primary CTA Link", type: "link" },
  { key: "secondary_cta_text", label: "Secondary CTA Button Text", type: "text" },
  { key: "secondary_cta_link", label: "Secondary CTA Link", type: "link" },
  { key: "features_title", label: "Features Section Title", type: "text" },
  { key: "features_title_highlight", label: "Features Title Highlight", type: "text" },
  { key: "features_subtitle", label: "Features Subtitle", type: "text" },
  { key: "show_trial_form", label: "Show Trial Signup Form", type: "boolean" },
  { key: "show_trial_banner", label: "Show Trial Countdown Banner", type: "boolean" },
  { key: "show_pricing", label: "Show Pricing Section", type: "boolean" },
  { key: "show_contact_form", label: "Show Contact Form", type: "boolean" },
  { key: "bottom_cta_title", label: "Bottom CTA Title", type: "text" },
  { key: "bottom_cta_subtitle", label: "Bottom CTA Subtitle", type: "text" },
  { key: "bottom_cta_button", label: "Bottom CTA Button Text", type: "text" },
  { key: "bottom_cta_link", label: "Bottom CTA Link", type: "link" },
  { key: "contact_email", label: "Contact Email (for enquiries)", type: "text" },
  { key: "social_proof_text", label: "Social Proof Quote", type: "textarea" },
  { key: "social_proof_author", label: "Social Proof Author", type: "text" },
];

const PageManagerSection = () => {
  const [pages, setPages] = useState<StaticPage[]>([]);
  const [funnelPages, setFunnelPages] = useState<FunnelPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPage, setEditingPage] = useState<StaticPage | null>(null);
  const [editingFunnel, setEditingFunnel] = useState<FunnelPage | null>(null);
  const [editContent, setEditContent] = useState<Record<string, any>>({});
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [copySlug, setCopySlug] = useState("");
  const [copyTitle, setCopyTitle] = useState("");
  const [showCopyDialog, setShowCopyDialog] = useState<string | null>(null);
  const [copySource, setCopySource] = useState<"static" | "funnel">("static");
  const [filter, setFilter] = useState<"all" | "static" | "funnel">("all");

  // Build link options from all pages
  const linkOptions = useMemo(() => {
    const options: { label: string; value: string }[] = [];
    pages.forEach(p => {
      options.push({ label: `📄 ${p.title} (/${p.slug})`, value: `/${p.slug}` });
    });
    funnelPages.forEach(fp => {
      const isExt = (fp.page_content as any)?.is_external_link;
      if (!isExt) {
        options.push({ label: `🚀 ${fp.title} (/go/${fp.slug})`, value: `/go/${fp.slug}` });
      }
    });
    // Common app routes
    options.push({ label: "🔐 Login (/auth)", value: "/auth" });
    options.push({ label: "🏠 Home (/)", value: "/" });
    return options;
  }, [pages, funnelPages]);

  useEffect(() => { fetchPages(); }, []);

  const fetchPages = async () => {
    setLoading(true);
    const [{ data: staticData }, { data: funnelData }] = await Promise.all([
      supabase.from("static_pages").select("*").order("created_at"),
      supabase.from("funnel_pages").select("*").is("deleted_at", null).order("sort_order"),
    ]);
    setPages((staticData as any[]) || []);
    setFunnelPages((funnelData as any[]) || []);
    setLoading(false);
  };

  const startEditing = (page: StaticPage) => {
    if (page.locked) { toast({ title: "Page is locked", variant: "destructive" }); return; }
    setEditingPage(page);
    setEditContent(page.page_content || {});
    setEditTitle(page.title);
    setEditDesc(page.description);
  };

  const handleSave = async () => {
    if (!editingPage) return;
    setSaving(true);
    const { error } = await supabase
      .from("static_pages")
      .update({
        title: editTitle,
        description: editDesc,
        page_content: editContent,
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", editingPage.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Page saved" });
      setEditingPage(null);
      fetchPages();
    }
    setSaving(false);
  };

  const toggleActive = async (page: StaticPage) => {
    if (page.locked) { toast({ title: "Page is locked", variant: "destructive" }); return; }
    await supabase.from("static_pages").update({ is_active: !page.is_active } as any).eq("id", page.id);
    toast({ title: page.is_active ? "Page deactivated" : "Page activated" });
    fetchPages();
  };

  const toggleLock = async (page: StaticPage) => {
    await supabase.from("static_pages").update({ locked: !page.locked } as any).eq("id", page.id);
    toast({ title: page.locked ? "Page unlocked" : "Page locked" });
    fetchPages();
  };

  const toggleFunnelPublish = async (fp: FunnelPage) => {
    if (fp.locked) { toast({ title: "Page is locked", variant: "destructive" }); return; }
    await supabase.from("funnel_pages").update({ is_published: !fp.is_published } as any).eq("id", fp.id);
    toast({ title: fp.is_published ? "Funnel page unpublished" : "Funnel page published" });
    fetchPages();
  };

  const toggleFunnelLock = async (fp: FunnelPage) => {
    await supabase.from("funnel_pages").update({ locked: !fp.locked } as any).eq("id", fp.id);
    toast({ title: fp.locked ? "Funnel page unlocked" : "Funnel page locked" });
    fetchPages();
  };

  // Funnel page editing
  const startEditingFunnel = (fp: FunnelPage) => {
    if (fp.locked) { toast({ title: "Page is locked", variant: "destructive" }); return; }
    setEditingFunnel(fp);
    setEditContent(fp.page_content || {});
    setEditTitle(fp.title);
  };

  const handleSaveFunnel = async () => {
    if (!editingFunnel) return;
    setSaving(true);
    const { error } = await supabase
      .from("funnel_pages")
      .update({
        title: editTitle,
        page_content: editContent,
        updated_at: new Date().toISOString(),
      } as any)
      .eq("id", editingFunnel.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Funnel page saved" });
      setEditingFunnel(null);
      fetchPages();
    }
    setSaving(false);
  };

  const deleteFunnelPage = async (fp: FunnelPage) => {
    if (fp.locked) { toast({ title: "Page is locked", variant: "destructive" }); return; }
    if (!confirm(`Move "${fp.title}" to recycle bin?`)) return;
    await supabase.from("funnel_pages").update({ deleted_at: new Date().toISOString() } as any).eq("id", fp.id);
    toast({ title: "Moved to recycle bin" });
    fetchPages();
  };

  const copyPage = async () => {
    if (!copySlug.trim() || !copyTitle.trim() || !showCopyDialog) return;
    const slug = copySlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-");

    if (copySource === "funnel") {
      const source = funnelPages.find(p => p.id === showCopyDialog);
      if (!source) return;
      const { error } = await supabase.from("funnel_pages").insert({
        funnel_id: (source as any).funnel_id,
        created_by: (source as any).created_by,
        slug,
        title: copyTitle.trim(),
        template: source.template,
        page_content: source.page_content,
        sort_order: funnelPages.length,
      } as any);
      if (error) {
        toast({ title: "Error", description: error.message.includes("unique") ? "Slug already in use" : error.message, variant: "destructive" });
        return;
      }
    } else {
      const source = pages.find(p => p.id === showCopyDialog);
      if (!source) return;
      const { error } = await supabase.from("static_pages").insert({
        slug,
        title: copyTitle.trim(),
        description: source.description,
        page_content: source.page_content,
      } as any);
      if (error) {
        toast({ title: "Error", description: error.message.includes("unique") ? "Slug already exists" : error.message, variant: "destructive" });
        return;
      }
    }
    toast({ title: "Page copied" });
    setShowCopyDialog(null);
    setCopySlug("");
    setCopyTitle("");
    fetchPages();
  };

  const deletePage = async (page: StaticPage) => {
    if (page.locked) { toast({ title: "Page is locked", variant: "destructive" }); return; }
    if (["sales", "checkitout"].includes(page.slug)) {
      toast({ title: "Cannot delete", description: "Core pages cannot be deleted.", variant: "destructive" });
      return;
    }
    if (!confirm(`Delete page "${page.title}"?`)) return;
    await supabase.from("static_pages").delete().eq("id", page.id);
    toast({ title: "Page deleted" });
    fetchPages();
  };

  if (loading) {
    return <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>;
  }

  // Funnel page content fields (dynamic based on page_content keys)
  const FUNNEL_CONTENT_FIELDS = editingFunnel ? Object.keys(editContent).filter(k => typeof editContent[k] === "string" || typeof editContent[k] === "boolean").map(k => ({
    key: k,
    label: k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()),
    type: (typeof editContent[k] === "boolean" ? "boolean" : (LINK_FIELD_KEYS.includes(k) || k.endsWith("_link") || k.endsWith("_url") ? "link" : (String(editContent[k] || "").length > 80 ? "textarea" : "text"))) as "text" | "textarea" | "boolean" | "link",
  })) : [];

  if (editingFunnel) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <button onClick={() => setEditingFunnel(null)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Pages
          </button>
          <button onClick={handleSaveFunnel} disabled={saving || editingFunnel.locked} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
            <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-bold text-foreground flex items-center gap-2">
            <Rocket className="w-4 h-4 text-primary" /> Funnel Page Settings
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Page Title</label>
              <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Slug (URL path)</label>
              <Input value={`/go/${editingFunnel.slug}`} disabled className="h-9 text-sm font-mono opacity-60" />
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span>Template: <span className="font-medium text-foreground capitalize">{editingFunnel.template}</span></span>
            <span>{editingFunnel.is_published ? "🟢 Published" : "🔴 Unpublished"}</span>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-bold text-foreground">Page Content</h3>
          <div className="space-y-4">
            {FUNNEL_CONTENT_FIELDS.map(field => {
              const value = editContent[field.key];
              if (field.type === "boolean") {
                return (
                  <div key={field.key} className="flex items-center justify-between py-1">
                    <label className="text-sm text-foreground">{field.label}</label>
                    <Switch
                      checked={!!value}
                      onCheckedChange={v => setEditContent(prev => ({ ...prev, [field.key]: v }))}
                    />
                  </div>
                );
              }
              if (field.type === "link") {
                const currentVal = value || "";
                const isKnownLink = linkOptions.some(o => o.value === currentVal);
                return (
                  <div key={field.key}>
                    <label className="text-xs text-muted-foreground mb-1 block">{field.label}</label>
                    <div className="flex gap-2">
                      <Select
                        value={isKnownLink ? currentVal : "__custom__"}
                        onValueChange={v => {
                          if (v !== "__custom__") setEditContent(prev => ({ ...prev, [field.key]: v }));
                        }}
                      >
                        <SelectTrigger className="h-9 text-sm flex-1">
                          <SelectValue placeholder="Choose a page…" />
                        </SelectTrigger>
                        <SelectContent>
                          {linkOptions.map(opt => (
                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                          ))}
                          <SelectItem value="__custom__">✏️ Custom URL</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {(!isKnownLink || currentVal === "") && (
                      <Input
                        value={currentVal}
                        onChange={e => setEditContent(prev => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder="/custom-path or https://..."
                        className="h-9 text-sm mt-1.5 font-mono"
                      />
                    )}
                  </div>
                );
              }
              return (
                <div key={field.key}>
                  <label className="text-xs text-muted-foreground mb-1 block">{field.label}</label>
                  {field.type === "textarea" ? (
                    <Textarea
                      value={value || ""}
                      onChange={e => setEditContent(prev => ({ ...prev, [field.key]: e.target.value }))}
                      className="text-sm min-h-[80px] resize-none"
                    />
                  ) : (
                    <Input
                      value={value || ""}
                      onChange={e => setEditContent(prev => ({ ...prev, [field.key]: e.target.value }))}
                      className="h-9 text-sm"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (editingPage) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <button onClick={() => setEditingPage(null)} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Pages
          </button>
          <button onClick={handleSave} disabled={saving || editingPage.locked} className="flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
            <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-bold text-foreground">Page Settings</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Page Title</label>
              <Input value={editTitle} onChange={e => setEditTitle(e.target.value)} className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Slug (URL path)</label>
              <Input value={editingPage.slug} disabled className="h-9 text-sm font-mono opacity-60" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Description</label>
            <Input value={editDesc} onChange={e => setEditDesc(e.target.value)} className="h-9 text-sm" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-bold text-foreground">Page Content</h3>
          <div className="space-y-4">
            {CONTENT_FIELDS.map(field => {
              const value = editContent[field.key];
              if (field.type === "boolean") {
                return (
                  <div key={field.key} className="flex items-center justify-between py-1">
                    <label className="text-sm text-foreground">{field.label}</label>
                    <Switch
                      checked={!!value}
                      onCheckedChange={v => setEditContent(prev => ({ ...prev, [field.key]: v }))}
                    />
                  </div>
                );
              }
              if (field.type === "link") {
                const currentVal = value || "";
                const isKnownLink = linkOptions.some(o => o.value === currentVal);
                return (
                  <div key={field.key}>
                    <label className="text-xs text-muted-foreground mb-1 block">{field.label}</label>
                    <div className="flex gap-2">
                      <Select
                        value={isKnownLink ? currentVal : "__custom__"}
                        onValueChange={v => {
                          if (v !== "__custom__") setEditContent(prev => ({ ...prev, [field.key]: v }));
                        }}
                      >
                        <SelectTrigger className="h-9 text-sm flex-1">
                          <SelectValue placeholder="Choose a page…" />
                        </SelectTrigger>
                        <SelectContent>
                          {linkOptions.map(opt => (
                            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                          ))}
                          <SelectItem value="__custom__">✏️ Custom URL</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {(!isKnownLink || currentVal === "") && (
                      <Input
                        value={currentVal}
                        onChange={e => setEditContent(prev => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder="/custom-path or https://..."
                        className="h-9 text-sm mt-1.5 font-mono"
                      />
                    )}
                  </div>
                );
              }
              return (
                <div key={field.key}>
                  <label className="text-xs text-muted-foreground mb-1 block">{field.label}</label>
                  {field.type === "textarea" ? (
                    <Textarea
                      value={value || ""}
                      onChange={e => setEditContent(prev => ({ ...prev, [field.key]: e.target.value }))}
                      className="text-sm min-h-[80px] resize-none"
                    />
                  ) : (
                    <Input
                      value={value || ""}
                      onChange={e => setEditContent(prev => ({ ...prev, [field.key]: e.target.value }))}
                      className="h-9 text-sm"
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  const showStatic = filter === "all" || filter === "static";
  const showFunnel = filter === "all" || filter === "funnel";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">📄 Page Manager</h2>
        <p className="text-xs text-muted-foreground">Edit, copy, and manage all static & funnel pages</p>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2">
        {(["all", "static", "funnel"] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-medium border transition-colors",
              filter === f ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:text-foreground"
            )}
          >
            {f === "all" ? `All (${pages.length + funnelPages.length})` : f === "static" ? `📄 Static (${pages.length})` : `🚀 Funnel (${funnelPages.length})`}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {/* Static pages */}
        {showStatic && pages.map(page => {
          const isBackup = page.slug.startsWith("funnel-backup-");
          return (
          <div key={page.id} className={cn("bg-card border border-border rounded-xl px-4 py-3 flex items-center justify-between", isBackup && "border-amber-500/30 bg-amber-500/5")}>
            <div className="flex items-center gap-3">
              <span className={cn("w-2 h-2 rounded-full", page.is_active ? "bg-emerald-500" : "bg-muted-foreground/40")} />
              <div>
                <h3 className="font-semibold text-foreground text-sm">{page.title}</h3>
                <p className="text-xs text-muted-foreground font-mono">/{page.slug}</p>
              </div>
              {isBackup ? (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/20 text-amber-400">🔒 Backup</span>
              ) : (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground">Static</span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <button onClick={() => toggleLock(page)} title={page.locked ? "Unlock" : "Lock"} className={cn("p-1.5 transition-colors", page.locked ? "text-amber-400 hover:text-amber-300" : "text-muted-foreground hover:text-foreground")}>
                {page.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              </button>
              <a href={`/${page.slug}`} target="_blank" rel="noopener noreferrer" title="Preview" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button onClick={() => toggleActive(page)} title={page.is_active ? "Deactivate" : "Activate"} className={cn("p-1.5 transition-colors", page.locked ? "opacity-40 cursor-not-allowed" : "", page.is_active ? "text-emerald-400 hover:text-emerald-300" : "text-muted-foreground hover:text-foreground")}>
                {page.is_active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
              <button onClick={() => { setShowCopyDialog(page.id); setCopySource("static"); setCopyTitle(`${page.title} (Copy)`); setCopySlug(""); }} title="Duplicate page" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => startEditing(page)} title="Edit page" className={cn("p-1.5 text-muted-foreground hover:text-primary transition-colors", page.locked && "opacity-40 cursor-not-allowed")}>
                <Edit2 className="w-3.5 h-3.5" />
              </button>
              {!["sales", "checkitout"].includes(page.slug) && (
                <button onClick={() => deletePage(page)} title="Delete page" className={cn("p-1.5 text-muted-foreground hover:text-destructive transition-colors", page.locked && "opacity-40 cursor-not-allowed")}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          );
        })}

        {/* Funnel pages */}
        {showFunnel && funnelPages.map(fp => {
          const isExternal = (fp.page_content as any)?.is_external_link;
          return (
            <div key={fp.id} className="bg-card border border-border rounded-xl px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className={cn("w-2 h-2 rounded-full", fp.is_published ? "bg-emerald-500" : "bg-muted-foreground/40")} />
                <div>
                  <h3 className="font-semibold text-foreground text-sm">{fp.title}</h3>
                  {isExternal ? (
                    <p className="text-xs text-muted-foreground font-mono truncate max-w-[250px]">↗ {(fp.page_content as any)?.external_url}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground font-mono">/go/{fp.slug}</p>
                  )}
                </div>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary flex items-center gap-1">
                  <Rocket className="w-3 h-3" /> Funnel
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground capitalize">{fp.template}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => toggleFunnelLock(fp)} title={fp.locked ? "Unlock" : "Lock"} className={cn("p-1.5 transition-colors", fp.locked ? "text-amber-400 hover:text-amber-300" : "text-muted-foreground hover:text-foreground")}>
                  {fp.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                {!isExternal && (
                  <a href={`/go/${fp.slug}?test`} target="_blank" rel="noopener noreferrer" title="Preview (test mode)" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {isExternal && (fp.page_content as any)?.external_url && (
                  <a href={(fp.page_content as any).external_url.startsWith("http") ? (fp.page_content as any).external_url : `https://${(fp.page_content as any).external_url}`} target="_blank" rel="noopener noreferrer" title="Open external link" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button onClick={() => toggleFunnelPublish(fp)} title={fp.is_published ? "Unpublish" : "Publish"} className={cn("p-1.5 transition-colors", fp.locked ? "opacity-40 cursor-not-allowed" : "", fp.is_published ? "text-emerald-400 hover:text-emerald-300" : "text-muted-foreground hover:text-foreground")}>
                  {fp.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button onClick={() => { setShowCopyDialog(fp.id); setCopySource("funnel"); setCopyTitle(`${fp.title} (Copy)`); setCopySlug(""); }} title="Duplicate" className="p-1.5 text-muted-foreground hover:text-primary transition-colors">
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => startEditingFunnel(fp)} title="Edit page" className={cn("p-1.5 text-muted-foreground hover:text-primary transition-colors", fp.locked && "opacity-40 cursor-not-allowed")}>
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                {!fp.locked && (
                  <button onClick={() => deleteFunnelPage(fp)} title="Move to recycle bin" className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {pages.length === 0 && funnelPages.length === 0 && (
          <p className="text-center text-muted-foreground py-6 text-sm">No pages found.</p>
        )}
      </div>

      {/* Copy dialog */}
      {showCopyDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowCopyDialog(null)}>
          <div className="bg-card border border-border rounded-xl p-5 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-foreground text-sm">Duplicate Page</h3>
              <button onClick={() => setShowCopyDialog(null)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Page Title</label>
              <Input value={copyTitle} onChange={e => setCopyTitle(e.target.value)} className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">URL Slug</label>
              <Input
                value={copySlug}
                onChange={e => setCopySlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                placeholder="new-page-slug"
                className="h-9 text-sm font-mono"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowCopyDialog(null)} className="px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80">Cancel</button>
              <button onClick={copyPage} disabled={!copySlug.trim() || !copyTitle.trim()} className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-50">Create Copy</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PageManagerSection;
