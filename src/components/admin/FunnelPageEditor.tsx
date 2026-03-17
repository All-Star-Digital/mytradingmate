import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Save, Eye, ExternalLink, Copy, Bold } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AIPageEditAssistant from "./AIPageEditAssistant";
import InlineEmojiButton from "./InlineEmojiButton";
import HeroColorPicker from "./HeroColorPicker";
import FunnelVisualEditor from "./FunnelVisualEditor";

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
}

interface Props {
  page: FunnelPage;
  onBack: () => void;
}

const extractLinkedSlug = (value?: string) => {
  if (!value?.trim()) return "";

  try {
    const raw = value.trim();
    const normalized = raw.startsWith("http://") || raw.startsWith("https://")
      ? raw
      : raw.startsWith("/")
        ? `https://example.com${raw}`
        : `https://${raw}`;

    const url = new URL(normalized);
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length === 0) return "";

    if (parts[0] === "go" && parts[1]) return parts[1].toLowerCase();
    return parts[0].toLowerCase();
  } catch {
    return "";
  }
};

const normalizeLinkedContent = (sourceContent: Record<string, any>, fallbackUrl: string) => {
  const rawCtaUrl = sourceContent.cta_url || sourceContent.primary_cta_link || sourceContent.bottom_cta_link || fallbackUrl || "/sales";
  const normalizedCtaUrl = typeof rawCtaUrl === "string" && rawCtaUrl.startsWith("#")
    ? (fallbackUrl || "/sales")
    : rawCtaUrl;

  return {
    headline: sourceContent.headline || sourceContent.hero_headline || "",
    subheadline: sourceContent.subheadline || sourceContent.hero_subtitle || "",
    body: sourceContent.body || sourceContent.features_subtitle || "",
    cta_text: sourceContent.cta_text || sourceContent.primary_cta_text || sourceContent.bottom_cta_button || "Start Free Trial",
    cta_url: normalizedCtaUrl || "/auth",
    hero_color: sourceContent.hero_color || "hsl(217, 91%, 60%)",
    features: Array.isArray(sourceContent.features) ? sourceContent.features : [],
    extra_sections: Array.isArray(sourceContent.extra_sections) ? sourceContent.extra_sections : [],
    block_order: Array.isArray(sourceContent.block_order) ? sourceContent.block_order : undefined,
    utm_source: sourceContent.utm_source,
    utm_medium: sourceContent.utm_medium,
    utm_campaign: sourceContent.utm_campaign,
    utm_content: sourceContent.utm_content,
    utm_term: sourceContent.utm_term,
  };
};

