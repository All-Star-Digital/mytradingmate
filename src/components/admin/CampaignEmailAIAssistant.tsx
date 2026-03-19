import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Loader2, Wand2, Check, X, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const TONES = [
  { value: "friendly", label: "Friendly", icon: "😊" },
  { value: "urgent", label: "Urgent", icon: "🔥" },
  { value: "professional", label: "Professional", icon: "💼" },
  { value: "playful", label: "Playful", icon: "🎮" },
  { value: "educational", label: "Educational", icon: "💡" },
  { value: "personal", label: "Personal", icon: "🤝" },
];

const EMAIL_TYPES = [
  { value: "welcome", label: "Welcome / Onboarding", icon: "👋" },
  { value: "feature_highlight", label: "Feature Highlight", icon: "⭐" },
  { value: "retention", label: "Re-engagement", icon: "🔄" },
  { value: "upsell", label: "Upsell / Upgrade", icon: "💎" },
  { value: "milestone", label: "Milestone / Achievement", icon: "🏆" },
  { value: "tips", label: "Tips & Tricks", icon: "💡" },
  { value: "announcement", label: "Announcement", icon: "📢" },
  { value: "feedback", label: "Feedback Request", icon: "📝" },
];

interface Props {
  campaignName: string;
  campaignType: string;
  existingStepCount: number;
  onApply: (title: string, message: string) => void;
}

const CampaignEmailAIAssistant = ({ campaignName, campaignType, existingStepCount, onApply }: Props) => {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [tone, setTone] = useState("friendly");
  const [emailType, setEmailType] = useState("welcome");
  const [generating, setGenerating] = useState(false);
  const [preview, setPreview] = useState<{ title: string; message: string } | null>(null);

  const generate = async () => {
    if (!instruction.trim()) {
      toast.error("Please describe what the email should be about");
      return;
    }
    setGenerating(true);
    setPreview(null);

    const selectedTone = TONES.find(t => t.value === tone);
    const selectedType = EMAIL_TYPES.find(t => t.value === emailType);

    try {
      const { data, error } = await supabase.functions.invoke("admin-ai-tasks", {
        body: {
          action: "customize_email",
          context: {
            instruction: `Create a NEW ${selectedType?.label || emailType} email for the "${campaignName}" campaign (${campaignType} flow). This campaign already has ${existingStepCount} emails. The new email should be for Day ${existingStepCount + 1}. Requirements: ${instruction.trim()}. Tone: ${selectedTone?.label || tone}. Write engaging subject line and full email body. Use {{first_name}} placeholder for personalization.`,
            currentTitle: "",
            currentMessage: "",
            dayNumber: existingStepCount + 1,
          },
        },
      });

      if (error) throw error;
      if (data?.email?.title && data?.email?.message) {
        setPreview(data.email);
        toast.success("Email generated — review below");
      } else {
        toast.error("AI returned empty response");
      }
    } catch (e: any) {
      if (e?.status === 429) toast.error("Rate limit exceeded, try again shortly");
      else if (e?.status === 402) toast.error("AI credits depleted");
      else toast.error("Email generation failed");
    }
    setGenerating(false);
  };

  const apply = () => {
    if (!preview) return;
    onApply(preview.title, preview.message);
    setPreview(null);
    setInstruction("");
    setOpen(false);
    toast.success("AI email added as new step ✅");
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex-1 py-2 border border-dashed border-purple-500/30 rounded-lg text-xs text-purple-400 hover:bg-purple-500/5 transition-colors flex items-center justify-center gap-1.5"
      >
        <Sparkles className="w-3.5 h-3.5" /> AI Create Email
      </button>
    );
  }

  return (
    <div className="bg-gradient-to-br from-purple-500/5 to-primary/5 border border-purple-500/20 rounded-xl p-4 space-y-3 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-purple-400" />
          <h4 className="font-semibold text-sm text-foreground">AI Email Creator</h4>
        </div>
        <button onClick={() => { setOpen(false); setPreview(null); }} className="text-muted-foreground hover:text-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>

      {!preview ? (
        <>
          {/* Email type */}
          <div className="space-y-1.5">
            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Email Type</p>
            <div className="flex flex-wrap gap-1.5">
              {EMAIL_TYPES.map(t => (
                <button
                  key={t.value}
                  onClick={() => setEmailType(t.value)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[10px] font-medium border transition-all",
                    emailType === t.value
                      ? "border-purple-500 bg-purple-500/10 text-foreground"
                      : "border-border bg-muted/30 text-muted-foreground hover:border-purple-500/30"
                  )}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tone */}
          <div className="space-y-1.5">
            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Tone</p>
            <div className="flex flex-wrap gap-1.5">
              {TONES.map(t => (
                <button
                  key={t.value}
                  onClick={() => setTone(t.value)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[10px] font-medium border transition-all",
                    tone === t.value
                      ? "border-purple-500 bg-purple-500/10 text-foreground"
                      : "border-border bg-muted/30 text-muted-foreground hover:border-purple-500/30"
                  )}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-1.5">
            <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">What should this email cover?</p>
            <Textarea
              value={instruction}
              onChange={e => setInstruction(e.target.value)}
              placeholder="E.g. Introduce the portfolio tracking feature, highlight live market data, encourage users to add their first trade..."
              rows={3}
              maxLength={2000}
              className="text-sm"
            />
          </div>

          <button
            onClick={generate}
            disabled={generating || !instruction.trim()}
            className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white rounded-lg text-xs font-medium hover:bg-purple-500 disabled:opacity-50 transition-colors"
          >
            {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            {generating ? "Generating..." : "Generate Email"}
          </button>
        </>
      ) : (
        <div className="space-y-3">
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">Preview</p>
          <div className="bg-card border border-border rounded-lg p-3 space-y-2">
            <div>
              <span className="text-[10px] text-muted-foreground">Subject:</span>{" "}
              <span className="text-sm font-medium text-foreground">{preview.title}</span>
            </div>
            <div className="border-t border-border pt-2">
              <span className="text-[10px] text-muted-foreground">Body:</span>
              <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed mt-1">{preview.message}</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={apply}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-500 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Add as Step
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

export default CampaignEmailAIAssistant;
