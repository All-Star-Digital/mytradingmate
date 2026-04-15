import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-sync-key",
};

/**
 * Receives status callbacks from Kaleid CRM when alerts are actioned.
 * Updates the corresponding contact_admin_submission status.
 *
 * Auth: X-Sync-Key header must match KALEID_SYNC_KEY secret.
 *
 * Body: { submission_id, status, notes?, actioned_by?, actioned_at? }
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const KALEID_SYNC_KEY = Deno.env.get("KALEID_SYNC_KEY");
    if (!KALEID_SYNC_KEY) {
      console.error("KALEID_SYNC_KEY not configured");
      return new Response(
        JSON.stringify({ error: "Sync not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate shared secret
    const incomingKey = req.headers.get("X-Sync-Key");
    if (!incomingKey || incomingKey !== KALEID_SYNC_KEY) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { submission_id, status, notes, actioned_by, actioned_at } = body;

    if (!submission_id || !status) {
      return new Response(
        JSON.stringify({ error: "Missing submission_id or status" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate status value
    const allowedStatuses = ["pending", "in_progress", "resolved", "closed", "escalated"];
    const safeStatus = String(status).toLowerCase().slice(0, 30);
    if (!allowedStatuses.includes(safeStatus)) {
      return new Response(
        JSON.stringify({ error: `Invalid status. Allowed: ${allowedStatuses.join(", ")}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use service role to update submission status
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Update the contact_admin_submissions table
    const updatePayload: Record<string, any> = {
      status: safeStatus,
      updated_at: new Date().toISOString(),
    };

    if (notes) {
      updatePayload.admin_notes = String(notes).slice(0, 2000);
    }
    if (actioned_by) {
      updatePayload.actioned_by = String(actioned_by).slice(0, 200);
    }
    if (actioned_at) {
      updatePayload.actioned_at = actioned_at;
    }

    const { error: updateError } = await supabase
      .from("contact_admin_submissions")
      .update(updatePayload)
      .eq("id", submission_id);

    if (updateError) {
      console.error("Failed to update submission:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update submission", detail: updateError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Submission ${submission_id} updated to ${safeStatus} by Kaleid CRM`);

    return new Response(
      JSON.stringify({ success: true, submission_id, status: safeStatus }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("sync-from-kaleid error:", err.message);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
