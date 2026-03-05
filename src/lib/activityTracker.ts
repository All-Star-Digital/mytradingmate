import { supabase } from "@/integrations/supabase/client";

export type ActivityEventType =
  | "page_view"
  | "button_click"
  | "form_submit"
  | "section_open"
  | "feature_use"
  | "navigation";

// Debounce duplicate page_view events within 2s
let lastPageView = "";
let lastPageViewTime = 0;

/**
 * Track a user activity event. Fire-and-forget.
 */
export const trackActivity = (
  eventType: ActivityEventType,
  section: string,
  element: string = "",
  metadata: Record<string, unknown> = {}
) => {
  // Don't track if no user session
  const session = (window as any).__supabase_session_user_id;
  if (!session) return;

  // Debounce rapid duplicate page views
  if (eventType === "page_view") {
    const now = Date.now();
    if (section === lastPageView && now - lastPageViewTime < 2000) return;
    lastPageView = section;
    lastPageViewTime = now;
  }

  const payload = {
    user_id: session,
    event_type: eventType,
    section: section.substring(0, 100),
    element: element.substring(0, 200),
    page_url: (window.location.pathname + window.location.search).substring(0, 500),
    metadata,
  };

  supabase.from("user_activity_events" as any).insert(payload as any).then(() => {});
};

/**
 * Set the current user ID for tracking (call on auth state change)
 */
export const setTrackingUserId = (userId: string | null) => {
  (window as any).__supabase_session_user_id = userId;
};

/**
 * Track a section/tab change as a page_view event
 */
export const trackPageView = (section: string) => {
  trackActivity("page_view", section);
};

/**
 * Track a button click
 */
export const trackClick = (section: string, element: string) => {
  trackActivity("button_click", section, element);
};
