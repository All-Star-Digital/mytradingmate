import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Lock, Unlock, Save, Shield, Zap, TrendingUp, Crown, Check, X, ChevronDown, ChevronUp, ArrowUp, ArrowDown, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  TIER_LABELS, TIER_PRICING, FEATURE_TIERS, ACCOUNT_LIMITS,
  type SubscriptionTier,
} from "@/lib/tierConfig";
import TierOverviewEditor from "./TierOverviewEditor";

interface SectionDefault {
  label: string;
  free: boolean;
}

type SectionDefaults = Record<string, SectionDefault>;

interface UserInfo {
  id: string;
  email: string;
  displayName: string;
  subscriptionTier: SubscriptionTier;
}

interface SectionControlCardProps {
  sectionDefaults: SectionDefaults;
  onUpdate: (defaults: SectionDefaults) => void;
  users?: UserInfo[];
  onSelectUser?: (userId: string) => void;
}

const SECTION_GROUPS = [
  { title: "Main Sections", keys: ["dashboard", "journal", "riskreward", "goals", "position"] },
  { title: "Account Management", keys: ["myaccounts", "capital", "dca", "strategies", "settings"] },
  { title: "Goals", keys: ["goals", "firemeup", "healthgoals"] },
  { title: "Budget", keys: ["budget-dashboard", "budget-setup", "budget-budget", "budget-subscriptions", "budget-calendar", "budget-goals", "budget-debt", "budget-addtx", "budget-myaccounts"] },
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
const ALL_TIERS: SubscriptionTier[] = ['free', 'bronze', 'silver', 'gold', 'platinum'];

const TIER_ICON_MAP: Record<string, typeof Shield> = {
  bronze: Shield, silver: Zap, gold: TrendingUp, platinum: Crown,
};

const TIER_COLOR_MAP: Record<string, string> = {
  free: 'text-muted-foreground',
  bronze: 'text-amber-700', silver: 'text-slate-400',
  gold: 'text-yellow-500', platinum: 'text-violet-400',
};

const TIER_BG_MAP: Record<string, string> = {
  free: 'bg-muted/50',
  bronze: 'bg-amber-700/10', silver: 'bg-slate-400/10',
  gold: 'bg-yellow-500/10', platinum: 'bg-violet-400/10',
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
  { key: 'budget-calendar', label: 'Budget Calendar' },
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

const SectionControlCard = ({ sectionDefaults, onUpdate, users = [], onSelectUser }: SectionControlCardProps) => {
  const [local, setLocal] = useState<SectionDefaults>(sectionDefaults);
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showTierTable, setShowTierTable] = useState(true);
  const [showUserCards, setShowUserCards] = useState(true);
  const [reorderMode, setReorderMode] = useState(false);
  const [sectionOrder, setSectionOrder] = useState(() => {
    const saved = localStorage.getItem('admin-section-order');
    if (saved) return JSON.parse(saved) as string[];
    return getAllUniqueKeys().flatMap(g => g.keys);
  });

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

  const moveSection = (key: string, direction: 'up' | 'down') => {
    setSectionOrder(prev => {
      const idx = prev.indexOf(key);
      if (idx === -1) return prev;
      const newOrder = [...prev];
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= newOrder.length) return prev;
      [newOrder[idx], newOrder[swapIdx]] = [newOrder[swapIdx], newOrder[idx]];
      localStorage.setItem('admin-section-order', JSON.stringify(newOrder));
      return newOrder;
    });
  };

  const groups = getAllUniqueKeys();

  // Build ordered flat list for reorder mode
  const allKeys = groups.flatMap(g => g.keys);
  const orderedKeys = reorderMode
    ? [...sectionOrder.filter(k => allKeys.includes(k)), ...allKeys.filter(k => !sectionOrder.includes(k))]
    : allKeys;

  // Group users by tier
  const usersByTier: Record<SubscriptionTier, UserInfo[]> = {
    free: [], bronze: [], silver: [], gold: [], platinum: [], no_charge: [],
  };
  users.forEach(u => {
    const t = u.subscriptionTier || 'free';
    if (usersByTier[t]) usersByTier[t].push(u);
  });

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* Header - always visible */}
      <div
        className="p-4 border-b border-border flex items-center justify-between cursor-pointer hover:bg-muted/20 transition-colors"
        onClick={() => setCollapsed(!collapsed)}
      >
        <div className="flex items-center gap-3">
          <ChevronDown className={cn("w-4 h-4 text-muted-foreground transition-transform", !collapsed && "rotate-180")} />
          <div>
            <h2 className="font-semibold text-foreground">Section Access Control</h2>
            <p className="text-xs text-muted-foreground">Toggle sections, view tier matrix, manage users by tier</p>
          </div>
        </div>
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-primary/10 text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* Tier Overview Table */}
          <div className="p-4 border-b border-border">
            <button
              onClick={() => setShowTierTable(!showTierTable)}
              className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 hover:text-foreground transition-colors flex items-center gap-1"
            >
              <Crown className="w-3.5 h-3.5" />
              Tier Overview & Pricing
              <ChevronDown className={cn("w-3 h-3 transition-transform ml-1", showTierTable && "rotate-180")} />
            </button>

            {showTierTable && (
              <>
                {/* Pricing cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                  {TIERS.map((tier) => {
                    const Icon = TIER_ICON_MAP[tier];
                    const p = TIER_PRICING[tier];
                    const limit = ACCOUNT_LIMITS[tier];
                    return (
                      <div key={tier} className={cn("rounded-lg border border-border p-3 text-center", TIER_BG_MAP[tier])}>
                        <Icon className={cn("w-5 h-5 mx-auto mb-1", TIER_COLOR_MAP[tier])} />
                        <p className={cn("text-sm font-bold", TIER_COLOR_MAP[tier])}>{TIER_LABELS[tier]}</p>
                        <p className="text-lg font-bold text-foreground mt-1">${p.monthly}<span className="text-[10px] text-muted-foreground">/mo</span></p>
                        <p className="text-[10px] text-muted-foreground">${p.quarterly}/3mo • ${p.yearly}/yr</p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Accounts: <span className="font-bold text-foreground">{limit === Infinity ? 'Unlimited' : limit}</span>
                        </p>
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

          {/* Users by Tier */}
          <div className="p-4 border-b border-border">
            <button
              onClick={() => setShowUserCards(!showUserCards)}
              className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-3 hover:text-foreground transition-colors flex items-center gap-1"
            >
              <Users className="w-3.5 h-3.5" />
              Users by Tier
              <ChevronDown className={cn("w-3 h-3 transition-transform ml-1", showUserCards && "rotate-180")} />
            </button>

            {showUserCards && (
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {ALL_TIERS.map((tier) => {
                  const tierUsers = usersByTier[tier];
                  const Icon = TIER_ICON_MAP[tier] || Users;
                  return (
                    <div key={tier} className={cn("rounded-lg border border-border p-3", TIER_BG_MAP[tier])}>
                      <div className="flex items-center gap-2 mb-2">
                        <Icon className={cn("w-4 h-4", TIER_COLOR_MAP[tier])} />
                        <span className={cn("text-xs font-bold uppercase", TIER_COLOR_MAP[tier])}>{TIER_LABELS[tier]}</span>
                        <span className="ml-auto text-xs font-bold text-foreground">{tierUsers.length}</span>
                      </div>
                      <div className="space-y-1 max-h-40 overflow-y-auto">
                        {tierUsers.length === 0 ? (
                          <p className="text-[10px] text-muted-foreground italic">No users</p>
                        ) : (
                          tierUsers.map((u) => (
                            <button
                              key={u.id}
                              onClick={() => onSelectUser?.(u.id)}
                              className="w-full text-left px-2 py-1 rounded-md text-[11px] hover:bg-accent/50 transition-colors truncate text-foreground"
                              title={u.email}
                            >
                              <span className="font-medium">{u.displayName || u.email.split('@')[0]}</span>
                              <span className="text-muted-foreground ml-1 text-[10px]">{u.email}</span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section toggles with reorder */}
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Section Toggles</h3>
              <div className="flex items-center gap-2">
                {reorderMode && (
                  <button
                    onClick={() => {
                      setSectionOrder(getAllUniqueKeys().flatMap(g => g.keys));
                      localStorage.removeItem('admin-section-order');
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Reset
                  </button>
                )}
                <button
                  onClick={() => setReorderMode(!reorderMode)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors",
                    reorderMode ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary hover:bg-primary/20"
                  )}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  {reorderMode ? "Done" : "Reorder"}
                </button>
              </div>
            </div>

            {reorderMode ? (
              <div className="space-y-1">
                {orderedKeys.map((key, idx) => {
                  const section = local[key];
                  if (!section) return null;
                  return (
                    <div key={key} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/30 border border-border/50">
                      <div className="flex flex-col gap-0.5">
                        <button
                          onClick={() => moveSection(key, 'up')}
                          disabled={idx === 0}
                          className="text-muted-foreground hover:text-foreground disabled:opacity-20"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => moveSection(key, 'down')}
                          disabled={idx === orderedKeys.length - 1}
                          className="text-muted-foreground hover:text-foreground disabled:opacity-20"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 flex-1">
                        {section.free ? (
                          <Unlock className="w-3.5 h-3.5 text-profit" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-destructive" />
                        )}
                        <span className="text-sm text-foreground">{section.label}</span>
                      </div>
                      <Switch checked={section.free} onCheckedChange={() => toggle(key)} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default SectionControlCard;
