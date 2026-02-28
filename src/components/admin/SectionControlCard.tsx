import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Lock, Unlock, Save } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionDefault {
  label: string;
  free: boolean;
}

type SectionDefaults = Record<string, SectionDefault>;

interface SectionControlCardProps {
  sectionDefaults: SectionDefaults;
  onUpdate: (defaults: SectionDefaults) => void;
}

const SECTION_GROUPS = [
  {
    title: "Main Sections",
    keys: ["dashboard", "journal", "riskreward", "goals", "position"],
  },
  {
    title: "Account Management",
    keys: ["myaccounts", "capital", "dca", "strategies", "settings"],
  },
  {
    title: "Goals",
    keys: ["goals", "firemeup", "healthgoals"],
  },
  {
    title: "Budget",
    keys: ["budget-dashboard", "budget-setup", "budget-budget", "budget-subscriptions", "budget-goals", "budget-debt", "budget-addtx", "budget-myaccounts"],
  },
];

// Deduplicate keys across groups
const getAllUniqueKeys = () => {
  const seen = new Set<string>();
  return SECTION_GROUPS.map((g) => ({
    ...g,
    keys: g.keys.filter((k) => {
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }),
  })).filter((g) => g.keys.length > 0);
};

const SectionControlCard = ({ sectionDefaults, onUpdate }: SectionControlCardProps) => {
  const [local, setLocal] = useState<SectionDefaults>(sectionDefaults);
  const [saving, setSaving] = useState(false);

  const toggle = (key: string) => {
    setLocal((prev) => ({
      ...prev,
      [key]: { ...prev[key], free: !prev[key]?.free },
    }));
  };

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.functions.invoke("admin-stats", {
      body: { action: "update_section_defaults", defaults: local },
    });
    if (error) {
      toast.error("Failed to save section defaults");
    } else {
      toast.success("Section defaults saved");
      onUpdate(local);
    }
    setSaving(false);
  };

  const groups = getAllUniqueKeys();

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-foreground">Section Access Control</h2>
          <p className="text-xs text-muted-foreground">Toggle which sections free users can access. Premium users always get everything.</p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-6">
        {groups.map((group) => (
          <div key={group.title}>
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">{group.title}</h3>
            <div className="space-y-2">
              {group.keys.map((key) => {
                const section = local[key];
                if (!section) return null;
                return (
                  <div key={key} className="flex items-center justify-between px-3 py-2 rounded-lg bg-muted/30 border border-border/50">
                    <div className="flex items-center gap-2">
                      {section.free ? (
                        <Unlock className="w-3.5 h-3.5 text-profit" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-destructive" />
                      )}
                      <span className="text-sm text-foreground">{section.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("text-[10px] font-bold", section.free ? "text-profit" : "text-destructive")}>
                        {section.free ? "FREE" : "PREMIUM"}
                      </span>
                      <Switch
                        checked={section.free}
                        onCheckedChange={() => toggle(key)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SectionControlCard;
