import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import type { SubscriptionTier } from "@/lib/tierConfig";

export const useSubscriptionTier = () => {
  const { user } = useAuth();
  const [tier, setTier] = useState<SubscriptionTier>('free');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setTier('free');
      setLoading(false);
      return;
    }

    const fetchTier = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("subscription_tier, is_premium")
        .eq("user_id", user.id)
        .maybeSingle();
      
      if (data) {
        // Use subscription_tier if set, fallback to is_premium for backward compat
        const t = (data as any).subscription_tier as SubscriptionTier | undefined;
        if (t && t !== 'free') {
          setTier(t);
        } else if (data.is_premium) {
          setTier('platinum');
        } else {
          setTier('free');
        }
      }
      setLoading(false);
    };

    fetchTier();
  }, [user]);

  return { tier, loading, isPremium: tier !== 'free' };
};
