import { supabase } from "@/integrations/supabase/client";

/**
 * Syncs a funnel page to the static_pages table as a backup "original template" copy.
 * Uses upsert on slug prefixed with "funnel-" to avoid conflicts with real static pages.
 */
export const syncFunnelToStaticPage = async (funnelPage: {
  slug: string;
  title: string;
  template: string;
  page_content: any;
}) => {
  const backupSlug = `funnel-backup-${funnelPage.slug}`;
  const backupTitle = `[Funnel Backup] ${funnelPage.title}`;

  try {
    // Check if backup already exists
    const { data: existing } = await supabase
      .from("static_pages")
      .select("id")
      .eq("slug", backupSlug)
      .maybeSingle();

    const payload = {
      slug: backupSlug,
      title: backupTitle,
      description: `Auto-saved backup of funnel page "${funnelPage.title}" (template: ${funnelPage.template}). Original slug: /go/${funnelPage.slug}`,
      page_content: {
        ...funnelPage.page_content,
        _backup_meta: {
          original_slug: funnelPage.slug,
          original_template: funnelPage.template,
          backed_up_at: new Date().toISOString(),
        },
      },
      is_active: false, // Backups are not active pages
      locked: true, // Lock to prevent accidental edits
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      await supabase
        .from("static_pages")
        .update(payload as any)
        .eq("id", existing.id);
    } else {
      await supabase
        .from("static_pages")
        .insert(payload as any);
    }
  } catch (err) {
    console.error("Failed to sync funnel page backup:", err);
  }
};
