import { useState } from "react";
import { Check, X, Crown, Shield, Zap, TrendingUp, Pencil, Save, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TIER_LABELS, TIER_PRICING, FEATURE_TIERS, ACCOUNT_LIMITS,
  type SubscriptionTier, type PaidTier,
} from "@/lib/tierConfig";
import { toast } from "sonner";

const TIERS: PaidTier[] = ['bronze', 'silver', 'gold', 'platinum'];
const ALL_TIERS_FOR_ASSIGN: SubscriptionTier[] = ['free', 'bronze', 'silver', 'gold', 'platinum'];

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

const TIER_ORDER_MAP: Record<string, number> = { free: 0, bronze: 1, silver: 2, gold: 3, platinum: 4 };

const hasAccess = (tier: string, featureKey: string, featureTiers: Record<string, SubscriptionTier>): boolean => {
  const required = featureTiers[featureKey] || 'free';
  return (TIER_ORDER_MAP[tier] ?? 0) >= (TIER_ORDER_MAP[required] ?? 0);
};

export const ALL_FEATURES = [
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

interface TierOverviewEditorProps {
  isEditing: boolean;
  onToggleEdit: () => void;
}

const TierOverviewEditor = ({ isEditing, onToggleEdit }: TierOverviewEditorProps) => {
  const [editPricing, setEditPricing] = useState<Record<PaidTier, { monthly: string; quarterly: string; yearly: string }>>(() => {
    const p: any = {};
    TIERS.forEach(t => {
      p[t] = {
        monthly: TIER_PRICING[t].monthly.toString(),
        quarterly: TIER_PRICING[t].quarterly.toString(),
        yearly: TIER_PRICING[t].yearly.toString(),
      };
    });
    return p;
  });

  const [editLimits, setEditLimits] = useState<Record<PaidTier, string>>(() => {
    const l: any = {};
    TIERS.forEach(t => { l[t] = ACCOUNT_LIMITS[t] === Infinity ? '∞' : ACCOUNT_LIMITS[t].toString(); });
    return l;
  });

  const [editFeatureTiers, setEditFeatureTiers] = useState<Record<string, SubscriptionTier>>(() => ({ ...FEATURE_TIERS }));

  const handleSaveAll = () => {
    // In a real app this would persist to DB. For now just toast success.
    toast.success("Tier configuration saved (local session only)");
    onToggleEdit();
  };

  const handleReset = () => {
    const p: any = {};
    TIERS.forEach(t => {
      p[t] = {
        monthly: TIER_PRICING[t].monthly.toString(),
        quarterly: TIER_PRICING[t].quarterly.toString(),
        yearly: TIER_PRICING[t].yearly.toString(),
      };
    });
    setEditPricing(p);
    const l: any = {};
    TIERS.forEach(t => { l[t] = ACCOUNT_LIMITS[t] === Infinity ? '∞' : ACCOUNT_LIMITS[t].toString(); });
    setEditLimits(l);
    setEditFeatureTiers({ ...FEATURE_TIERS });
    toast.info("Reset to defaults");
  };

  return (
    <>
      {/* Action bar */}
      <div className="flex items-center gap-2 mb-4">
        {isEditing ? (
          <>
            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground border border-border transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
            <button
              onClick={handleSaveAll}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <Save className="w-3.5 h-3.5" /> Save Changes
            </button>
          </>
        ) : (
          <button
            onClick={onToggleEdit}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit Tiers
          </button>
        )}
      </div>

      {/* Pricing cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {TIERS.map((tier) => {
          const Icon = TIER_ICON_MAP[tier];
          const limit = editLimits[tier];
          return (
            <div key={tier} className={cn("rounded-lg border border-border p-3 text-center", TIER_BG_MAP[tier])}>
              <Icon className={cn("w-5 h-5 mx-auto mb-1", TIER_COLOR_MAP[tier])} />
              <p className={cn("text-sm font-bold", TIER_COLOR_MAP[tier])}>{TIER_LABELS[tier]}</p>

              {isEditing ? (
                <div className="mt-2 space-y-1">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground w-8">/ mo</span>
                    <Input
                      value={editPricing[tier].monthly}
                      onChange={(e) => setEditPricing(prev => ({ ...prev, [tier]: { ...prev[tier], monthly: e.target.value } }))}
                      className="h-7 text-xs text-center"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground w-8">/ 3mo</span>
                    <Input
                      value={editPricing[tier].quarterly}
                      onChange={(e) => setEditPricing(prev => ({ ...prev, [tier]: { ...prev[tier], quarterly: e.target.value } }))}
                      className="h-7 text-xs text-center"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground w-8">/ yr</span>
                    <Input
                      value={editPricing[tier].yearly}
                      onChange={(e) => setEditPricing(prev => ({ ...prev, [tier]: { ...prev[tier], yearly: e.target.value } }))}
                      className="h-7 text-xs text-center"
                    />
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[10px] text-muted-foreground w-8">Accts</span>
                    <Input
                      value={limit}
                      onChange={(e) => setEditLimits(prev => ({ ...prev, [tier]: e.target.value }))}
                      className="h-7 text-xs text-center"
                    />
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-lg font-bold text-foreground mt-1">
                    ${editPricing[tier].monthly}<span className="text-[10px] text-muted-foreground">/mo</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    ${editPricing[tier].quarterly}/3mo • ${editPricing[tier].yearly}/yr
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Accounts: <span className="font-bold text-foreground">{limit === '∞' ? 'Unlimited' : limit}</span>
                  </p>
                  {tier === 'gold' && (
                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-yellow-500/15 text-yellow-600 text-[9px] font-bold">
                      1 MONTH FREE (yearly)
                    </span>
                  )}
                  {tier === 'platinum' && (
                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-profit/15 text-profit text-[9px] font-bold">
                      2 MONTHS FREE (yearly)
                    </span>
                  )}
                </>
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
              const requiredTier = editFeatureTiers[feat.key] || 'free';
              return (
                <tr key={feat.key} className="border-b border-border/30 hover:bg-muted/20">
                  <td className="py-1.5 px-2 text-foreground">{feat.label}</td>
                  <td className="py-1.5 px-2">
                    {isEditing ? (
                      <Select
                        value={requiredTier}
                        onValueChange={(val) => setEditFeatureTiers(prev => ({ ...prev, [feat.key]: val as SubscriptionTier }))}
                      >
                        <SelectTrigger className="h-7 w-24 text-[10px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ALL_TIERS_FOR_ASSIGN.map(t => (
                            <SelectItem key={t} value={t} className="text-xs">{TIER_LABELS[t]}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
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
                    )}
                  </td>
                  {TIERS.map((tier) => (
                    <td key={tier} className="text-center py-1.5 px-2">
                      {hasAccess(tier, feat.key, editFeatureTiers) ? (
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
  );
};

export default TierOverviewEditor;
