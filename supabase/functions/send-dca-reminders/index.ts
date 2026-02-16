// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildPushPayload } from "npm:@block65/webcrypto-web-push@1.0.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate the caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use service role for DB operations
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Get VAPID public key from app_settings
    const { data: vapidPublicRow } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "vapid_public_key")
      .single();

    // Get VAPID private key from environment secret (preferred) or fallback to app_settings
    let vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
    if (!vapidPrivateKey) {
      const { data: vapidPrivateRow } = await supabase
        .from("app_settings")
        .select("value")
        .eq("key", "vapid_private_key")
        .single();
      vapidPrivateKey = vapidPrivateRow?.value || null;
    }

    if (!vapidPublicRow || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({ error: "VAPID keys not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const vapid = {
      subject: "mailto:noreply@trademate.app",
      publicKey: vapidPublicRow.value,
      privateKey: vapidPrivateKey,
    };

    // Get all DCA settings where alerts are configured
    const { data: dcaSettings, error: dcaError } = await supabase
      .from("dca_settings")
      .select("*")
      .eq("is_locked", true);

    if (dcaError) {
      throw new Error(`Failed to fetch DCA settings: ${dcaError.message}`);
    }

    if (!dcaSettings || dcaSettings.length === 0) {
      return new Response(
        JSON.stringify({ message: "No active DCA settings found" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let notificationsSent = 0;

    for (const setting of dcaSettings) {
      const startDate = new Date(setting.start_date);
      startDate.setHours(0, 0, 0, 0);

      const nextDate = getNextContributionDate(startDate, setting.frequency, today);
      if (!nextDate) continue;

      const daysUntil = Math.ceil(
        (nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );

      let shouldNotify = false;
      let notificationTitle = "";
      let notificationBody = "";

      if (setting.alert_days_before > 0 && daysUntil === setting.alert_days_before) {
        shouldNotify = true;
        notificationTitle = "DCA Reminder";
        notificationBody = `Your $${setting.contribution_amount} ${setting.frequency} contribution is due in ${daysUntil} day${daysUntil > 1 ? "s" : ""}`;
      }

      if (setting.alert_on_day && daysUntil === 0) {
        shouldNotify = true;
        notificationTitle = "DCA Contribution Due Today";
        notificationBody = `Time to make your $${setting.contribution_amount} ${setting.frequency} contribution!`;
      }

      if (!shouldNotify) continue;

      const { data: subscriptions } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", setting.user_id);

      if (!subscriptions || subscriptions.length === 0) continue;

      for (const sub of subscriptions) {
        try {
          const pushSubscription = {
            endpoint: sub.endpoint,
            expirationTime: null,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          };

          const message = {
            data: JSON.stringify({
              title: notificationTitle,
              body: notificationBody,
              icon: "/favicon.ico",
            }),
            options: { ttl: 86400 },
          };

          const payload = await buildPushPayload(message, pushSubscription, vapid);
          const pushRes = await fetch(sub.endpoint, payload);

          if (pushRes.status === 410 || pushRes.status === 404) {
            await supabase
              .from("push_subscriptions")
              .delete()
              .eq("id", sub.id);
          } else if (pushRes.ok) {
            notificationsSent++;
          }
        } catch (err) {
          console.error(`Failed to send push to ${sub.endpoint}:`, err);
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, notificationsSent }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in send-dca-reminders:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function getNextContributionDate(
  startDate: Date,
  frequency: string,
  today: Date
): Date | null {
  if (startDate > today) return startDate;

  const msPerDay = 1000 * 60 * 60 * 24;
  let intervalDays: number;

  switch (frequency) {
    case "weekly":
      intervalDays = 7;
      break;
    case "biweekly":
      intervalDays = 14;
      break;
    case "monthly": {
      const d = new Date(startDate);
      while (d < today) {
        d.setMonth(d.getMonth() + 1);
      }
      return d;
    }
    default:
      return null;
  }

  const daysSinceStart = Math.floor(
    (today.getTime() - startDate.getTime()) / msPerDay
  );
  const periodsElapsed = Math.ceil(daysSinceStart / intervalDays);
  const nextDate = new Date(
    startDate.getTime() + periodsElapsed * intervalDays * msPerDay
  );
  return nextDate;
}
