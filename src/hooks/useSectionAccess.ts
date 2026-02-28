import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { canAccessFeature, getFeatureTier, TIER_LABELS, type SubscriptionTier } from "@/lib/tierConfig";

export const useSectionAccess = () => {
  const { tier, loading, isPremium } = useSubscriptionTier();

  const canAccess = (sectionKey: string): boolean => {
    return canAccessFeature(tier, sectionKey);
  };

  /** Returns the minimum tier label needed for a locked feature */
  const requiredTierLabel = (sectionKey: string): string => {
    const required = getFeatureTier(sectionKey);
    return TIER_LABELS[required];
  };

  return { canAccess, requiredTierLabel, tier, loading, isPremium };
};
