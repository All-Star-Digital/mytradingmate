import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Sparkles, Loader2, Wand2, Link2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminTones } from "@/hooks/useAdminTones";
import ToneManager from "./ToneManager";

const TEMPLATES = [
  { value: "hero-cta", label: "Hero + CTA" },
  { value: "features-grid", label: "Features Grid" },
  { value: "minimal", label: "Minimal" },
];

interface Props {
  funnels: { id: string; name: string; icon: string }[];
  onCreated: (pageId: string) => void;
}

const AIPageBuilderGenerator = ({ funnels, onCreated }: Props) => {
  const { user } = useAuth();
  const { tones, addTone, updateTone, deleteTone } = useAdminTones();
  const [expanded, setExpanded] = useState(false);
  const [pageName, setPageName] = useState("");
  const [pageSlug, setPageSlug] = useState("");
  const [funnelId, setFunnelId] = useState(funnels[0]?.id || "");
  const [template, setTemplate] = useState("hero-cta");
  const [instructions, setInstructions] = useState("");
  const [exampleUrl, setExampleUrl] = useState("");
  const [selectedTones, setSelectedTones] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);

  const toggleTone = (name: string) => {
    setSelectedTones(prev =>
      prev.includes(name) ? prev.filter(t => t !== name) : [...prev, name]
    );
  };

  const generate = async () => {
    if (!pageName.trim() || !funnelId) {
      toast({ title: "Enter a page name and select a funnel", variant: "destructive" });
      return;
    }
    if (!instructions.trim()) {
      toast({ title: "Describe what you want on this page", variant: "destructive" });
      return;
    }

    setGenerating(true);
    try {
      const slug = pageSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-") || pageName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");

      // Generate content via AI
      const { data, error } = await supabase.functions.invoke("edit-funnel-page", {
        body: {
          instructions: instructions.trim(),
          currentContent: { title: pageName.trim() },
          tone: selectedTones.length > 0 ? selectedTones.join(", ") : "professional",
          exampleUrl: exampleUrl.trim() || undefined,
          isNewPage: true,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Create the page in DB
      const pageContent = {
        headline: data.headline || pageName.trim(),
        subheadline: data.subheadline || "",
        body: data.body || "",
        cta_text: data.cta_text || "Get Started",
        cta_url: data.cta_url || "/auth",
        hero_color: data.hero_color || "hsl(217, 91%, 60%)",
        features: data.features || [],
        tone: selectedTones.length > 0 ? selectedTones.join(", ") : "",
        example_url: exampleUrl.trim() || "",
        utm_source: data.utm_source || "",
        utm_medium: data.utm_medium || "",
        utm_campaign: data.utm_campaign || "",
      };

      const { data: newPage, error: insertError } = await supabase.from("funnel_pages").insert({
        funnel_id: funnelId,
        created_by: user?.id,
        slug,
        title: data.title || pageName.trim(),
        template,
        sort_order: 999,
        is_published: false,
        page_content: pageContent,
      } as any).select("id").single();

      if (insertError) throw insertError;

      toast({ title: "Page created with AI content!", description: "Opening in Page Builder..." });
      setPageName("");
      setPageSlug("");
      setInstructions("");
      setExampleUrl("");
      setSelectedTones([]);
      setExpanded(false);
      if (newPage?.id) onCreated(newPage.id);
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Failed to generate page", variant: "destructive" });
    }
    setGenerating(false);
  };

  const createBlank = async () => {
    if (!pageName.trim() || !funnelId) {
      toast({ title: "Enter a page name and select a funnel", variant: "destructive" });
      return;
    }
    const slug = pageSlug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-") || pageName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const { data: newPage, error } = await supabase.from("funnel_pages").insert({
      funnel_id: funnelId,
      created_by: user?.id,
      slug,
      title: pageName.trim(),
      template,
      sort_order: 999,
      is_published: false,
      page_content: { headline: pageName.trim(), cta_text: "Get Started", cta_url: "/auth" },
    } as any).select("id").single();
    if (error) {
      toast({ title: "Error", description: error.message.includes("unique") ? "Slug already in use" : error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Blank page created" });
    if (newPage?.id) onCreated(newPage.id);
  };

  if (!expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="flex items-center gap-2 px-4 py-3 rounded-xl border-2 border-dashed border-primary/30 text-primary hover:border-primary hover:bg-primary/5 transition-all w-full justify-center"
      >
        <Plus className="w-4 h-4" />
        <span className="text-sm font-medium">Create New Page</span>
      </button>
    );
  }

  return (
    <div className="bg-gradient-to-br from-purple-500/5 to-primary/5 border border-purple-500/20 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <h4 className="font-semibold text-sm text-foreground">Create New Page</h4>
        </div>
        <button onClick={() => setExpanded(false)} className="text-xs text-muted-foreground hover:text-foreground">Cancel</button>
      </div>

      {/* Basic info */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Page Name *</Label>
          <Input value={pageName} onChange={e => setPageName(e.target.value)} placeholder="e.g. Summer Sale Landing" className="mt-1" />
        </div>
        <div>
          <Label className="text-xs">URL Slug</Label>
          <div className="flex items-center gap-1 mt-1">
            <span className="text-xs text-muted-foreground">/go/</span>
            <Input value={pageSlug} onChange={e => setPageSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="auto-generated" className="font-mono" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Assign to Funnel *</Label>
          <Select value={funnelId} onValueChange={setFunnelId}>
            <SelectTrigger className="h-9 text-xs mt-1"><SelectValue placeholder="Select funnel" /></SelectTrigger>
            <SelectContent>
              {funnels.map(f => (
                <SelectItem key={f.id} value={f.id}>
                  <span className="text-xs">{f.icon || "🔗"} {f.name}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Template</Label>
          <Select value={template} onValueChange={setTemplate}>
            <SelectTrigger className="h-9 text-xs mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              {TEMPLATES.map(t => (
                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Example URL */}
      <div>
        <Label className="text-xs flex items-center gap-1.5">
          <Link2 className="w-3 h-3" /> Example URL (optional)
        </Label>
        <Input
          value={exampleUrl}
          onChange={e => setExampleUrl(e.target.value)}
          placeholder="https://example.com — AI will use this as style inspiration (colors, layout, tone)"
          className="mt-1 font-mono text-xs"
        />
        <p className="text-[9px] text-muted-foreground mt-0.5">Paste a link to a page you like. AI will try to match its style, colors, and structure.</p>
      </div>

      {/* Multi-tone selector */}
      <div>
        <Label className="text-xs mb-1.5 block">Tones (select multiple)</Label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {tones.map(t => (
            <button
              key={t.id}
              onClick={() => toggleTone(t.name)}
              className={cn(
                "px-2.5 py-1 rounded-md text-[10px] font-medium border transition-all",
                selectedTones.includes(t.name)
                  ? "border-purple-500 bg-purple-500/15 text-foreground ring-1 ring-purple-500/30"
                  : "border-border bg-muted/30 text-muted-foreground hover:border-purple-500/30"
              )}
            >
              {t.icon} {t.name}
            </button>
          ))}
          {tones.length === 0 && (
            <p className="text-[10px] text-muted-foreground italic">No tones yet — create one below</p>
          )}
        </div>
        {selectedTones.length > 0 && (
          <p className="text-[9px] text-muted-foreground mb-2">
            Selected: {selectedTones.join(" + ")}
          </p>
        )}
        <ToneManager
          tones={tones}
          selectedTone=""
          onSelect={() => {}}
          onAdd={addTone}
          onUpdate={updateTone}
          onDelete={deleteTone}
          compact
        />
      </div>

      {/* AI Instructions */}
      <div>
        <Label className="text-xs">Describe what you want on this page *</Label>
        <Textarea
          value={instructions}
          onChange={e => setInstructions(e.target.value)}
          placeholder="e.g. A trading journal landing page with urgency, show 3 features (trade tracking, analytics, risk management), gold/dark theme, include a free trial CTA..."
          rows={3}
          maxLength={2000}
          className="mt-1 text-sm"
        />
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={generate}
          disabled={generating || !pageName.trim() || !instructions.trim() || !funnelId}
          className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-500 disabled:opacity-50 transition-colors"
        >
          {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
          {generating ? "Generating..." : "Generate with AI"}
        </button>
        <button
          onClick={createBlank}
          disabled={!pageName.trim() || !funnelId}
          className="flex items-center gap-1.5 px-4 py-2 bg-muted text-foreground rounded-lg text-xs font-medium hover:bg-muted/80 disabled:opacity-50 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Create Blank
        </button>
      </div>
    </div>
  );
};

export default AIPageBuilderGenerator;
