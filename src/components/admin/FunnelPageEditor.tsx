import { useEffect, useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Save, Eye, ExternalLink, Copy, Bold, EyeOff, Clipboard, Undo2, Upload, Image, Video, Package, Link2, X, Loader2, GripVertical, ArrowUp, ArrowDown } from "lucide-react";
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
import ToneManager from "./ToneManager";
import { useAdminTones } from "@/hooks/useAdminTones";
import { syncFunnelToStaticPage } from "@/lib/syncFunnelToStaticPage";

const copyToClipboard = (text: string, label: string) => {
  navigator.clipboard.writeText(text);
  toast({ title: `${label} copied to clipboard` });
};

const CopyBtn = ({ text, label }: { text: string; label: string }) => (
  <button onClick={() => copyToClipboard(text, label)} className="p-1 text-muted-foreground hover:text-primary transition-colors" title={`Copy ${label}`}>
    <Clipboard className="w-3.5 h-3.5" />
  </button>
);

const SectionToggle = ({ sectionKey, hiddenSections, onToggle }: { sectionKey: string; hiddenSections: string[]; onToggle: (key: string) => void }) => {
  const isHidden = hiddenSections.includes(sectionKey);
  return (
    <button
      onClick={() => onToggle(sectionKey)}
      className={cn("p-1 transition-colors", isHidden ? "text-destructive hover:text-destructive/80" : "text-muted-foreground hover:text-foreground")}
      title={isHidden ? `Show ${sectionKey} on live page` : `Hide ${sectionKey} on live page`}
    >
      <EyeOff className="w-3.5 h-3.5" />
    </button>
  );
};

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

const COLOR_PALETTE = [
  { label: "White", value: "#ffffff" },
  { label: "Light Gray", value: "#d1d5db" },
  { label: "Gold", value: "#f59e0b" },
  { label: "Amber", value: "#f97316" },
  { label: "Red", value: "#ef4444" },
  { label: "Rose", value: "#f43f5e" },
  { label: "Pink", value: "#ec4899" },
  { label: "Purple", value: "#a855f7" },
  { label: "Violet", value: "#8b5cf6" },
  { label: "Blue", value: "#3b82f6" },
  { label: "Cyan", value: "#06b6d4" },
  { label: "Teal", value: "#14b8a6" },
  { label: "Emerald", value: "#10b981" },
  { label: "Green", value: "#22c55e" },
  { label: "Lime", value: "#84cc16" },
];

const TEXT_EFFECTS = [
  { key: "none", label: "None", icon: "—" },
  { key: "italic", label: "Italic", icon: "I" },
  { key: "uppercase", label: "UPPERCASE", icon: "AA" },
  { key: "glow", label: "Glow", icon: "✦" },
  { key: "shadow", label: "Shadow", icon: "🔲" },
  { key: "gradient", label: "Gradient", icon: "🌈" },
  { key: "underline", label: "Underline", icon: "U̲" },
  { key: "outline", label: "Outline", icon: "◻" },
];

const SIZE_OPTIONS = [
  { value: "xs", label: "XS", px: "12px" },
  { value: "sm", label: "SM", px: "14px" },
  { value: "base", label: "Base", px: "16px" },
  { value: "lg", label: "LG", px: "18px" },
  { value: "xl", label: "XL", px: "20px" },
  { value: "2xl", label: "2XL", px: "24px" },
  { value: "3xl", label: "3XL", px: "30px" },
  { value: "4xl", label: "4XL", px: "36px" },
  { value: "5xl", label: "5XL", px: "48px" },
  { value: "6xl", label: "6XL", px: "60px" },
  { value: "7xl", label: "7XL", px: "72px" },
  { value: "8xl", label: "8XL", px: "96px" },
  { value: "9xl", label: "9XL", px: "128px" },
];

