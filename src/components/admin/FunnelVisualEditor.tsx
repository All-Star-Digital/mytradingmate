import { useState, useEffect, useRef } from "react";
import { GripVertical, Check, Plus, Trash2, Move, Type } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import InlineEmojiButton from "./InlineEmojiButton";
import HeroColorPicker from "./HeroColorPicker";

export interface ExtraSection {
  id: string;
  text: string;
  font?: string;
  size?: string;
  bold?: boolean;
}

interface BlockItem {
  id: string;
  type: "headline" | "subheadline" | "body" | "cta" | "features" | "color" | "extra_section";
  label: string;
  sectionIndex?: number;
}

interface Props {
  content: any;
  features: { icon: string; title: string; desc: string }[];
  onContentChange: (key: string, value: any) => void;
  onFeaturesChange: (features: { icon: string; title: string; desc: string }[]) => void;
}

const FONT_OPTIONS = ["Inter", "JetBrains Mono", "Georgia", "Playfair Display", "Oswald", "Raleway", "Merriweather", "Roboto Slab", "Montserrat", "Poppins"];
const SIZE_OPTIONS = [
  { value: "xs", label: "XS" },
  { value: "sm", label: "Small" },
  { value: "base", label: "Base" },
  { value: "lg", label: "Large" },
  { value: "xl", label: "XL" },
  { value: "2xl", label: "2XL" },
];

