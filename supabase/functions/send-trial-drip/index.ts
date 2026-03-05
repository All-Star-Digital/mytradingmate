import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function sendEmail(supabaseUrl: string, serviceRoleKey: string, to: string, subject: string, html: string, senderType: string) {
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/send-resend-email`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ to, subject, html, sender_type: senderType }),
    });
    if (!res.ok) console.error("Email send failed:", await res.text());
  } catch (err) {
    console.error("Email send error:", err);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Authenticate: allow service role OR admin users
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "") || "";
    const isServiceRole = token === serviceRoleKey;

    let isAdmin = false;
    if (!isServiceRole && token) {
      // Check if the caller is an admin user
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY") || serviceRoleKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: { user } } = await userClient.auth.getUser(token);
      if (user) {
        const adminClient = createClient(supabaseUrl, serviceRoleKey);
        const { data: roles } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "admin");
        isAdmin = !!(roles && roles.length > 0);
      }
    }

    if (!isServiceRole && !isAdmin) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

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
      .select("id, user_id, full_name, email, trial_start, trial_end, last_drip_day")
      .lte("trial_start", now.toISOString())
      .gte("trial_end", new Date(now.getTime() - 86400000).toISOString());

    if (trialErr) throw trialErr;

    let sent = 0;
    let emailsSent = 0;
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

      // Send email (if user opted in)
      const recipientEmail = trial.email;
      if (recipientEmail && trial.user_id) {
        const { data: profile } = await supabase.from("profiles").select("email_drip_campaign").eq("user_id", trial.user_id).single();
        if (profile?.email_drip_campaign !== false) {
          const html = `
            <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
              <h2 style="color:#1a1a1a;margin-bottom:16px;">${personalizedTitle}</h2>
              <p style="color:#555;font-size:16px;line-height:1.6;">${personalizedMessage}</p>
              <div style="margin-top:24px;">
                <a href="https://mytradingmate.lovable.app" 
                   style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
                  Open My Trading Mate
                </a>
              </div>
              <p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate</p>
            </div>`;
          await sendEmail(supabaseUrl, serviceRoleKey, recipientEmail, personalizedTitle, html, "hello");
          emailsSent++;
        }
      }

      await supabase
        .from("trial_signups")
        .update({ last_drip_day: currentDay })
        .eq("id", trial.id);

      sent++;
      console.log(`Sent day ${currentDay} drip to user ${trial.user_id}`);
    }

    return new Response(
      JSON.stringify({ success: true, notificationsSent: sent, emailsSent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const safeError = err instanceof Error ? err.message : 'Unknown error';
    console.error("Drip notification error:", safeError);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
