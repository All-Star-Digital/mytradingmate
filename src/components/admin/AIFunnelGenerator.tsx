import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Sparkles, Loader2, Wand2, Check, X, Link, Plus, Trash2, Copy, ExternalLink, History, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAdminTones } from "@/hooks/useAdminTones";
import ToneManager from "@/components/admin/ToneManager";

interface GeneratedPage {
  title: string;
  slug: string;
  template: string;
  headline: string;
  subheadline: string;
  body?: string;
  cta_text: string;
  cta_url: string;
  hero_color?: string;
  features?: { icon: string; title: string; desc: string }[];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
}

interface GeneratedFunnel {
  funnel_name: string;
  funnel_description: string;
  pages: GeneratedPage[];
}

export interface FunnelContext {
  instructions: string;
  tones: string[];
  description: string;
  pages: { title: string; template: string; headline?: string; body?: string; cta_text?: string }[];
  referenceUrls: string[];
}

interface SavedPrompt {
  funnelId: string;
  funnelName: string;
  instructions: string;
  tones: string[];
  referenceUrls: string[];
  source: string;
  generated_at: string;
}

interface Props {
  onCreated: () => void;
  onFunnelCreated?: (funnel: { id: string; name: string }, context: FunnelContext) => void;
  savedPrompts?: SavedPrompt[];
}