const FunnelPageEditor = ({ page, onBack }: Props) => {
  const [content, setContent] = useState<any>(page.page_content || {});
  const [title, setTitle] = useState(page.title);
  const [slug, setSlug] = useState(page.slug);
  const [template, setTemplate] = useState(page.template);
  const [saving, setSaving] = useState(false);
  const [features, setFeatures] = useState<{ icon: string; title: string; desc: string }[]>(content.features || []);

  const updateContent = (key: string, value: any) => {
    setContent((prev: any) => ({ ...prev, [key]: value }));
  };

  const handleAIApply = (updates: any) => {
    if (updates.title) setTitle(updates.title);
    const newContent = { ...content };
    if (updates.headline) newContent.headline = updates.headline;
    if (updates.subheadline) newContent.subheadline = updates.subheadline;
    if (updates.body) newContent.body = updates.body;
    if (updates.cta_text) newContent.cta_text = updates.cta_text;
    if (updates.cta_url) newContent.cta_url = updates.cta_url;
    if (updates.hero_color) newContent.hero_color = updates.hero_color;
    if (updates.utm_source !== undefined) newContent.utm_source = updates.utm_source;
    if (updates.utm_medium !== undefined) newContent.utm_medium = updates.utm_medium;
    if (updates.utm_campaign !== undefined) newContent.utm_campaign = updates.utm_campaign;
    if (updates.utm_content !== undefined) newContent.utm_content = updates.utm_content;
    if (updates.utm_term !== undefined) newContent.utm_term = updates.utm_term;
    setContent(newContent);
    if (updates.features) setFeatures(updates.features);
  };

  useEffect(() => {
    const hasEditableContent = Boolean(
      (typeof content.headline === "string" && content.headline.trim()) ||
      (typeof content.subheadline === "string" && content.subheadline.trim()) ||
      (typeof content.body === "string" && content.body.trim()) ||
      (content.extra_sections || []).length,
    );
    if (template !== "external-link" || hasEditableContent) return;

    const linkedSlug = extractLinkedSlug(content.external_url || content.cta_url);
    if (!linkedSlug) return;

    let cancelled = false;

    const loadLinkedPageContent = async () => {
      const { data: staticPage } = await supabase
        .from("static_pages")
        .select("title, page_content")
        .eq("slug", linkedSlug)
        .eq("is_active", true)
        .maybeSingle();

      let sourceTitle = staticPage?.title as string | undefined;
      let sourceContent = (staticPage?.page_content || null) as Record<string, any> | null;

      if (!sourceContent) {
        const { data: funnelPage } = await supabase
          .from("funnel_pages")
          .select("title, page_content")
          .eq("slug", linkedSlug)
          .is("deleted_at", null)
          .maybeSingle();

        sourceTitle = funnelPage?.title;
        sourceContent = (funnelPage?.page_content || null) as Record<string, any> | null;
      }

      if (!sourceContent || cancelled) return;

      setContent((prev: Record<string, any>) => {
        const fallbackUrl = prev.external_url || prev.cta_url || "/sales";
        const normalizedContent = normalizeLinkedContent(sourceContent as Record<string, any>, fallbackUrl);

        return {
          ...normalizedContent,
          ...prev,
          headline: prev.headline || normalizedContent.headline,
          subheadline: prev.subheadline || normalizedContent.subheadline,
          body: prev.body || normalizedContent.body,
          cta_text: prev.cta_text || normalizedContent.cta_text,
          cta_url: prev.cta_url || normalizedContent.cta_url,
          hero_color: prev.hero_color || normalizedContent.hero_color,
          features: Array.isArray(prev.features) && prev.features.length > 0 ? prev.features : normalizedContent.features,
          extra_sections: Array.isArray(prev.extra_sections) && prev.extra_sections.length > 0 ? prev.extra_sections : normalizedContent.extra_sections,
          is_external_link: false,
          external_url: prev.external_url || fallbackUrl,
        };
      });
      setFeatures(Array.isArray(sourceContent.features) ? sourceContent.features : []);
      setTemplate("hero-cta");
      if (sourceTitle && title === page.title) setTitle(sourceTitle);
      toast({ title: "Linked page content loaded", description: `Imported content from ${linkedSlug} so you can edit it here.` });
    };

    loadLinkedPageContent();

    return () => {
      cancelled = true;
    };
  }, [template, content.headline, content.subheadline, content.body, content.extra_sections, content.external_url, content.cta_url, title, page.title]);

  const save = async () => {
    setSaving(true);
    const updatedContent = { ...content, features };
    const { error } = await supabase.from("funnel_pages").update({
      title,
      slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
      template,
      page_content: updatedContent,
    } as any).eq("id", page.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Page saved" });
    }
    setSaving(false);
  };

  const previewUrl = `${window.location.origin}/go/${slug}`;

  const copyUtmUrl = () => {
    const params = new URLSearchParams();
    if (content.utm_source) params.set("utm_source", content.utm_source);
    if (content.utm_medium) params.set("utm_medium", content.utm_medium);
    if (content.utm_campaign) params.set("utm_campaign", content.utm_campaign);
    if (content.utm_content) params.set("utm_content", content.utm_content);
    if (content.utm_term) params.set("utm_term", content.utm_term);
    const url = params.toString() ? `${previewUrl}?${params}` : previewUrl;
    navigator.clipboard.writeText(url);
    toast({ title: "UTM URL copied" });
  };

  const addFeature = () => {
    setFeatures(prev => [...prev, { icon: "✨", title: "", desc: "" }]);
  };

  const updateFeature = (idx: number, field: string, value: string) => {
    setFeatures(prev => prev.map((f, i) => i === idx ? { ...f, [field]: value } : f));
  };

  const removeFeature = (idx: number) => {
    setFeatures(prev => prev.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1.5 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-foreground">Edit Page</h2>
            <p className="text-xs text-muted-foreground font-mono">/go/{slug}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs hover:text-foreground transition-colors">
            <Eye className="w-3.5 h-3.5" /> Preview
          </a>
          <button onClick={save} disabled={saving} className="flex items-center gap-1.5 px-4 py-1.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors">
            <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      <Tabs defaultValue="visual" className="w-full">
        <TabsList className="w-full flex-wrap">
          <TabsTrigger value="visual" className="flex-1">🎨 Visual Editor</TabsTrigger>
          <TabsTrigger value="ai-assist" className="flex-1">✨ AI Assist</TabsTrigger>
          <TabsTrigger value="content" className="flex-1">Content</TabsTrigger>
          <TabsTrigger value="typography" className="flex-1">🔤 Typography</TabsTrigger>
          <TabsTrigger value="features" className="flex-1">Features List</TabsTrigger>
          <TabsTrigger value="utm" className="flex-1">UTM & Tracking</TabsTrigger>
          <TabsTrigger value="settings" className="flex-1">Settings</TabsTrigger>
        </TabsList>

        <TabsContent value="visual" className="mt-4">
          <FunnelVisualEditor
            content={content}
            features={features}
            onContentChange={updateContent}
            onFeaturesChange={setFeatures}
          />
        </TabsContent>

        <TabsContent value="ai-assist" className="mt-4">
          <AIPageEditAssistant
            currentContent={content}
            currentTitle={title}
            onApply={handleAIApply}
          />
        </TabsContent>

        <TabsContent value="content" className="space-y-4 mt-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Page Title</Label>
              <Input value={title} onChange={e => setTitle(e.target.value)} />
            </div>
            <div>
              <Label>URL Slug</Label>
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">/go/</span>
                <Input value={slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} className="font-mono" />
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label>Headline</Label>
              <InlineEmojiButton onInsert={emoji => updateContent("headline", (content.headline || "") + emoji)} />
            </div>
            <Input value={content.headline || ""} onChange={e => updateContent("headline", e.target.value)} placeholder="Your bold headline here..." />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label>Subheadline</Label>
              <InlineEmojiButton onInsert={emoji => updateContent("subheadline", (content.subheadline || "") + emoji)} />
            </div>
            <Input value={content.subheadline || ""} onChange={e => updateContent("subheadline", e.target.value)} placeholder="Supporting text below the headline..." />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <Label>Body Text</Label>
              <InlineEmojiButton onInsert={emoji => updateContent("body", (content.body || "") + emoji)} />
            </div>
            <Textarea value={content.body || ""} onChange={e => updateContent("body", e.target.value)} placeholder="Main content for the page..." rows={5} />
          </div>

          {/* Extra sections */}
          {(content.extra_sections || []).map((section: any, i: number) => (
            <div key={section.id || i} className="bg-muted/20 border border-border rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Extra Section {i + 1}</Label>
                <div className="flex items-center gap-1">
                  <InlineEmojiButton onInsert={emoji => {
                    const updated = [...(content.extra_sections || [])];
                    updated[i] = { ...updated[i], text: (updated[i].text || "") + emoji };
                    updateContent("extra_sections", updated);
                  }} />
                  <button onClick={() => updateContent("extra_sections", (content.extra_sections || []).filter((_: any, idx: number) => idx !== i))} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                    <span className="text-xs">✕</span>
                  </button>
                </div>
              </div>
              <Textarea value={section.text || ""} onChange={e => {
                const updated = [...(content.extra_sections || [])];
                updated[i] = { ...updated[i], text: e.target.value };
                updateContent("extra_sections", updated);
              }} placeholder="Additional text section..." rows={3} />
              <div className="flex items-center gap-2 flex-wrap">
                <Select value={section.font || "Inter"} onValueChange={v => {
                  const updated = [...(content.extra_sections || [])];
                  updated[i] = { ...updated[i], font: v };
                  updateContent("extra_sections", updated);
                }}>
                  <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Inter", "JetBrains Mono", "Georgia", "Playfair Display", "Oswald", "Raleway", "Merriweather", "Roboto Slab", "Montserrat", "Poppins"].map(f => (
                      <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={section.size || "base"} onValueChange={v => {
                  const updated = [...(content.extra_sections || [])];
                  updated[i] = { ...updated[i], size: v };
                  updateContent("extra_sections", updated);
                }}>
                  <SelectTrigger className="h-8 text-xs w-20"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[{ value: "xs", label: "XS" }, { value: "sm", label: "SM" }, { value: "base", label: "Base" }, { value: "lg", label: "LG" }, { value: "xl", label: "XL" }].map(s => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button onClick={() => {
                  const updated = [...(content.extra_sections || [])];
                  updated[i] = { ...updated[i], bold: !updated[i].bold };
                  updateContent("extra_sections", updated);
                }} className={cn("h-8 px-2.5 rounded text-xs font-bold border transition-colors", section.bold ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border")}>
                  B
                </button>
              </div>
            </div>
          ))}
          <button onClick={() => {
            const newSection = { id: crypto.randomUUID(), text: "", font: "Inter", size: "base", bold: false };
            updateContent("extra_sections", [...(content.extra_sections || []), newSection]);
          }} className="text-xs text-primary hover:text-primary/80 transition-colors flex items-center gap-1">
            + Add Text Section
          </button>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between">
                <Label>CTA Button Text</Label>
                <InlineEmojiButton onInsert={emoji => updateContent("cta_text", (content.cta_text || "Start Free Trial") + emoji)} />
              </div>
              <Input value={content.cta_text || "Start Free Trial"} onChange={e => updateContent("cta_text", e.target.value)} />
            </div>
            <div>
              <Label>CTA Button URL</Label>
              <Input value={content.cta_url || "/auth"} onChange={e => updateContent("cta_url", e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Hero Accent Color</Label>
            <HeroColorPicker
              value={content.hero_color || "hsl(217, 91%, 60%)"}
              onChange={color => updateContent("hero_color", color)}
            />
          </div>
        </TabsContent>

        <TabsContent value="typography" className="space-y-5 mt-4">
          <p className="text-xs text-muted-foreground">Control fonts, sizes, and bold styling for your landing page text.</p>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Headline Font</Label>
              <Select value={content.headline_font || "Inter"} onValueChange={v => updateContent("headline_font", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["Inter", "JetBrains Mono", "Georgia", "Playfair Display", "Oswald", "Raleway", "Merriweather", "Roboto Slab", "Montserrat", "Poppins"].map(f => (
                    <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Body Font</Label>
              <Select value={content.body_font || "Inter"} onValueChange={v => updateContent("body_font", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["Inter", "JetBrains Mono", "Georgia", "Merriweather", "Roboto", "Lato", "Open Sans", "Source Sans Pro", "Nunito", "Poppins"].map(f => (
                    <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Headline Size</Label>
              <Select value={content.headline_size || "5xl"} onValueChange={v => updateContent("headline_size", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[{ value: "2xl", label: "Small" }, { value: "3xl", label: "Medium" }, { value: "4xl", label: "Large" }, { value: "5xl", label: "XL" }, { value: "6xl", label: "XXL" }].map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Subheadline Size</Label>
              <Select value={content.subheadline_size || "xl"} onValueChange={v => updateContent("subheadline_size", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[{ value: "sm", label: "Small" }, { value: "base", label: "Base" }, { value: "lg", label: "Large" }, { value: "xl", label: "XL" }, { value: "2xl", label: "2XL" }].map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Body Size</Label>
              <Select value={content.body_size || "sm"} onValueChange={v => updateContent("body_size", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[{ value: "xs", label: "XS" }, { value: "sm", label: "Small" }, { value: "base", label: "Base" }, { value: "lg", label: "Large" }].map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-3">
            <Label className="flex items-center gap-2"><Bold className="w-4 h-4" /> Bold Controls</Label>
            <div className="grid grid-cols-3 gap-4">
              {[
                { key: "headline_bold", label: "Headline", defaultVal: true },
                { key: "subheadline_bold", label: "Subheadline", defaultVal: false },
                { key: "body_bold", label: "Body", defaultVal: false },
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between bg-muted/30 border border-border rounded-lg px-3 py-2">
                  <span className="text-xs text-foreground">{item.label}</span>
                  <Switch
                    checked={content[item.key] !== undefined ? content[item.key] === "true" || content[item.key] === true : item.defaultVal}
                    onCheckedChange={v => updateContent(item.key, v ? "true" : "false")}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-muted/20 border border-border rounded-lg p-4 space-y-2">
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Preview</p>
            <p style={{ fontFamily: content.headline_font || "Inter", fontWeight: (content.headline_bold === undefined || content.headline_bold === "true" || content.headline_bold === true) ? 800 : 400, fontSize: { "2xl": "1.5rem", "3xl": "1.875rem", "4xl": "2.25rem", "5xl": "3rem", "6xl": "3.75rem" }[content.headline_size || "5xl"] }} className="text-foreground leading-tight">
              {content.headline || "Your Headline"}
            </p>
            <p style={{ fontFamily: content.body_font || "Inter", fontWeight: content.subheadline_bold === "true" ? 700 : 400, fontSize: { sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem", "2xl": "1.5rem" }[content.subheadline_size || "xl"] }} className="text-muted-foreground">
              {content.subheadline || "Your subheadline"}
            </p>
            <p style={{ fontFamily: content.body_font || "Inter", fontWeight: content.body_bold === "true" ? 700 : 400, fontSize: { xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem" }[content.body_size || "sm"] }} className="text-muted-foreground">
              {content.body?.slice(0, 100) || "Body text preview..."}
            </p>
          </div>
        </TabsContent>

        <TabsContent value="features" className="space-y-4 mt-4">
          <p className="text-xs text-muted-foreground">Add feature cards that appear on the landing page.</p>
          {features.map((feat, i) => (
            <div key={i} className="flex items-start gap-2 bg-muted/30 border border-border rounded-lg p-3">
              <div className="flex flex-col items-center gap-1">
                <Input value={feat.icon} onChange={e => updateFeature(i, "icon", e.target.value)} className="w-14 text-center" placeholder="🚀" />
                <InlineEmojiButton onInsert={emoji => updateFeature(i, "icon", emoji)} />
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-1">
                  <Input value={feat.title} onChange={e => updateFeature(i, "title", e.target.value)} placeholder="Feature title" className="flex-1" />
                  <InlineEmojiButton onInsert={emoji => updateFeature(i, "title", feat.title + emoji)} />
                </div>
                <Input value={feat.desc} onChange={e => updateFeature(i, "desc", e.target.value)} placeholder="Short description" />
              </div>
              <button onClick={() => removeFeature(i)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors mt-1">✕</button>
            </div>
          ))}
          <button onClick={addFeature} className="text-xs text-primary hover:text-primary/80 transition-colors">+ Add Feature</button>
        </TabsContent>

        <TabsContent value="utm" className="space-y-4 mt-4">
          <p className="text-xs text-muted-foreground">Set default UTM parameters for this page. These will be used for tracking and can be overridden in the URL.</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>UTM Source</Label>
              <Input value={content.utm_source || ""} onChange={e => updateContent("utm_source", e.target.value)} placeholder="e.g. facebook, google, twitter" />
            </div>
            <div>
              <Label>UTM Medium</Label>
              <Input value={content.utm_medium || ""} onChange={e => updateContent("utm_medium", e.target.value)} placeholder="e.g. cpc, social, email" />
            </div>
            <div>
              <Label>UTM Campaign</Label>
              <Input value={content.utm_campaign || ""} onChange={e => updateContent("utm_campaign", e.target.value)} placeholder="e.g. summer-sale, launch" />
            </div>
            <div>
              <Label>UTM Content</Label>
              <Input value={content.utm_content || ""} onChange={e => updateContent("utm_content", e.target.value)} placeholder="e.g. banner-v1, sidebar" />
            </div>
            <div>
              <Label>UTM Term</Label>
              <Input value={content.utm_term || ""} onChange={e => updateContent("utm_term", e.target.value)} placeholder="e.g. trading+app" />
            </div>
          </div>

          {/* Generated URL preview */}
          <div className="bg-muted/30 border border-border rounded-lg p-3 space-y-2">
            <p className="text-xs font-medium text-foreground">Generated URL</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs bg-muted px-2 py-1.5 rounded text-foreground break-all">{previewUrl}</code>
              <button onClick={copyUtmUrl} className="p-1.5 text-muted-foreground hover:text-primary transition-colors shrink-0">
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4 mt-4">
          <div>
            <Label>Template</Label>
            <div className="grid grid-cols-3 gap-2 mt-2">
              {[
                { value: "hero-cta", label: "Hero + CTA" },
                { value: "features-grid", label: "Features Grid" },
                { value: "minimal", label: "Minimal" },
              ].map(t => (
                <button
                  key={t.value}
                  onClick={() => setTemplate(t.value)}
                  className={cn("p-3 rounded-lg border text-sm transition-all", template === t.value ? "border-primary bg-primary/10 text-foreground" : "border-border bg-muted/30 text-muted-foreground hover:border-primary/30")}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default FunnelPageEditor;
