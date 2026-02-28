import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";

/** @deprecated Use useSubscriptionTier directly for tier-aware checks */
export const usePremiumStatus = () => {
  const { tier, loading, isPremium } = useSubscriptionTier();
  return { isPremium, loading, tier };
};