const FunnelVisualEditor = ({ content, features, onContentChange, onFeaturesChange }: Props) => {
  const extraSections: ExtraSection[] = content.extra_sections || [];

  const buildBlocks = (): BlockItem[] => {
    const base: BlockItem[] = [
      { id: "headline", type: "headline", label: "Headline" },
      { id: "subheadline", type: "subheadline", label: "Subheadline" },
      { id: "body", type: "body", label: "Body Text" },
    ];
    extraSections.forEach((s, i) => {
      base.push({ id: `extra_${s.id}`, type: "extra_section", label: `Section ${i + 1}`, sectionIndex: i });
    });
    base.push(
      { id: "features", type: "features", label: "Features" },
      { id: "cta", type: "cta", label: "Call to Action" },
      { id: "color", type: "color", label: "Hero Color" },
    );
    return base;
  };

  const [blockOrder, setBlockOrder] = useState<BlockItem[]>(() => {
    const blocks = buildBlocks();
    const savedOrder: string[] | undefined = content.block_order;
    if (savedOrder && Array.isArray(savedOrder)) {
      const sorted = savedOrder
        .map(id => blocks.find(b => b.id === id))
        .filter(Boolean) as BlockItem[];
      // Add any new blocks not in saved order
      blocks.forEach(b => { if (!sorted.find(s => s.id === b.id)) sorted.push(b); });
      return sorted;
    }
    return blocks;
  });
  const [editingBlock, setEditingBlock] = useState<string | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [featDragIdx, setFeatDragIdx] = useState<number | null>(null);
  const [featDragOverIdx, setFeatDragOverIdx] = useState<number | null>(null);

  // Sync block order when extra sections change
  const prevExtraLenRef = useRef(extraSections.length);
  useEffect(() => {
    if (extraSections.length !== prevExtraLenRef.current) {
      prevExtraLenRef.current = extraSections.length;
      const currentBlocks = buildBlocks();
      const savedOrder: string[] | undefined = content.block_order;
      if (savedOrder && Array.isArray(savedOrder)) {
        const sorted = savedOrder
          .map(id => currentBlocks.find(b => b.id === id))
          .filter(Boolean) as BlockItem[];
        currentBlocks.forEach(b => { if (!sorted.find(s => s.id === b.id)) sorted.push(b); });
        setBlockOrder(sorted);
      } else {
        setBlockOrder(currentBlocks);
      }
    }
  }, [extraSections.length]);

  const handleBlockDragStart = (idx: number) => setDragIdx(idx);
  const handleBlockDragOver = (e: React.DragEvent, idx: number) => { e.preventDefault(); setDragOverIdx(idx); };
  const handleBlockDrop = (idx: number) => {
    if (dragIdx === null || dragIdx === idx) { setDragIdx(null); setDragOverIdx(null); return; }
    const newOrder = [...blockOrder];
    const [moved] = newOrder.splice(dragIdx, 1);
    newOrder.splice(idx, 0, moved);
    setBlockOrder(newOrder);
    // Persist the block order to content so it saves to DB
    onContentChange("block_order", newOrder.map(b => b.id));
    setDragIdx(null);
    setDragOverIdx(null);
  };

  const handleFeatDragStart = (idx: number) => setFeatDragIdx(idx);
  const handleFeatDragOver = (e: React.DragEvent, idx: number) => { e.preventDefault(); setFeatDragOverIdx(idx); };
  const handleFeatDrop = (idx: number) => {
    if (featDragIdx === null || featDragIdx === idx) { setFeatDragIdx(null); setFeatDragOverIdx(null); return; }
    const newFeats = [...features];
    const [moved] = newFeats.splice(featDragIdx, 1);
    newFeats.splice(idx, 0, moved);
    onFeaturesChange(newFeats);
    setFeatDragIdx(null);
    setFeatDragOverIdx(null);
  };

  const updateExtraSection = (index: number, updates: Partial<ExtraSection>) => {
    const updated = [...extraSections];
    updated[index] = { ...updated[index], ...updates };
    onContentChange("extra_sections", updated);
  };

  const addExtraSection = () => {
    const newSection: ExtraSection = { id: crypto.randomUUID(), text: "", font: "Inter", size: "base", bold: false };
    onContentChange("extra_sections", [...extraSections, newSection]);
  };

  const removeExtraSection = (index: number) => {
    onContentChange("extra_sections", extraSections.filter((_, i) => i !== index));
  };

  const accentColor = content.hero_color || "hsl(217, 91%, 60%)";
  const sizeMap: Record<string, string> = { xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem", "2xl": "1.5rem" };

  const renderBlockContent = (block: BlockItem) => {
    const isEditing = editingBlock === block.id;

    switch (block.type) {
      case "headline":
        return isEditing ? (
          <div className="flex items-center gap-2">
            <Input value={content.headline || ""} onChange={e => onContentChange("headline", e.target.value)} placeholder="Your headline..." className="text-lg font-bold" autoFocus />
            <InlineEmojiButton onInsert={emoji => onContentChange("headline", (content.headline || "") + emoji)} />
          </div>
        ) : (
          <h2 style={{ fontFamily: content.headline_font || "Inter", fontWeight: 800, fontSize: "1.5rem" }} className="text-foreground leading-tight">
            {content.headline || <span className="text-muted-foreground italic">Click to add headline...</span>}
          </h2>
        );

      case "subheadline":
        return isEditing ? (
          <div className="flex items-center gap-2">
            <Input value={content.subheadline || ""} onChange={e => onContentChange("subheadline", e.target.value)} placeholder="Supporting text..." autoFocus />
            <InlineEmojiButton onInsert={emoji => onContentChange("subheadline", (content.subheadline || "") + emoji)} />
          </div>
        ) : (
          <p style={{ fontFamily: content.body_font || "Inter" }} className="text-muted-foreground text-sm">
            {content.subheadline || <span className="italic">Click to add subheadline...</span>}
          </p>
        );

      case "body":
        return isEditing ? (
          <div className="flex items-start gap-2">
            <Textarea value={content.body || ""} onChange={e => onContentChange("body", e.target.value)} placeholder="Main content..." rows={4} autoFocus />
            <InlineEmojiButton onInsert={emoji => onContentChange("body", (content.body || "") + emoji)} />
          </div>
        ) : (
          <p style={{ fontFamily: content.body_font || "Inter" }} className="text-muted-foreground text-xs leading-relaxed whitespace-pre-line">
            {content.body?.slice(0, 200) || <span className="italic">Click to add body text...</span>}
            {content.body?.length > 200 && "..."}
          </p>
        );

      case "extra_section": {
        const idx = block.sectionIndex!;
        const section = extraSections[idx];
        if (!section) return null;

        return isEditing ? (
          <div className="space-y-2" onClick={e => e.stopPropagation()}>
            <div className="flex items-start gap-2">
              <Textarea value={section.text} onChange={e => updateExtraSection(idx, { text: e.target.value })} placeholder="Section text..." rows={3} autoFocus />
              <InlineEmojiButton onInsert={emoji => updateExtraSection(idx, { text: section.text + emoji })} />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <Type className="w-3 h-3 text-muted-foreground" />
                <Select value={section.font || "Inter"} onValueChange={v => updateExtraSection(idx, { font: v })}>
                  <SelectTrigger className="h-7 text-[10px] w-28"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {FONT_OPTIONS.map(f => <SelectItem key={f} value={f}><span style={{ fontFamily: f }}>{f}</span></SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Select value={section.size || "base"} onValueChange={v => updateExtraSection(idx, { size: v })}>
                <SelectTrigger className="h-7 text-[10px] w-20"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SIZE_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <button
                onClick={() => updateExtraSection(idx, { bold: !section.bold })}
                className={cn("h-7 px-2 rounded text-[10px] font-bold border transition-colors", section.bold ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground border-border")}
              >B</button>
              <button onClick={() => removeExtraSection(idx)} className="ml-auto p-1 text-muted-foreground hover:text-destructive transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <p style={{ fontFamily: section.font || "Inter", fontSize: sizeMap[section.size || "base"], fontWeight: section.bold ? 700 : 400 }} className="text-muted-foreground leading-relaxed whitespace-pre-line">
            {section.text?.slice(0, 200) || <span className="italic">Click to add section text...</span>}
            {(section.text?.length || 0) > 200 && "..."}
          </p>
        );
      }

      case "cta":
        return isEditing ? (
          <div className="grid grid-cols-2 gap-2" onClick={e => e.stopPropagation()}>
            <div>
              <label className="text-[10px] text-muted-foreground uppercase">Button Text</label>
              <div className="flex items-center gap-1">
                <Input value={content.cta_text || "Start Free Trial"} onChange={e => onContentChange("cta_text", e.target.value)} autoFocus />
                <InlineEmojiButton onInsert={emoji => onContentChange("cta_text", (content.cta_text || "") + emoji)} />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground uppercase">Button URL</label>
              <Input value={content.cta_url || "/auth"} onChange={e => onContentChange("cta_url", e.target.value)} />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <button className="px-6 py-2 rounded-lg text-white font-bold text-sm shadow-md" style={{ backgroundColor: accentColor }}>
              {content.cta_text || "Start Free Trial"}
            </button>
            <span className="text-[10px] text-muted-foreground font-mono">→ {content.cta_url || "/auth"}</span>
          </div>
        );

      case "features":
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2">
              {features.map((feat, i) => (
                <div
                  key={i}
                  draggable
                  onDragStart={() => handleFeatDragStart(i)}
                  onDragOver={e => handleFeatDragOver(e, i)}
                  onDrop={() => handleFeatDrop(i)}
                  onDragEnd={() => { setFeatDragIdx(null); setFeatDragOverIdx(null); }}
                  className={cn(
                    "flex items-center gap-2 bg-card border border-border rounded-lg p-2 transition-all cursor-grab active:cursor-grabbing",
                    featDragOverIdx === i && "border-primary bg-primary/5",
                    featDragIdx === i && "opacity-40"
                  )}
                >
                  <GripVertical className="w-3.5 h-3.5 text-muted-foreground/50 shrink-0" />
                  <span className="text-lg shrink-0">{feat.icon}</span>
                  {isEditing ? (
                    <div className="flex-1 flex items-center gap-1" onClick={e => e.stopPropagation()}>
                      <Input value={feat.icon} onChange={e => { const nf = [...features]; nf[i] = { ...nf[i], icon: e.target.value }; onFeaturesChange(nf); }} className="w-12 text-center" />
                      <Input value={feat.title} onChange={e => { const nf = [...features]; nf[i] = { ...nf[i], title: e.target.value }; onFeaturesChange(nf); }} placeholder="Title" className="flex-1" />
                      <Input value={feat.desc} onChange={e => { const nf = [...features]; nf[i] = { ...nf[i], desc: e.target.value }; onFeaturesChange(nf); }} placeholder="Desc" className="flex-1" />
                      <button onClick={() => onFeaturesChange(features.filter((_, fi) => fi !== i))} className="p-1 text-muted-foreground hover:text-destructive">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{feat.title || "Untitled"}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{feat.desc}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {isEditing && (
              <button onClick={() => onFeaturesChange([...features, { icon: "✨", title: "", desc: "" }])} className="text-xs text-primary hover:text-primary/80 flex items-center gap-1">
                <Plus className="w-3 h-3" /> Add Feature
              </button>
            )}
          </div>
        );

      case "color":
        return isEditing ? (
          <div onClick={e => e.stopPropagation()}>
            <HeroColorPicker value={accentColor} onChange={color => onContentChange("hero_color", color)} />
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg border border-border shadow-sm" style={{ backgroundColor: accentColor }} />
            <span className="text-xs text-muted-foreground font-mono">{accentColor}</span>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-muted-foreground">
          <Move className="w-3.5 h-3.5 inline mr-1" />
          Drag to reorder · Click to edit inline
        </p>
        <div className="flex items-center gap-2">
          <button onClick={addExtraSection} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors">
            <Plus className="w-3.5 h-3.5" /> Add Section
          </button>
          {editingBlock && (
            <button onClick={() => setEditingBlock(null)} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
              <Check className="w-3.5 h-3.5" /> Done editing
            </button>
          )}
        </div>
      </div>

      <div className="relative rounded-xl border border-border overflow-hidden" style={{ background: `radial-gradient(ellipse at 50% 20%, ${accentColor}15, transparent 60%)` }}>
        <div className="p-6 space-y-1">
          {blockOrder.map((block, idx) => (
            <div
              key={block.id}
              draggable
              onDragStart={() => handleBlockDragStart(idx)}
              onDragOver={e => handleBlockDragOver(e, idx)}
              onDrop={() => handleBlockDrop(idx)}
              onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
              onClick={() => setEditingBlock(editingBlock === block.id ? null : block.id)}
              className={cn(
                "group relative rounded-lg border border-transparent p-3 transition-all cursor-pointer",
                "hover:border-primary/30 hover:bg-primary/5",
                editingBlock === block.id && "border-primary bg-primary/5 ring-1 ring-primary/20",
                dragOverIdx === idx && "border-primary border-dashed bg-primary/10",
                dragIdx === idx && "opacity-40"
              )}
            >
              <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing">
                <GripVertical className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="absolute right-2 top-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-[9px] uppercase tracking-wider text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                  {block.label}
                </span>
              </div>
              {renderBlockContent(block)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default FunnelVisualEditor;