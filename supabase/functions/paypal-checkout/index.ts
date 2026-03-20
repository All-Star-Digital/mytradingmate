import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const PAYPAL_CLIENT_ID = Deno.env.get("PAYPAL_CLIENT_ID")!;
const PAYPAL_SECRET_KEY = Deno.env.get("PAYPAL_SECRET_KEY")!;
const IS_PRODUCTION = Deno.env.get("PAYPAL_ENVIRONMENT") === "production";
const PAYPAL_BASE = IS_PRODUCTION
  ? "https://api-m.paypal.com"
  : "https://api-m.sandbox.paypal.com";

const TIER_PRICING: Record<string, Record<string, number>> = {
  bronze:   { monthly: 4.99, quarterly: 14.97, yearly: 59.88 },
  silver:   { monthly: 9.99, quarterly: 29.97, yearly: 119.88 },
  gold:     { monthly: 14.99, quarterly: 44.97, yearly: 179.88 },
  platinum: { monthly: 24.99, quarterly: 74.97, yearly: 299.88 },
};

const CYCLE_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  yearly: 365,
};

const BONUS_CYCLE_DAYS: Record<string, Record<string, number>> = {
  gold: { yearly: 395 },
  platinum: { yearly: 425 },
};

async function getAccessToken(): Promise<string> {
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${btoa(`${PAYPAL_CLIENT_ID}:${PAYPAL_SECRET_KEY}`)}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  const data = await res.json();
  if (!data.access_token) throw new Error("Failed to get PayPal access token");
  return data.access_token;
}

async function createOrder(accessToken: string, tier: string, billingCycle: string, amount: number) {
  const tierLabel = tier.charAt(0).toUpperCase() + tier.slice(1);
  const res = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          amount: {
            currency_code: "USD",
            value: amount.toFixed(2),
          },
          description: `MyTradingMate ${tierLabel} - ${billingCycle}`,
        },
      ],
    }),
  });
  return await res.json();
}

async function captureOrder(accessToken: string, orderId: string) {
  const res = await fetch(`${PAYPAL_BASE}/v2/checkout/orders/${orderId}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
  return await res.json();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.claims.sub as string;
    const body = await req.json();
    const { action, orderId, tier, billingCycle } = body;
    const accessToken = await getAccessToken();

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    if (action === "create") {
      if (!tier || !TIER_PRICING[tier]) {
        return new Response(JSON.stringify({ error: "Invalid tier" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const cycle = billingCycle || 'monthly';
      const amount = TIER_PRICING[tier][cycle];
      if (!amount) {
        return new Response(JSON.stringify({ error: "Invalid billing cycle" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const order = await createOrder(accessToken, tier, cycle, amount);
      if (!order.id) {
        return new Response(JSON.stringify({ error: "Failed to create PayPal order" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Store the order details server-side so capture can't be tampered with
      await adminClient.from("paypal_pending_orders").insert({
        paypal_order_id: order.id,
        user_id: userId,
        tier: tier,
        billing_cycle: cycle,
        amount: amount,
      });

      return new Response(JSON.stringify({ id: order.id }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "capture") {
      if (!orderId) {
        return new Response(JSON.stringify({ error: "Missing orderId" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Look up the original order from server-side records — never trust client values
      const { data: pendingOrder, error: lookupError } = await adminClient
        .from("paypal_pending_orders")
        .select("*")
        .eq("paypal_order_id", orderId)
        .eq("user_id", userId)
        .maybeSingle();

      if (lookupError || !pendingOrder) {
        return new Response(JSON.stringify({ error: "Order not found or unauthorized" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const capture = await captureOrder(accessToken, orderId);

      if (capture.status === "COMPLETED") {
        const validTier = pendingOrder.tier;
        const cycle = pendingOrder.billing_cycle;
        const cycleDays = BONUS_CYCLE_DAYS[validTier]?.[cycle] || CYCLE_DAYS[cycle] || 30;
        const now = new Date();
        const expiresAt = new Date(now.getTime() + cycleDays * 24 * 60 * 60 * 1000);

        await adminClient
          .from("profiles")
          .update({
            is_premium: true,
            subscription_tier: validTier,
            billing_cycle: cycle,
            subscription_started_at: now.toISOString(),
            subscription_expires_at: expiresAt.toISOString(),
          })
          .eq("user_id", userId);

        // Clean up the pending order
        await adminClient
          .from("paypal_pending_orders")
          .delete()
          .eq("paypal_order_id", orderId);

        // Enroll user in the tier-specific drip campaign
        const tierCampaignNames: Record<string, string> = {
          gold: "New Gold Subscribers",
          platinum: "New Platinum Subscribers",
        };
        const campaignName = tierCampaignNames[validTier];
        if (campaignName) {
          const { data: campaign } = await adminClient
            .from("admin_campaigns")
            .select("id")
            .eq("name", campaignName)
            .eq("is_active", true)
            .eq("flow_type", "drip")
            .maybeSingle();

          if (campaign) {
            // Upsert enrollment (in case of re-subscription)
            await adminClient
              .from("campaign_enrollments")
              .upsert(
                {
                  user_id: userId,
                  campaign_id: campaign.id,
                  enrolled_at: now.toISOString(),
                  last_step_sent: 0,
                  last_email_sent_at: null,
                  completed: false,
                },
                { onConflict: "user_id,campaign_id" }
              );

            // Trigger immediate Day 1 email
            const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
            const svcKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
            fetch(`${supabaseUrl}/functions/v1/send-campaign-drip`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${svcKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                immediate_user_id: userId,
                campaign_id: campaign.id,
              }),
            }).catch((err) => console.error("Campaign drip trigger error:", err));
          }
        }

        return new Response(
          JSON.stringify({ success: true, status: capture.status, tier: validTier }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({ success: false, status: capture.status, details: capture }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error('paypal-checkout error:', err);
    return new Response(JSON.stringify({ error: 'Payment processing error. Please try again.' }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
