import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Load drip messages from DB
    const { data: dripRows, error: dripErr } = await supabase
      .from("drip_messages")
      .select("day_number, title, message, is_active")
      .eq("is_active", true)
      .order("day_number", { ascending: true });

    if (dripErr) throw dripErr;

    const dripMessages: Record<number, { title: string; message: string }> = {};
    for (const row of dripRows || []) {
      dripMessages[row.day_number] = { title: row.title, message: row.message };
    }

    // Get all active trial signups
    const now = new Date();
    const { data: trials, error: trialErr } = await supabase
      .from("trial_signups")
      .select("id, user_id, full_name, trial_start, trial_end, last_drip_day")
      .lte("trial_start", now.toISOString())
      .gte("trial_end", new Date(now.getTime() - 86400000).toISOString());

    if (trialErr) throw trialErr;

    let sent = 0;
    const maxDay = Math.max(...Object.keys(dripMessages).map(Number), 0);

    for (const trial of trials || []) {
      const startDate = new Date(trial.trial_start);
      const daysSinceStart = Math.floor(
        (now.getTime() - startDate.getTime()) / 86400000
      );
      const currentDay = Math.min(Math.max(daysSinceStart + 1, 1), maxDay || 7);

      if (trial.last_drip_day >= currentDay) continue;

      const drip = dripMessages[currentDay];
      if (!drip) continue;

      // Extract first name from trial signup full_name
      const firstName = (trial.full_name || "").split(" ")[0] || "there";
      const personalizedTitle = drip.title.replace(/\{\{first_name\}\}/gi, firstName);
      const personalizedMessage = drip.message.replace(/\{\{first_name\}\}/gi, firstName);

      const { error: notifErr } = await supabase
        .from("notifications")
        .insert({
          user_id: trial.user_id,
          title: personalizedTitle,
          message: personalizedMessage,
        });

      if (notifErr) {
        console.error(`Failed to send drip day ${currentDay} to ${trial.user_id}:`, notifErr);
        continue;
      }

      await supabase
        .from("trial_signups")
        .update({ last_drip_day: currentDay })
        .eq("id", trial.id);

      sent++;
      console.log(`Sent day ${currentDay} drip to user ${trial.user_id}`);
    }

    return new Response(
      JSON.stringify({ success: true, notificationsSent: sent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Drip notification error:", err);
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
