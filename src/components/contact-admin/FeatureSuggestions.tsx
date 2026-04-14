import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Lightbulb, Send, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const menuSections = [
  { value: "dashboard", label: "Dashboard" },
  { value: "account-management", label: "Account Management" },
  { value: "calculators", label: "Calculators" },
  { value: "trade-journal", label: "Trade Journal" },
  { value: "my-goals", label: "My Goals" },
  { value: "my-budget", label: "My Budget" },
  { value: "contact-admin", label: "Contact Admin" },
  { value: "other", label: "Other / General" },
];

const FeatureSuggestions = () => {
  const { user } = useAuth();
  const [section, setSection] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user || !notes.trim() || !section) return;
    setSubmitting(true);
    try {
      await supabase.from("contact_admin_submissions").insert({
        user_id: user.id,
        category: "feature_suggestion",
        priority: "normal",
        menu_section: section,
        notes: notes.trim().slice(0, 2000),
      } as any);

      // Send email alert
      supabase.functions.invoke("send-submission-alert", {
        body: {
          type: "feature_suggestion",
          subject: `Feature Suggestion: ${section}`,
          details: { Section: section, Notes: notes.trim().slice(0, 500) },
        },
      }).catch(() => {});

      toast({ title: "💡 Suggestion Submitted!", description: "Thank you for helping us improve." });
      setSection("");
      setNotes("");
    } catch {
      toast({ title: "Error", description: "Failed to submit.", variant: "destructive" });
    }
    setSubmitting(false);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-yellow-500/10 flex items-center justify-center">
          <Lightbulb className="w-6 h-6 text-yellow-500" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground">Suggestions for Future Features</h2>
          <p className="text-sm text-muted-foreground">Help us shape the future of My Trading Mate</p>
        </div>
      </div>

      <div className="space-y-4 bg-card rounded-xl border border-border p-6">
        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Which section is this about? *</label>
          <Select value={section} onValueChange={setSection}>
            <SelectTrigger>
              <SelectValue placeholder="Select a section..." />
            </SelectTrigger>
            <SelectContent>
              {menuSections.map(s => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-foreground mb-1.5 block">Your Suggestion *</label>
          <Textarea
            placeholder="Describe your feature idea or improvement..."
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={6}
            maxLength={2000}
            className="resize-none"
          />
          <p className="text-xs text-muted-foreground mt-1">{notes.length}/2000</p>
        </div>

        <Button onClick={handleSubmit} disabled={submitting || !notes.trim() || !section} className="w-full">
          {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          Submit Suggestion
        </Button>
      </div>
    </div>
  );
};

export default FeatureSuggestions;
