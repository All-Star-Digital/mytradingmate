import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Pushes new contact_admin_submissions (bugs, features, support, etc.)
 * to Kaleid CRM's sync-inbound endpoint.
 *
 * Body: { submission_id, type, subject, details, user_email, created_at }
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const KALEID_SYNC_URL = Deno.env.get("KALEID_SYNC_URL");
    const KALEID_SYNC_KEY = Deno.env.get("KALEID_SYNC_KEY");

    // Debug: log first 10 chars of each to diagnose swap
    console.log("KALEID_SYNC_URL starts with:", KALEID_SYNC_URL?.slice(0, 15));
    console.log("KALEID_SYNC_KEY starts with:", KALEID_SYNC_KEY?.slice(0, 15));

    if (!KALEID_SYNC_URL || !KALEID_SYNC_KEY) {
      console.error("KALEID_SYNC_URL or KALEID_SYNC_KEY not configured");
      return new Response(
        JSON.stringify({ error: "Sync not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Auth check — only authenticated users (or internal calls) can trigger sync
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claims, error: authError } = await supabase.auth.getClaims(token);
    if (authError || !claims?.claims) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { submission_id, type, subject, details, user_email, created_at } = body;

    if (!type || !subject) {
      return new Response(
        JSON.stringify({ error: "Missing type or subject" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Push to Kaleid CRM
    const payload = {
      source: "mytradingmate",
      submission_id: submission_id || crypto.randomUUID(),
      type,
      subject: String(subject).slice(0, 200),
      details: details || {},
      user_email: user_email || claims.claims.email || "",
      created_at: created_at || new Date().toISOString(),
    };

    const syncRes = await fetch(KALEID_SYNC_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Sync-Key": KALEID_SYNC_KEY,
      },
      body: JSON.stringify(payload),
    });

    if (!syncRes.ok) {
      const errText = await syncRes.text();
      console.error("Kaleid sync failed:", syncRes.status, errText);
      return new Response(
        JSON.stringify({ error: "Sync to Kaleid failed", status: syncRes.status }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const result = await syncRes.json().catch(() => ({}));

    return new Response(
      JSON.stringify({ success: true, kaleid: result }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("sync-to-kaleid error:", err.message);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