const AIFunnelGenerator = ({ onCreated, onFunnelCreated, savedPrompts = [] }: Props) => {
  const { user } = useAuth();
  const { tones, addTone, updateTone, deleteTone } = useAdminTones();
  const [instructions, setInstructions] = useState("");
  const [selectedTones, setSelectedTones] = useState<string[]>(["professional"]);
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState<GeneratedFunnel | null>(null);
  const [saving, setSaving] = useState(false);
  const [referenceUrls, setReferenceUrls] = useState<string[]>([]);
  const [newUrl, setNewUrl] = useState("");
  const [showPromptHistory, setShowPromptHistory] = useState(false);

  const loadSavedPrompt = (prompt: SavedPrompt) => {
    setInstructions(prompt.instructions);
    if (prompt.tones.length > 0) setSelectedTones(prompt.tones);
    if (prompt.referenceUrls.length > 0) setReferenceUrls(prompt.referenceUrls);
    setShowPromptHistory(false);
    toast({ title: "Prompt loaded", description: `From "${prompt.funnelName}" — edit as needed` });
  };

  const addUrl = () => {
    const trimmed = newUrl.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
      toast({ title: "Invalid URL", description: "URL must start with http:// or https://", variant: "destructive" });
      return;
    }
    if (referenceUrls.length >= 3) {
      toast({ title: "Limit reached", description: "Maximum 3 reference links allowed", variant: "destructive" });
      return;
    }
    setReferenceUrls([...referenceUrls, trimmed]);
    setNewUrl("");
  };

  const removeUrl = (index: number) => {
    setReferenceUrls(referenceUrls.filter((_, i) => i !== index));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: text });
  };

  const generate = async () => {
    if (!instructions.trim()) return;
    setGenerating(true);
    setPreview(null);

    try {
      const { data, error } = await supabase.functions.invoke("generate-funnel", {
        body: { instructions: instructions.trim(), tone: selectedTones.join(", "), referenceUrls },
      });

      if (error) {
        toast({ title: "Error", description: error.message || "Failed to generate funnel", variant: "destructive" });
        setGenerating(false);
        return;
      }

      if (data?.error) {
        toast({ title: "Error", description: data.error, variant: "destructive" });
        setGenerating(false);
        return;
      }

      setPreview(data as GeneratedFunnel);
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Generation failed", variant: "destructive" });
    }
    setGenerating(false);
  };

  const saveToDatabase = async () => {
    if (!preview || !user) return;
    setSaving(true);

    try {
      const generationContext = {
        instructions,
        tones: selectedTones,
        description: preview.funnel_description,
        referenceUrls,
        generated_at: new Date().toISOString(),
        source: "ai",
      };
      const { data: funnel, error: funnelErr } = await supabase
        .from("funnels")
        .insert({
          name: preview.funnel_name,
          description: preview.funnel_description,
          created_by: user.id,
          generation_context: generationContext,
        } as any)
        .select()
        .single();

      if (funnelErr || !funnel) throw new Error(funnelErr?.message || "Failed to create funnel");

      for (let i = 0; i < preview.pages.length; i++) {
        const p = preview.pages[i];
        const { error: pageErr } = await supabase.from("funnel_pages").insert({
          funnel_id: (funnel as any).id,
          created_by: user.id,
          slug: p.slug,
          title: p.title,
          template: p.template,
          sort_order: i,
          page_content: {
            headline: p.headline || "",
            subheadline: p.subheadline || "",
            body: p.body || "",
            cta_text: p.cta_text || "Start Free Trial",
            cta_url: p.cta_url || "/auth",
            hero_color: p.hero_color || "hsl(217, 91%, 60%)",
            features: p.features || [],
            utm_source: p.utm_source || "",
            utm_medium: p.utm_medium || "",
            utm_campaign: p.utm_campaign || "",
            utm_content: p.utm_content || "",
            utm_term: "",
          },
        } as any);
        if (pageErr) {
          console.error("Page insert error:", pageErr);
          toast({ title: "Warning", description: `Page "${p.title}" had an error: ${pageErr.message}`, variant: "destructive" });
        }
      }

      toast({ title: "Funnel created!", description: `"${preview.funnel_name}" with ${preview.pages.length} page(s)` });
      const createdFunnel = { id: (funnel as any).id, name: preview.funnel_name };
      const funnelContext: FunnelContext = {
        instructions,
        tones: selectedTones,
        description: preview.funnel_description,
        pages: preview.pages.map(p => ({
          title: p.title,
          template: p.template,
          headline: p.headline,
          body: p.body,
          cta_text: p.cta_text,
        })),
        referenceUrls,
      };
      setPreview(null);
      setInstructions("");
      setReferenceUrls([]);
      onCreated();
      onFunnelCreated?.(createdFunnel, funnelContext);
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setSaving(false);
  };

  const baseUrl = window.location.origin;

  return (
    <div className="bg-gradient-to-br from-purple-500/5 to-primary/5 border border-purple-500/20 rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-purple-400" />
          <h3 className="font-bold text-foreground">AI Funnel Generator</h3>
        </div>
        <div className="relative">
          <button
            onClick={() => setShowPromptHistory(!showPromptHistory)}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
              showPromptHistory
                ? "bg-primary/10 text-primary border-primary/30"
                : "bg-muted text-muted-foreground border-border hover:text-foreground hover:border-primary/20"
            )}
          >
            <History className="w-3.5 h-3.5" />
            Prompts{savedPrompts.length > 0 ? ` (${savedPrompts.length})` : ""}
            <ChevronDown className={cn("w-3 h-3 transition-transform", showPromptHistory && "rotate-180")} />
          </button>
          {showPromptHistory && (
            <div className="absolute right-0 top-full mt-1 z-50 w-80 max-h-72 overflow-y-auto bg-card border border-border rounded-xl shadow-lg p-2 space-y-1">
              {savedPrompts.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-4">No saved prompts yet. Generate or create a funnel to save prompts here.</p>
              ) : (
                savedPrompts.map((p, i) => (
                  <button
                    key={`${p.funnelId}-${i}`}
                    onClick={() => loadSavedPrompt(p)}
                    className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-primary/5 border border-transparent hover:border-primary/20 transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-foreground truncate">{p.funnelName}</p>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{p.source === "ai" ? "AI" : "Manual"}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-0.5 line-clamp-2">{p.instructions}</p>
                    {p.tones.length > 0 && (
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {p.tones.slice(0, 3).map(t => (
                          <span key={t} className="text-[9px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">{t}</span>
                        ))}
                        {p.tones.length > 3 && <span className="text-[9px] text-muted-foreground">+{p.tones.length - 3}</span>}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {!preview ? (
        <>
          <div>
            <Label className="text-xs text-muted-foreground">Describe the funnel you want to create</Label>
            <Textarea
              value={instructions}
              onChange={e => setInstructions(e.target.value)}
              placeholder="E.g. Create a landing page for a summer crypto trading course. Target audience is beginners. Highlight ease of use, live market data, and the free trial. Use blue/green colors."
              rows={4}
              maxLength={2000}
              className="mt-1"
            />
            <p className="text-[10px] text-muted-foreground mt-1 text-right">{instructions.length}/2000</p>
          </div>

          {/* Reference URLs Section */}
          <div>
            <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Link className="w-3 h-3" />
              Reference Links (optional — AI will use these as inspiration)
            </Label>
            <div className="mt-1.5 space-y-2">
              {referenceUrls.map((url, i) => (
                <div key={i} className="flex items-center gap-2 bg-muted/40 border border-border rounded-lg px-3 py-1.5">
                  <Link className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-xs text-foreground truncate flex-1 font-mono">{url}</span>
                  <button onClick={() => copyToClipboard(url)} className="text-muted-foreground hover:text-foreground transition-colors" title="Copy">
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <a href={url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground transition-colors" title="Open">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button onClick={() => removeUrl(i)} className="text-muted-foreground hover:text-destructive transition-colors" title="Remove">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {referenceUrls.length < 3 && (
                <div className="flex gap-2">
                  <Input
                    value={newUrl}
                    onChange={e => setNewUrl(e.target.value)}
                    placeholder="https://example.com/landing-page"
                    className="h-8 text-xs flex-1"
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addUrl(); } }}
                  />
                  <button
                    onClick={addUrl}
                    disabled={!newUrl.trim()}
                    className="flex items-center gap-1 px-3 py-1 bg-muted border border-border rounded-lg text-xs text-muted-foreground hover:text-foreground hover:border-purple-500/30 disabled:opacity-40 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              )}
              <p className="text-[10px] text-muted-foreground">{referenceUrls.length}/3 links · AI will scrape page content for context</p>
            </div>
          </div>

          <ToneManager
            tones={tones}
            multiSelect
            selectedTones={selectedTones}
            onSelect={() => {}}
            onToggle={(name) => setSelectedTones(prev => prev.includes(name) ? prev.filter(t => t !== name) : [...prev, name])}
            onAdd={addTone}
            onUpdate={updateTone}
            onDelete={deleteTone}
          />

          <button
            onClick={generate}
            disabled={generating || !instructions.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-500 disabled:opacity-50 transition-colors"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            {generating ? "Generating..." : "Generate Funnel"}
          </button>
        </>
      ) : (
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-lg p-4">
            <h4 className="font-semibold text-foreground">{preview.funnel_name}</h4>
            <p className="text-xs text-muted-foreground mt-1">{preview.funnel_description}</p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-medium text-muted-foreground">{preview.pages.length} Page(s) Generated:</p>
            {preview.pages.map((p, i) => {
              const pageUrl = `${baseUrl}/go/${p.slug}`;
              return (
                <div key={i} className="bg-muted/30 border border-border rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-foreground">{p.title}</p>
                      <p className="text-[10px] text-muted-foreground font-mono">/go/{p.slug} · {p.template}</p>
                    </div>
                    {p.hero_color && (
                      <div className="w-6 h-6 rounded-full border border-border" style={{ backgroundColor: p.hero_color }} />
                    )}
                  </div>
                  <p className="text-sm font-bold text-foreground">{p.headline}</p>
                  <p className="text-xs text-muted-foreground">{p.subheadline}</p>
                  
                  {/* Copy link row */}
                  <div className="flex items-center gap-2 bg-card/50 border border-border rounded px-2.5 py-1.5">
                    <Link className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span className="text-[10px] text-muted-foreground font-mono truncate flex-1">{pageUrl}</span>
                    <button
                      onClick={() => copyToClipboard(pageUrl)}
                      className="flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 font-medium transition-colors"
                    >
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                  </div>

                  {p.cta_text && (
                    <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">
                      CTA: {p.cta_text} → {p.cta_url}
                    </span>
                  )}
                  {p.features && p.features.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 mt-2">
                      {p.features.map((f, fi) => (
                        <div key={fi} className="text-[10px] bg-card rounded px-2 py-1.5 border border-border">
                          <span>{f.icon} </span><span className="font-medium">{f.title}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {(p.utm_campaign || p.utm_source) && (
                    <p className="text-[10px] text-muted-foreground">
                      UTM: {[p.utm_source, p.utm_medium, p.utm_campaign, p.utm_content].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex gap-2 flex-wrap">
            <button
              onClick={saveToDatabase}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-500 disabled:opacity-50 transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {saving ? "Saving..." : "Create Funnel"}
            </button>
            <button
              onClick={() => setPreview(null)}
              className="flex items-center gap-2 px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm hover:bg-muted/80 transition-colors"
            >
              <X className="w-4 h-4" /> Discard
            </button>
            <button
              onClick={generate}
              disabled={generating}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600/20 text-purple-400 rounded-lg text-sm hover:bg-purple-600/30 transition-colors"
            >
              <Wand2 className="w-4 h-4" /> Regenerate
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIFunnelGenerator;
