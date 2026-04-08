import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Loader2, Wand2, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import ToneManager from "./ToneManager";
import { useAdminTones } from "@/hooks/useAdminTones";

interface Props {
  currentContent: any;
  currentTitle: string;
  onApply: (updates: any) => void;
}

const AIPageEditAssistant = ({ currentContent, currentTitle, onApply }: Props) => {
  const [instructions, setInstructions] = useState("");
  const [selectedTones, setSelectedTones] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const { tones, addTone, updateTone, deleteTone } = useAdminTones();

  const toggleTone = (name: string) => {
    setSelectedTones(prev =>
      prev.includes(name) ? prev.filter(t => t !== name) : [...prev, name]
    );
  };

  const generate = async () => {
    if (!instructions.trim()) return;
    setGenerating(true);
    setPreview(null);

    try {
      const fullContent = {
        title: currentTitle,
        ...currentContent,
      };

      const tone = selectedTones.length > 0 ? selectedTones.join(", ") : "professional";

      const { data, error } = await supabase.functions.invoke("edit-funnel-page", {
        body: { instructions: instructions.trim(), currentContent: fullContent, tone },
      });

      if (error) {
        toast({ title: "Error", description: error.message || "Failed to generate edits", variant: "destructive" });
        setGenerating(false);
        return;
      }

      if (data?.error) {
        toast({ title: "Error", description: data.error, variant: "destructive" });
        setGenerating(false);
        return;
      }

      setPreview(data);
    } catch (e: any) {
      toast({ title: "Error", description: e.message || "Edit generation failed", variant: "destructive" });
    }
    setGenerating(false);
  };

  const apply = () => {
    if (!preview) return;
    onApply(preview);
    setPreview(null);
    setInstructions("");
    toast({ title: "AI edits applied", description: "Review the changes and save when ready." });
  };

  return (
    <div className="bg-gradient-to-br from-purple-500/5 to-primary/5 border border-purple-500/20 rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-purple-400" />
        <h4 className="font-semibold text-sm text-foreground">AI Edit Assistant</h4>
      </div>

      {!preview ? (
        <>
          <Textarea
            value={instructions}
            onChange={e => setInstructions(e.target.value)}
            placeholder="E.g. Make the headline more urgent, add a feature about live market data, change the CTA to 'Join Now'..."
            rows={3}
            maxLength={2000}
            className="text-sm"
          />
          <ToneManager
            tones={tones}
            selectedTones={selectedTones}
            multiSelect
            onSelect={() => {}}
            onToggle={toggleTone}
            onAdd={addTone}
            onUpdate={updateTone}
            onDelete={deleteTone}
            compact
          />
          {selectedTones.length > 0 && (
            <p className="text-[10px] text-muted-foreground">Selected tones: <span className="font-medium text-foreground">{selectedTones.join(", ")}</span></p>
          )}
          <button
            onClick={generate}
            disabled={generating || !instructions.trim()}
            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-500 disabled:opacity-50 transition-colors"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            {generating ? "Generating..." : "Generate Edits"}
          </button>
        </>
      ) : (
        <div className="space-y-3">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Preview Changes</p>
          <div className="bg-card border border-border rounded-lg p-3 space-y-2 text-xs">
            {preview.title && (
              <div>
                <span className="text-muted-foreground">Title:</span>{" "}
                <span className="font-medium text-foreground">{preview.title}</span>
              </div>
            )}
            {preview.headline && (
              <div>
                <span className="text-muted-foreground">Headline:</span>{" "}
                <span className="font-semibold text-foreground">{preview.headline}</span>
              </div>
            )}
            {preview.subheadline && (
              <div>
                <span className="text-muted-foreground">Subheadline:</span>{" "}
                <span className="text-foreground">{preview.subheadline}</span>
              </div>
            )}
            {preview.body && (
              <div>
                <span className="text-muted-foreground">Body:</span>{" "}
                <span className="text-foreground">{preview.body.slice(0, 120)}...</span>
              </div>
            )}
            {preview.cta_text && (
              <div>
                <span className="text-muted-foreground">CTA:</span>{" "}
                <span className="inline-block px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">
                  {preview.cta_text} → {preview.cta_url}
                </span>
              </div>
            )}
            {preview.features && preview.features.length > 0 && (
              <div>
                <span className="text-muted-foreground">Features ({preview.features.length}):</span>
                <div className="grid grid-cols-2 gap-1 mt-1">
                  {preview.features.map((f: any, i: number) => (
                    <span key={i} className="bg-muted rounded px-1.5 py-0.5 text-[10px]">
                      {f.icon} {f.title}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={apply}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 transition-colors"
            >
              <Check className="w-3.5 h-3.5" /> Apply
            </button>
            <button
              onClick={() => setPreview(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-muted text-muted-foreground rounded-lg text-xs hover:bg-muted/80 transition-colors"
            >
              <X className="w-3.5 h-3.5" /> Discard
            </button>
            <button
              onClick={generate}
              disabled={generating}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/20 text-purple-400 rounded-lg text-xs hover:bg-purple-600/30 transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" /> Regenerate
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AIPageEditAssistant;
