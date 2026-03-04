import { supabase } from "@/integrations/supabase/client";

// Persistent visitor ID (survives sessions)
const getVisitorId = (): string => {
  let id = localStorage.getItem("mtm_visitor_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("mtm_visitor_id", id);
  }
  return id;
};

// Session ID (per browser session)
const getSessionId = (): string => {
  let id = sessionStorage.getItem("mtm_session_id");
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem("mtm_session_id", id);
  }
  return id;
};

// Parse UTM params from URL
const getUtmParams = () => {
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get("utm_source") || "",
    utm_medium: params.get("utm_medium") || "",
    utm_campaign: params.get("utm_campaign") || "",
    utm_content: params.get("utm_content") || "",
    utm_term: params.get("utm_term") || "",
  };
};

// Persist UTM params so they survive navigation
const persistUtm = () => {
  const utm = getUtmParams();
  if (utm.utm_source) sessionStorage.setItem("mtm_utm", JSON.stringify(utm));
};

const getPersistedUtm = () => {
  const fresh = getUtmParams();
  if (fresh.utm_source) return fresh;
  try {
    const stored = sessionStorage.getItem("mtm_utm");
    return stored ? JSON.parse(stored) : fresh;
  } catch {
    return fresh;
  }
};

export type FunnelEventType =
  | "page_view"
  | "hero_cta_click"
  | "pricing_view"
  | "feature_expand"
  | "trial_form_open"
  | "trial_form_start"
  | "trial_signup_complete"
  | "newsletter_signup"
  | "login_after_trial"
  | "subscription_started"
  | "trial_expired_no_sub";

/**
 * Track a funnel event. Fire-and-forget — never blocks UI.
 */
export const trackFunnelEvent = (
  eventType: FunnelEventType,
  metadata: Record<string, unknown> = {}
) => {
  const utm = getPersistedUtm();
  const payload = {
    event_type: eventType,
    session_id: getSessionId(),
    visitor_id: getVisitorId(),
    referrer: document.referrer || "",
    page_url: window.location.pathname + window.location.search,
    ...utm,
    metadata,
  };

  // Fire and forget
  supabase.from("funnel_events" as any).insert(payload as any).then(() => {});
};

/**
 * Call once on sales page mount to persist UTM & track page view
 */
export const initFunnelTracking = () => {
  persistUtm();
  trackFunnelEvent("page_view");
};