const TextStyleControls = ({ prefix, content, updateContent }: { prefix: string; content: any; updateContent: (k: string, v: any) => void }) => {
  const colorKey = `${prefix}_color`;
  const effectKey = `${prefix}_effect`;
  const sizeKey = `${prefix}_custom_size`;
  const currentColor = content[colorKey] || "";
  const currentEffect = content[effectKey] || "none";
  const currentSize = content[sizeKey] || "";

  // Determine current display size
  const matchedSize = SIZE_OPTIONS.find(s => s.value === currentSize || s.px === currentSize);
  const sizeDisplay = currentSize
    ? (matchedSize ? `${matchedSize.label} (${matchedSize.px})` : currentSize)
    : "Default";

  return (
    <div className="flex flex-wrap items-center gap-2 bg-muted/20 border border-border rounded-lg p-2">
      {/* Color palette */}
      <div className="flex items-center gap-1">
        <span className="text-[9px] text-muted-foreground mr-0.5">Color</span>
        {COLOR_PALETTE.map(c => (
          <button
            key={c.value}
            onClick={() => updateContent(colorKey, currentColor === c.value ? "" : c.value)}
            className={cn("w-4 h-4 rounded-full border-2 transition-all hover:scale-125", currentColor === c.value ? "border-primary ring-1 ring-primary scale-125" : "border-transparent")}
            style={{ backgroundColor: c.value }}
            title={c.label}
          />
        ))}
        <input
          type="color"
          value={currentColor || "#ffffff"}
          onChange={e => updateContent(colorKey, e.target.value)}
          className="w-4 h-4 rounded cursor-pointer border-0 p-0"
          title="Custom color"
        />
        {currentColor && (
          <button onClick={() => updateContent(colorKey, "")} className="text-[9px] text-muted-foreground hover:text-destructive ml-0.5">✕</button>
        )}
      </div>

      <div className="w-px h-5 bg-border" />

      {/* Effects */}
      <div className="flex items-center gap-0.5">
        <span className="text-[9px] text-muted-foreground mr-0.5">FX</span>
        {TEXT_EFFECTS.map(e => (
          <button
            key={e.key}
            onClick={() => updateContent(effectKey, currentEffect === e.key ? "none" : e.key)}
            className={cn(
              "px-1.5 py-0.5 rounded text-[9px] font-medium border transition-all",
              currentEffect === e.key
                ? "border-primary bg-primary/20 text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
            )}
            title={e.label}
          >
            {e.icon}
          </button>
        ))}
      </div>

      <div className="w-px h-5 bg-border" />

      {/* Size with current display */}
      <div className="flex items-center gap-1">
        <span className="text-[9px] text-muted-foreground">Size</span>
        <span className="text-[9px] font-medium text-primary/80 bg-primary/10 px-1.5 py-0.5 rounded">{sizeDisplay}</span>
        <input
          type="text"
          value={currentSize}
          onChange={e => updateContent(sizeKey, e.target.value)}
          placeholder="e.g. 3xl, 48px"
          className="w-20 h-6 rounded border border-border bg-background px-1.5 text-[10px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <Select value={matchedSize?.value || ""} onValueChange={v => {
          const opt = SIZE_OPTIONS.find(s => s.value === v);
          updateContent(sizeKey, opt ? opt.value : v);
        }}>
          <SelectTrigger className="h-6 text-[10px] w-16 border-border"><SelectValue placeholder="Pick" /></SelectTrigger>
          <SelectContent>
            {SIZE_OPTIONS.map(s => (
              <SelectItem key={s.value} value={s.value}>
                <span className="text-[10px]">{s.label} <span className="text-muted-foreground">({s.px})</span></span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

interface ContentSection {
  id: string;
  label: string;
}

const DEFAULT_CONTENT_SECTIONS: ContentSection[] = [
  { id: "page_title", label: "Page Title & Slug" },
  { id: "headline", label: "Headline" },
  { id: "subheadline", label: "Subheadline" },
  { id: "headline2", label: "Headline 2" },
  { id: "subheadline2", label: "Subheadline 2" },
  { id: "body", label: "Body Text" },
  { id: "extra_sections", label: "Extra Sections" },
  { id: "tone", label: "Tone / Voice" },
  { id: "media", label: "Media" },
  { id: "products", label: "Linked Products" },
  { id: "funnel_link", label: "Linked Funnel Flow" },
  { id: "cta", label: "CTA Buttons" },
  { id: "hero_color", label: "Hero Accent Color" },
];

const ContentSectionReorder = ({ content, title, slug, setTitle, setSlug, hiddenSections, toggleHiddenSection, updateContent, updateContentSilent, pushHistory, tones, addTone, updateTone, deleteTone, catalogProducts, availableFunnels, uploadingMedia, handleMediaUpload, removeMediaPhoto, addProductToPage, removeProductFromPage, linkFunnelFlow }: any) => {
  const [sectionOrder, setSectionOrder] = useState<ContentSection[]>(() => {
    const savedOrder: string[] | undefined = content.content_section_order;
    if (savedOrder && Array.isArray(savedOrder)) {
      const sorted = savedOrder
        .map((id: string) => DEFAULT_CONTENT_SECTIONS.find(s => s.id === id))
        .filter(Boolean) as ContentSection[];
      DEFAULT_CONTENT_SECTIONS.forEach(s => { if (!sorted.find(x => x.id === s.id)) sorted.push(s); });
      return sorted;
    }
    return DEFAULT_CONTENT_SECTIONS;
  });
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const handleDrop = (idx: number) => {
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setDragOverIdx(null); return; }
    const newOrder = [...sectionOrder];
    const [moved] = newOrder.splice(dragIdx, 1);
    newOrder.splice(idx, 0, moved);
    setSectionOrder(newOrder);
    updateContent("content_section_order", newOrder.map((s: ContentSection) => s.id));
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const moveSection = (idx: number, direction: "up" | "down") => {
    const newIdx = direction === "up" ? idx - 1 : idx + 1;
    if (newIdx < 0 || newIdx >= sectionOrder.length) return;
    const newOrder = [...sectionOrder];
    [newOrder[idx], newOrder[newIdx]] = [newOrder[newIdx], newOrder[idx]];
    setSectionOrder(newOrder);
    updateContent("content_section_order", newOrder.map((s: ContentSection) => s.id));
  };

  const toggleTones = (name: string) => {
    const current: string[] = content.tones || [];
    const next = current.includes(name) ? current.filter((t: string) => t !== name) : [...current, name];
    updateContent("tones", next);
  };

  const renderSection = (section: ContentSection, idx: number) => {
    const wrapperClass = cn(
      "group relative bg-muted/20 border border-border rounded-lg p-3 space-y-2 transition-all",
      dragOverIdx === idx && "border-primary bg-primary/5",
      dragIdx === idx && "opacity-40"
    );

    const dragHandle = (
      <div className="flex items-center gap-1 mb-2">
        <div
          className="cursor-grab active:cursor-grabbing p-0.5 text-muted-foreground hover:text-foreground"
          draggable
          onDragStart={() => setDragIdx(idx)}
          onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }}
          onDrop={() => handleDrop(idx)}
          onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
        >
          <GripVertical className="w-4 h-4" />
        </div>
        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide flex-1">{section.label}</span>
        <button onClick={() => moveSection(idx, "up")} disabled={idx === 0} className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30">
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => moveSection(idx, "down")} disabled={idx === sectionOrder.length - 1} className="p-0.5 text-muted-foreground hover:text-foreground disabled:opacity-30">
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
      </div>
    );

    switch (section.id) {
      case "page_title":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Page Title</Label>
                <Input value={title} onChange={(e: any) => setTitle(e.target.value)} />
              </div>
              <div>
                <Label>URL Slug</Label>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">/go/</span>
                  <Input value={slug} onChange={(e: any) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} className="font-mono" />
                </div>
              </div>
            </div>
          </div>
        );
      case "headline":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="flex items-center justify-between">
              <Label className={cn(hiddenSections.includes("headline") && "line-through text-muted-foreground")}>Headline</Label>
              <div className="flex items-center gap-1">
                {content.headline && <CopyBtn text={content.headline} label="Headline" />}
                <SectionToggle sectionKey="headline" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                <InlineEmojiButton onInsert={(emoji: string) => updateContent("headline", (content.headline || "") + emoji)} />
              </div>
            </div>
            <Input value={content.headline || ""} onChange={(e: any) => updateContent("headline", e.target.value)} placeholder="Your bold headline here..." />
            <TextStyleControls prefix="headline" content={content} updateContent={updateContent} />
          </div>
        );
      case "subheadline":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="flex items-center justify-between">
              <Label className={cn(hiddenSections.includes("subheadline") && "line-through text-muted-foreground")}>Subheadline</Label>
              <div className="flex items-center gap-1">
                {content.subheadline && <CopyBtn text={content.subheadline} label="Subheadline" />}
                <SectionToggle sectionKey="subheadline" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                <InlineEmojiButton onInsert={(emoji: string) => updateContent("subheadline", (content.subheadline || "") + emoji)} />
              </div>
            </div>
            <Input value={content.subheadline || ""} onChange={(e: any) => updateContent("subheadline", e.target.value)} placeholder="Supporting text below the headline..." />
            <TextStyleControls prefix="subheadline" content={content} updateContent={updateContent} />
          </div>
        );
      case "headline2":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="flex items-center justify-between">
              <Label className={cn(hiddenSections.includes("headline2") && "line-through text-muted-foreground")}>Headline 2</Label>
              <div className="flex items-center gap-1">
                {content.headline2 && <CopyBtn text={content.headline2} label="Headline 2" />}
                <SectionToggle sectionKey="headline2" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                <InlineEmojiButton onInsert={(emoji: string) => updateContent("headline2", (content.headline2 || "") + emoji)} />
              </div>
            </div>
            <Input value={content.headline2 || ""} onChange={(e: any) => updateContent("headline2", e.target.value)} placeholder="Second headline (optional)..." />
            <TextStyleControls prefix="headline2" content={content} updateContent={updateContent} />
          </div>
        );
      case "subheadline2":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="flex items-center justify-between">
              <Label className={cn(hiddenSections.includes("subheadline2") && "line-through text-muted-foreground")}>Subheadline 2</Label>
              <div className="flex items-center gap-1">
                {content.subheadline2 && <CopyBtn text={content.subheadline2} label="Subheadline 2" />}
                <SectionToggle sectionKey="subheadline2" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                <InlineEmojiButton onInsert={(emoji: string) => updateContent("subheadline2", (content.subheadline2 || "") + emoji)} />
              </div>
            </div>
            <Input value={content.subheadline2 || ""} onChange={(e: any) => updateContent("subheadline2", e.target.value)} placeholder="Second supporting text (optional)..." />
            <TextStyleControls prefix="subheadline2" content={content} updateContent={updateContent} />
          </div>
        );
      case "body":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="flex items-center justify-between">
              <Label className={cn(hiddenSections.includes("body") && "line-through text-muted-foreground")}>Body Text</Label>
              <div className="flex items-center gap-1">
                {content.body && <CopyBtn text={content.body} label="Body" />}
                <SectionToggle sectionKey="body" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                <InlineEmojiButton onInsert={(emoji: string) => updateContent("body", (content.body || "") + emoji)} />
              </div>
            </div>
            <Textarea value={content.body || ""} onChange={(e: any) => updateContent("body", e.target.value)} placeholder="Main content for the page..." rows={5} />
            <TextStyleControls prefix="body" content={content} updateContent={updateContent} />
          </div>
        );
      case "extra_sections":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            {(content.extra_sections || []).map((es: any, i: number) => {
              const updateSection = (updates: Record<string, any>) => {
                pushHistory();
                const updated = [...(content.extra_sections || [])];
                updated[i] = { ...updated[i], ...updates };
                updateContentSilent("extra_sections", updated);
              };
              const sectionStyleUpdate = (key: string, value: any) => {
                const suffix = key.replace(`extra_${i}_`, "");
                updateSection({ [suffix]: value });
              };
              const sectionStyleContent: any = {
                [`extra_${i}_color`]: es.color || "",
                [`extra_${i}_effect`]: es.effect || "none",
                [`extra_${i}_custom_size`]: es.custom_size || "",
              };
              return (
                <div key={es.id || i} className="bg-card border border-border rounded-lg p-3 space-y-2 mb-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Extra Section {i + 1}</Label>
                    <div className="flex items-center gap-1">
                      {es.text && <CopyBtn text={es.text} label={`Section ${i + 1}`} />}
                      <SectionToggle sectionKey={`extra_section_${i}`} hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                      <InlineEmojiButton onInsert={(emoji: string) => updateSection({ text: (es.text || "") + emoji })} />
                      <button onClick={() => updateContent("extra_sections", (content.extra_sections || []).filter((_: any, idx2: number) => idx2 !== i))} className="p-1 text-muted-foreground hover:text-destructive transition-colors">
                        <span className="text-xs">✕</span>
                      </button>
                    </div>
                  </div>
                  <Textarea value={es.text || ""} onChange={(e: any) => updateSection({ text: e.target.value })} placeholder="Additional text section..." rows={3} />
                  <div className="flex items-center gap-2 flex-wrap">
                    <Select value={es.font || "Inter"} onValueChange={(v: string) => updateSection({ font: v })}>
                      <SelectTrigger className="h-8 text-xs w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["Inter", "JetBrains Mono", "Georgia", "Playfair Display", "Oswald", "Raleway", "Merriweather", "Roboto Slab", "Montserrat", "Poppins"].map(f => (
                          <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={es.size || "base"} onValueChange={(v: string) => updateSection({ size: v })}>
                      <SelectTrigger className="h-8 text-xs w-24"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {SIZE_OPTIONS.map(s => (
                          <SelectItem key={s.value} value={s.value}>{s.label} ({s.px})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <button onClick={() => updateSection({ bold: !es.bold })} className={cn("h-8 px-2.5 rounded text-xs font-bold border transition-colors", es.bold ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border")}>
                      B
                    </button>
                  </div>
                  <TextStyleControls prefix={`extra_${i}`} content={sectionStyleContent} updateContent={sectionStyleUpdate} />
                </div>
              );
            })}
            <button onClick={() => {
              const newSection = { id: crypto.randomUUID(), text: "", font: "Inter", size: "base", bold: false };
              updateContent("extra_sections", [...(content.extra_sections || []), newSection]);
            }} className="text-xs text-primary hover:text-primary/80 transition-colors flex items-center gap-1">
              + Add Text Section
            </button>
          </div>
        );
      case "tone":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <Label className="text-xs font-medium">Page Tone / Voice</Label>
            <ToneManager
              tones={tones}
              selectedTones={content.tones || []}
              multiSelect
              onSelect={() => {}}
              onToggle={toggleTones}
              onAdd={addTone}
              onUpdate={updateTone}
              onDelete={deleteTone}
              compact
            />
            {(content.tones || []).length > 0 && (
              <p className="text-[10px] text-muted-foreground">Selected tones: <span className="font-medium text-foreground">{(content.tones || []).join(", ")}</span></p>
            )}
          </div>
        );
      case "media":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <Label className="text-xs font-medium flex items-center gap-1.5"><Video className="w-3.5 h-3.5" /> Promo Video</Label>
            {content.media_video ? (
              <div className="space-y-2">
                <video src={content.media_video} controls className="w-full max-h-48 rounded-lg border border-border" />
                <button onClick={() => updateContent("media_video", "")} className="text-[10px] text-destructive hover:underline">Remove video</button>
              </div>
            ) : (
              <label className={cn("flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border text-xs text-muted-foreground hover:border-primary hover:text-primary cursor-pointer transition-colors", uploadingMedia && "opacity-50 pointer-events-none")}>
                {uploadingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                Upload promo video
                <input type="file" accept="video/*" className="hidden" onChange={(e: any) => handleMediaUpload(e, "video")} />
              </label>
            )}
            <Label className="text-xs font-medium flex items-center gap-1.5 pt-2"><Image className="w-3.5 h-3.5" /> Product Photos</Label>
            <div className="flex flex-wrap gap-2">
              {(content.media_photos || []).map((url: string, i: number) => (
                <div key={i} className="relative group">
                  <img src={url} alt={`Photo ${i + 1}`} className="w-20 h-20 rounded-lg border border-border object-cover" />
                  <button onClick={() => removeMediaPhoto(url)} className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full w-4 h-4 flex items-center justify-center text-[8px] opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                </div>
              ))}
              <label className={cn("flex flex-col items-center justify-center w-20 h-20 rounded-lg border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary cursor-pointer transition-colors", uploadingMedia && "opacity-50 pointer-events-none")}>
                {uploadingMedia ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Upload className="w-4 h-4" /><span className="text-[8px] mt-0.5">Add photos</span></>}
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e: any) => handleMediaUpload(e, "photos")} />
              </label>
            </div>
          </div>
        );
      case "products":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <Label className="text-xs font-medium flex items-center gap-1.5"><Package className="w-3.5 h-3.5" /> Linked Products</Label>
            {(content.linked_products || []).length > 0 && (
              <div className="space-y-1.5">
                {(content.linked_products || []).map((pid: string) => {
                  const prod = catalogProducts.find((p: any) => p.id === pid);
                  if (!prod) return (
                    <div key={pid} className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/30 border border-border/50">
                      <span className="text-[10px] text-muted-foreground italic">Product not found</span>
                      <button onClick={() => removeProductFromPage(pid)} className="text-destructive text-[10px]">✕</button>
                    </div>
                  );
                  return (
                    <div key={pid} className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/30 border border-border/50">
                      <div className="flex items-center gap-2">
                        {prod.image_urls?.[0] && <img src={prod.image_urls[0]} className="w-6 h-6 rounded object-cover" />}
                        <span className="text-xs font-medium text-foreground">{prod.name}</span>
                        <span className="text-[10px] text-muted-foreground">{prod.currency} {prod.price}</span>
                      </div>
                      <button onClick={() => removeProductFromPage(pid)} className="text-destructive text-[10px] hover:underline">Remove</button>
                    </div>
                  );
                })}
              </div>
            )}
            {catalogProducts.length > 0 ? (
              <Select onValueChange={addProductToPage} value="">
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="+ Add product from catalog" /></SelectTrigger>
                <SelectContent>
                  {catalogProducts.filter((p: any) => !(content.linked_products || []).includes(p.id)).map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="text-xs">{p.name} — {p.currency} {p.price}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <p className="text-[10px] text-muted-foreground italic">No products in catalog.</p>
            )}
          </div>
        );
      case "funnel_link":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <Label className="text-xs font-medium flex items-center gap-1.5"><Link2 className="w-3.5 h-3.5" /> Linked Funnel Flow</Label>
            {content.linked_funnel_id ? (
              <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/30 border border-border/50">
                <div className="flex items-center gap-2">
                  <span className="text-xs">{availableFunnels.find((f: any) => f.id === content.linked_funnel_id)?.icon || "🔗"}</span>
                  <span className="text-xs font-medium text-foreground">
                    {availableFunnels.find((f: any) => f.id === content.linked_funnel_id)?.name || "Unknown funnel"}
                  </span>
                </div>
                <button onClick={() => updateContent("linked_funnel_id", "")} className="text-destructive text-[10px] hover:underline">Unlink</button>
              </div>
            ) : (
              availableFunnels.length > 0 ? (
                <Select onValueChange={linkFunnelFlow} value="">
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="+ Link a funnel flow" /></SelectTrigger>
                  <SelectContent>
                    {availableFunnels.map((f: any) => (
                      <SelectItem key={f.id} value={f.id}>
                        <span className="text-xs">{f.icon || "🔗"} {f.name} ({f.status})</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-[10px] text-muted-foreground italic">No funnels created yet.</p>
              )
            )}
          </div>
        );
      case "cta":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <Label className={cn(hiddenSections.includes("cta") && "line-through text-muted-foreground")}>CTA Button Text</Label>
                  <div className="flex items-center gap-1">
                    {content.cta_text && <CopyBtn text={content.cta_text} label="CTA Text" />}
                    <SectionToggle sectionKey="cta" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
                    <InlineEmojiButton onInsert={(emoji: string) => updateContent("cta_text", (content.cta_text || "Start Free Trial") + emoji)} />
                  </div>
                </div>
                <Input value={content.cta_text || "Start Free Trial"} onChange={(e: any) => updateContent("cta_text", e.target.value)} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label>CTA Button URL</Label>
                  {content.cta_url && <CopyBtn text={content.cta_url} label="CTA URL" />}
                </div>
                <Input value={content.cta_url || "/auth"} onChange={(e: any) => updateContent("cta_url", e.target.value)} />
              </div>
            </div>
          </div>
        );
      case "hero_color":
        return (
          <div key={section.id} className={wrapperClass} onDragOver={(e: React.DragEvent) => { e.preventDefault(); setDragOverIdx(idx); }} onDrop={() => handleDrop(idx)}>
            {dragHandle}
            <Label>Hero Accent Color</Label>
            <HeroColorPicker
              value={content.hero_color || "hsl(217, 91%, 60%)"}
              onChange={(color: string) => updateContent("hero_color", color)}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-[10px] text-muted-foreground flex items-center gap-1">
        <GripVertical className="w-3 h-3 inline" /> Drag sections or use arrows to reorder
      </p>
      {sectionOrder.map((section, idx) => renderSection(section, idx))}
    </div>
  );
};

const FunnelPageEditor = ({ page, onBack }: Props) => {
  const [content, setContent] = useState<any>(page.page_content || {});
  const [title, setTitle] = useState(page.title);
  const [slug, setSlug] = useState(page.slug);
  const [template, setTemplate] = useState(page.template);
  const [saving, setSaving] = useState(false);
  const [features, setFeatures] = useState<{ icon: string; title: string; desc: string }[]>(content.features || []);
  const [hiddenSections, setHiddenSections] = useState<string[]>(content.hidden_sections || []);
  const { tones, addTone, updateTone, deleteTone } = useAdminTones();
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [availableFunnels, setAvailableFunnels] = useState<any[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  useEffect(() => {
    const fetchCatalogAndFunnels = async () => {
      const [prodRes, funnelRes] = await Promise.all([
        supabase.from("funnel_products").select("id, name, price, currency, product_type, image_urls").eq("status", "active").order("created_at", { ascending: false }),
        supabase.from("funnels").select("id, name, icon, status").order("created_at", { ascending: false }),
      ]);
      setCatalogProducts((prodRes.data as any[]) || []);
      setAvailableFunnels((funnelRes.data as any[]) || []);
    };
    fetchCatalogAndFunnels();
  }, []);

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: "photos" | "video") => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingMedia(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const ext = file.name.split(".").pop();
        const path = `page-media/${page.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("funnel-products").upload(path, file);
        if (error) throw error;
        const { data: urlData } = supabase.storage.from("funnel-products").getPublicUrl(path);
        uploadedUrls.push(urlData.publicUrl);
      }
      if (type === "photos") {
        updateContent("media_photos", [...(content.media_photos || []), ...uploadedUrls]);
      } else {
        updateContent("media_video", uploadedUrls[0]);
      }
      toast({ title: type === "photos" ? "Photos uploaded" : "Video uploaded" });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    }
    setUploadingMedia(false);
  };

  const removeMediaPhoto = (url: string) => {
    updateContent("media_photos", (content.media_photos || []).filter((u: string) => u !== url));
  };

  const addProductToPage = (productId: string) => {
    const existing = content.linked_products || [];
    if (existing.includes(productId)) return;
    updateContent("linked_products", [...existing, productId]);
  };

  const removeProductFromPage = (productId: string) => {
    updateContent("linked_products", (content.linked_products || []).filter((id: string) => id !== productId));
  };

  const linkFunnelFlow = (funnelId: string) => {
    updateContent("linked_funnel_id", funnelId);
  };

  // Undo history
  const historyRef = useRef<{ content: any; features: any }[]>([]);
  const lastPushRef = useRef<number>(0);
  const [canUndo, setCanUndo] = useState(false);

  const pushHistory = useCallback(() => {
    const now = Date.now();
    if (now - lastPushRef.current < 500) return; // debounce rapid changes
    lastPushRef.current = now;
    historyRef.current.push({ content: JSON.parse(JSON.stringify(content)), features: JSON.parse(JSON.stringify(features)) });
    if (historyRef.current.length > 50) historyRef.current.shift();
    setCanUndo(true);
  }, [content, features]);

  const handleUndo = () => {
    const prev = historyRef.current.pop();
    if (prev) {
      setContent(prev.content);
      setFeatures(prev.features);
      setHiddenSections(prev.content.hidden_sections || []);
      toast({ title: "Undone", description: "Reverted to previous state" });
    }
    setCanUndo(historyRef.current.length > 0);
  };

  const toggleHiddenSection = (key: string) => {
    pushHistory();
    setHiddenSections(prev => {
      const next = prev.includes(key) ? prev.filter(s => s !== key) : [...prev, key];
      updateContent("hidden_sections", next);
      return next;
    });
  };

  const updateContent = (key: string, value: any) => {
    pushHistory();
    setContent((prev: any) => ({ ...prev, [key]: value }));
  };

  const updateContentSilent = (key: string, value: any) => {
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
      // Auto-backup to static_pages (Page Manager)
      syncFunnelToStaticPage({
        slug: slug.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
        title,
        template,
        page_content: updatedContent,
      });
      toast({ title: "Page saved" });
    }
    setSaving(false);
  };

  const previewUrl = `${window.location.origin}/go/${slug}?test`;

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
          <button onClick={handleUndo} disabled={!canUndo} className="flex items-center gap-1.5 px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs hover:text-foreground disabled:opacity-30 transition-colors" title="Undo last change">
            <Undo2 className="w-3.5 h-3.5" /> Undo
          </button>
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
          {/* Visibility Controls */}
          <div className="bg-muted/20 border border-border rounded-lg p-3 space-y-2">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Section Visibility (hidden sections won't show on the live page)</p>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "headline", label: "Headline" },
                { key: "subheadline", label: "Subheadline" },
                { key: "headline2", label: "Headline 2" },
                { key: "subheadline2", label: "Subheadline 2" },
                { key: "body", label: "Body" },
                { key: "cta", label: "CTA / Form" },
                { key: "features", label: "Features" },
                { key: "pricing", label: "Pricing" },
              ].map(s => (
                <button
                  key={s.key}
                  onClick={() => toggleHiddenSection(s.key)}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-medium border transition-all",
                    hiddenSections.includes(s.key)
                      ? "border-destructive/50 bg-destructive/10 text-destructive line-through"
                      : "border-border bg-muted/30 text-foreground"
                  )}
                >
                  {hiddenSections.includes(s.key) ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reorderable content sections */}
          <ContentSectionReorder content={content} title={title} slug={slug} setTitle={setTitle} setSlug={setSlug} hiddenSections={hiddenSections} toggleHiddenSection={toggleHiddenSection} updateContent={updateContent} updateContentSilent={updateContentSilent} pushHistory={pushHistory} tones={tones} addTone={addTone} updateTone={updateTone} deleteTone={deleteTone} catalogProducts={catalogProducts} availableFunnels={availableFunnels} uploadingMedia={uploadingMedia} handleMediaUpload={handleMediaUpload} removeMediaPhoto={removeMediaPhoto} addProductToPage={addProductToPage} removeProductFromPage={removeProductFromPage} linkFunnelFlow={linkFunnelFlow} />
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
            <p style={{
              fontFamily: content.headline_font || "Inter",
              fontWeight: (content.headline_bold === undefined || content.headline_bold === "true" || content.headline_bold === true) ? 800 : 400,
              fontSize: content.headline_custom_size || ({ "2xl": "1.5rem", "3xl": "1.875rem", "4xl": "2.25rem", "5xl": "3rem", "6xl": "3.75rem" } as any)[content.headline_size || "5xl"],
              color: content.headline_color || undefined,
              fontStyle: content.headline_effect === "italic" ? "italic" : undefined,
              textTransform: content.headline_effect === "uppercase" ? "uppercase" : undefined,
              textDecoration: content.headline_effect === "underline" ? "underline" : undefined,
            }} className="text-foreground leading-tight">
              {content.headline || "Your Headline"}
            </p>
            <p style={{
              fontFamily: content.body_font || "Inter",
              fontWeight: content.subheadline_bold === "true" ? 700 : 400,
              fontSize: content.subheadline_custom_size || ({ sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem", "2xl": "1.5rem" } as any)[content.subheadline_size || "xl"],
              color: content.subheadline_color || undefined,
              fontStyle: content.subheadline_effect === "italic" ? "italic" : undefined,
              textTransform: content.subheadline_effect === "uppercase" ? "uppercase" : undefined,
            }} className="text-muted-foreground">
              {content.subheadline || "Your subheadline"}
            </p>
            <p style={{
              fontFamily: content.body_font || "Inter",
              fontWeight: content.body_bold === "true" ? 700 : 400,
              fontSize: content.body_custom_size || ({ xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem" } as any)[content.body_size || "sm"],
              color: content.body_color || undefined,
              fontStyle: content.body_effect === "italic" ? "italic" : undefined,
              textTransform: content.body_effect === "uppercase" ? "uppercase" : undefined,
            }} className="text-muted-foreground">
              {content.body?.slice(0, 100) || "Body text preview..."}
            </p>
          </div>
        </TabsContent>

        <TabsContent value="features" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Add feature cards that appear on the landing page.</p>
            <div className="flex items-center gap-2">
              {features.length > 0 && (
                <button
                  onClick={() => {
                    const text = features.map(f => `${f.icon} ${f.title}: ${f.desc}`).join("\n");
                    copyToClipboard(text, "All features");
                  }}
                  className="flex items-center gap-1 px-2 py-1 text-[10px] text-muted-foreground hover:text-primary border border-border rounded-md transition-colors"
                >
                  <Clipboard className="w-3 h-3" /> Copy All
                </button>
              )}
              <SectionToggle sectionKey="features" hiddenSections={hiddenSections} onToggle={toggleHiddenSection} />
            </div>
          </div>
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
              <div className="flex flex-col gap-1 mt-1">
                <button
                  onClick={() => copyToClipboard(`${feat.icon} ${feat.title}: ${feat.desc}`, `Feature ${i + 1}`)}
                  className="p-1.5 text-muted-foreground hover:text-primary transition-colors"
                  title="Copy feature"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => removeFeature(i)} className="p-1.5 text-muted-foreground hover:text-destructive transition-colors">✕</button>
              </div>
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
