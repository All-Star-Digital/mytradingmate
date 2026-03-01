import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Lock, Unlock, Save, Shield, Zap, TrendingUp, Crown, Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TIER_LABELS, TIER_PRICING, FEATURE_TIERS,
  type SubscriptionTier,
} from "@/lib/tierConfig";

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

const TIERS: Exclude<SubscriptionTier, 'free'>[] = ['bronze', 'silver', 'gold', 'platinum'];

const TIER_ICON_MAP: Record<string, typeof Shield> = {
  bronze: Shield,
  silver: Zap,
  gold: TrendingUp,
  platinum: Crown,
};

const TIER_COLOR_MAP: Record<string, string> = {
  bronze: 'text-amber-700',
  silver: 'text-slate-400',
  gold: 'text-yellow-500',
  platinum: 'text-violet-400',
};

const TIER_BG_MAP: Record<string, string> = {
  bronze: 'bg-amber-700/10',
  silver: 'bg-slate-400/10',
  gold: 'bg-yellow-500/10',
  platinum: 'bg-violet-400/10',
};

const ALL_FEATURES = [
  { key: 'settings', label: 'Customise Profile' },
  { key: 'riskreward', label: 'Profit & Risk Calculator' },
  { key: 'journal', label: 'Trade Journal (Basic)' },
  { key: 'position', label: 'Position Calculator' },
  { key: 'dashboard', label: 'Trading Dashboard' },
  { key: 'token-purchase', label: 'Crypto/Share Purchase Calc' },
  { key: 'budget-setup', label: 'Budget Setup' },
  { key: 'budget-budget', label: 'My Budget' },
  { key: 'budget-myaccounts', label: 'Budget Accounts' },
  { key: 'dca', label: 'DCA Calculator' },
  { key: 'myaccounts', label: 'My Accounts' },
  { key: 'capital', label: 'Capital Management' },
  { key: 'currency', label: 'Currency Converter' },
  { key: 'journal-tp', label: 'Journal Take Profit' },
  { key: 'budget-dashboard', label: 'Budget Dashboard' },
  { key: 'budget-subscriptions', label: 'Recurring Payments' },
  { key: 'journal-options', label: 'Options Trading' },
  { key: 'strategies', label: 'Create Strategies' },
  { key: 'staking', label: 'Staking Calculator' },
  { key: 'asset-value', label: 'Asset Value Calculator' },
  { key: 'goals', label: 'My Goals' },
  { key: 'firemeup', label: 'Fire Me Up Goals' },
  { key: 'healthgoals', label: 'Health Goals' },
  { key: 'budget-goals', label: 'Budget Goals' },
  { key: 'budget-debt', label: 'Debt Snowball' },
  { key: 'budget-addtx', label: 'Add Transactions' },
];

const TIER_ORDER_MAP: Record<string, number> = { free: 0, bronze: 1, silver: 2, gold: 3, platinum: 4 };

const hasAccess = (tier: string, featureKey: string): boolean => {
  const required = FEATURE_TIERS[featureKey] || 'free';
  return (TIER_ORDER_MAP[tier] ?? 0) >= (TIER_ORDER_MAP[required] ?? 0);
};

const SectionControlCard = ({ sectionDefaults, onUpdate }: SectionControlCardProps) => {
  const [local, setLocal] = useState<SectionDefaults>(sectionDefaults);
  const [saving, setSaving] = useState(false);
  const [showTierTable, setShowTierTable] = useState(true);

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

      {/* Tier Overview Table */}
      <div className="p-4 border-b border-border">
        <button
          onClick={() => setShowTierTable(!showTierTable)}
          className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 hover:text-foreground transition-colors flex items-center gap-1"
        >
          <Crown className="w-3.5 h-3.5" />
          Tier Overview & Pricing
          <span className="text-[10px] normal-case font-normal ml-1">({showTierTable ? 'hide' : 'show'})</span>
        </button>

        {showTierTable && (
          <>
            {/* Pricing cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              {TIERS.map((tier) => {
                const Icon = TIER_ICON_MAP[tier];
                const p = TIER_PRICING[tier];
                return (
                  <div key={tier} className={cn("rounded-lg border border-border p-3 text-center", TIER_BG_MAP[tier])}>
                    <Icon className={cn("w-5 h-5 mx-auto mb-1", TIER_COLOR_MAP[tier])} />
                    <p className={cn("text-sm font-bold", TIER_COLOR_MAP[tier])}>{TIER_LABELS[tier]}</p>
                    <p className="text-lg font-bold text-foreground mt-1">${p.monthly}<span className="text-[10px] text-muted-foreground">/mo</span></p>
                    <p className="text-[10px] text-muted-foreground">${p.quarterly}/3mo • ${p.yearly}/yr</p>
                    {tier === 'platinum' && (
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-profit/15 text-profit text-[9px] font-bold">
                        2 MONTHS FREE (yearly)
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Feature access matrix */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground">Feature</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground">Min Tier</th>
                    {TIERS.map((tier) => (
                      <th key={tier} className={cn("text-center py-2 px-2 font-bold", TIER_COLOR_MAP[tier])}>
                        {TIER_LABELS[tier]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ALL_FEATURES.map((feat) => {
                    const requiredTier = FEATURE_TIERS[feat.key] || 'free';
                    return (
                      <tr key={feat.key} className="border-b border-border/30 hover:bg-muted/20">
                        <td className="py-1.5 px-2 text-foreground">{feat.label}</td>
                        <td className="py-1.5 px-2">
                          <span className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-bold uppercase",
                            requiredTier === 'free' && "bg-profit/15 text-profit",
                            requiredTier === 'bronze' && "bg-amber-700/15 text-amber-700",
                            requiredTier === 'silver' && "bg-slate-400/15 text-slate-400",
                            requiredTier === 'gold' && "bg-yellow-500/15 text-yellow-500",
                            requiredTier === 'platinum' && "bg-violet-400/15 text-violet-400",
                          )}>
                            {TIER_LABELS[requiredTier as SubscriptionTier]}
                          </span>
                        </td>
                        {TIERS.map((tier) => (
                          <td key={tier} className="text-center py-1.5 px-2">
                            {hasAccess(tier, feat.key) ? (
                              <Check className="w-4 h-4 text-profit mx-auto" />
                            ) : (
                              <X className="w-4 h-4 text-muted-foreground/30 mx-auto" />
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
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
