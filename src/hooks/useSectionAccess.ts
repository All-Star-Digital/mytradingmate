import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePremiumStatus } from "@/hooks/usePremiumStatus";

export interface SectionDefault {
  label: string;
  free: boolean;
}

export type SectionDefaults = Record<string, SectionDefault>;

export const useSectionAccess = () => {
  const { isPremium, loading: premiumLoading } = usePremiumStatus();
  const [defaults, setDefaults] = useState<SectionDefaults>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "section_defaults")
        .maybeSingle();
      if (data?.value) {
        try {
          setDefaults(JSON.parse(data.value));
        } catch {}
      }
      setLoading(false);
    };
    fetch();
  }, []);

  const canAccess = (sectionKey: string): boolean => {
    if (isPremium) return true;
    const section = defaults[sectionKey];
    if (!section) return true; // unknown sections default to accessible
    return section.free;
  };

  return { canAccess, defaults, loading: loading || premiumLoading, isPremium };
};
