import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

interface PageContent {
  hero_badge?: string;
  hero_headline?: string;
  hero_headline_highlight?: string;
  hero_subtitle?: string;
  primary_cta_text?: string;
  primary_cta_link?: string;
  secondary_cta_text?: string;
  secondary_cta_link?: string;
  features_title?: string;
  features_title_highlight?: string;
  features_subtitle?: string;
  show_trial_form?: boolean;
  show_trial_banner?: boolean;
  show_pricing?: boolean;
  show_contact_form?: boolean;
  bottom_cta_title?: string;
  bottom_cta_subtitle?: string;
  bottom_cta_button?: string;
  bottom_cta_link?: string;
  contact_email?: string;
  social_proof_text?: string;
  social_proof_author?: string;
  [key: string]: any;
}

export const usePageContent = (slug: string, defaults: PageContent): PageContent => {
  const [content, setContent] = useState<PageContent>(defaults);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("static_pages")
        .select("page_content")
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle();
      if (data?.page_content) {
        setContent(prev => ({ ...prev, ...(data.page_content as Record<string, any>) }));
      }
    };
    fetch();
  }, [slug]);

  return content;
};
