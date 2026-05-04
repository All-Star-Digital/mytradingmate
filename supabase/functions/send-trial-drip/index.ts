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

function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendDripToTrial(
  supabase: any,
  supabaseUrl: string,
  serviceRoleKey: string,
  trial: any,
  dayNumber: number,
  drip: { title: string; message: string }
) {
  const firstName = (trial.full_name || "").split(" ")[0] || "there";
  const personalizedTitle = drip.title.replace(/\{\{first_name\}\}/gi, firstName);
  const personalizedMessage = drip.message.replace(/\{\{first_name\}\}/gi, firstName);

  // Send in-app notification
  const { error: notifErr } = await supabase
    .from("notifications")
    .insert({
      user_id: trial.user_id,
      title: personalizedTitle,
      message: personalizedMessage,
    });

  if (notifErr) {
    console.error(`Failed to send drip day ${dayNumber} to ${trial.user_id}:`, notifErr);
    return false;
  }

  // Send email
  let emailSent = false;
  const recipientEmail = trial.email;
  if (recipientEmail && trial.user_id) {
    const { data: profile } = await supabase.from("profiles").select("email_drip_campaign").eq("user_id", trial.user_id).single();
    if (profile?.email_drip_campaign !== false) {
      const safeTitle = escapeHtml(personalizedTitle);
      const safeMessage = escapeHtml(personalizedMessage);
      const html = `
        <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
          <h2 style="color:#1a1a1a;margin-bottom:16px;">${safeTitle}</h2>
          <p style="color:#555;font-size:16px;line-height:1.6;">${safeMessage}</p>
          <div style="margin-top:24px;">
            <a href="https://mytradingmate.com" 
               style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
              Open My Trading Mate
            </a>
          </div>
          <p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate</p>
        </div>`;
      await sendEmail(supabaseUrl, serviceRoleKey, recipientEmail, personalizedTitle, html, "hello");
      emailSent = true;
    }
  }

  // Update last_drip_day
  await supabase
    .from("trial_signups")
    .update({ last_drip_day: dayNumber })
    .eq("id", trial.id);

  console.log(`Sent day ${dayNumber} drip to user ${trial.user_id}`);
  return emailSent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";

    // Authenticate: allow service role, cron secret, or admin users
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "") || "";
    const isServiceRole = token === serviceRoleKey;

    // Check for cron secret (stored in app_settings, NOT the public anon key)
    let isCronCall = false;
    if (!isServiceRole && token && token !== anonKey) {
      const cronClient = createClient(supabaseUrl, serviceRoleKey);
      const { data: cronSetting } = await cronClient.from("app_settings").select("value").eq("key", "cron_secret").single();
      isCronCall = !!(cronSetting && cronSetting.value === token);
    }

    let isAdmin = false;
    let callerUserId: string | null = null;
    if (!isServiceRole && !isCronCall && token) {
      const userClient = createClient(supabaseUrl, anonKey || serviceRoleKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: { user } } = await userClient.auth.getUser(token);
      if (user) {
        callerUserId = user.id;
        const adminClient = createClient(supabaseUrl, serviceRoleKey);
        const { data: roles } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "admin");
        isAdmin = !!(roles && roles.length > 0);
      }
    }

    // Parse body for immediate_user_id (sent right after signup)
    let immediateUserId: string | null = null;
    try {
      const body = await req.json();
      immediateUserId = body?.immediate_user_id || null;
    } catch { /* no body */ }

    // For immediate drip on signup, allow the calling user to trigger their own Day 1
    const isSelfTrigger = immediateUserId && callerUserId && immediateUserId === callerUserId;

    // Batch mode requires service role, cron secret, or admin authentication
    if (!isServiceRole && !isCronCall && !isAdmin && !isSelfTrigger) {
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

    const maxDay = Math.max(...Object.keys(dripMessages).map(Number), 0);

    // --- Immediate mode: send Day 1 to a specific newly signed-up user ---
    if (immediateUserId) {
      const { data: trial } = await supabase
        .from("trial_signups")
        .select("id, user_id, full_name, email, trial_start, trial_end, last_drip_day")
        .eq("user_id", immediateUserId)
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (!trial || trial.last_drip_day >= 1) {
        return new Response(
          JSON.stringify({ success: true, notificationsSent: 0, emailsSent: 0, reason: "already_sent_or_not_found" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const drip = dripMessages[1];
      if (!drip) {
        return new Response(
          JSON.stringify({ success: true, notificationsSent: 0, emailsSent: 0, reason: "no_day1_drip" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const emailSent = await sendDripToTrial(supabase, supabaseUrl, serviceRoleKey, trial, 1, drip);
      return new Response(
        JSON.stringify({ success: true, notificationsSent: 1, emailsSent: emailSent ? 1 : 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // --- Batch mode: process all active trials, catching up any missed days ---
    // Load email send rules for cooldown enforcement
    const { data: sendRules } = await supabase
      .from("email_send_rules")
      .select("campaign_id, send_time, cooldown_hours, timezone_mode, fixed_timezone");
    
    // Use the first rule found as the global drip rule (campaign_id-based lookup can be expanded later)
    const dripRule = sendRules?.[0] || null;
    const cooldownHours = dripRule?.cooldown_hours || 24;

    const now = new Date();
    const { data: trials, error: trialErr } = await supabase
      .from("trial_signups")
      .select("id, user_id, full_name, email, trial_start, trial_end, last_drip_day, last_email_sent_at")
      .lte("trial_start", now.toISOString())
      .gte("trial_end", new Date(now.getTime() - 86400000).toISOString());

    if (trialErr) throw trialErr;

    let sent = 0;
    let emailsSent = 0;
    let skippedCooldown = 0;

    for (const trial of trials || []) {
      // Cooldown check: skip if last email was sent within cooldown window
      if (trial.last_email_sent_at) {
        const lastSent = new Date(trial.last_email_sent_at);
        const hoursSinceLast = (now.getTime() - lastSent.getTime()) / 3600000;
        if (hoursSinceLast < cooldownHours) {
          skippedCooldown++;
          continue;
        }
      }

      const startDate = new Date(trial.trial_start);
      const daysSinceStart = Math.floor(
        (now.getTime() - startDate.getTime()) / 86400000
      );
      const currentDay = Math.min(Math.max(daysSinceStart + 1, 1), maxDay || 7);

      // Send the NEXT missed day only (one per cooldown window)
      const nextDay = (trial.last_drip_day || 0) + 1;
      if (nextDay <= currentDay) {
        const drip = dripMessages[nextDay];
        if (!drip) continue;

        const emailSent = await sendDripToTrial(supabase, supabaseUrl, serviceRoleKey, trial, nextDay, drip);
        sent++;
        if (emailSent) {
          emailsSent++;
          // Update last_email_sent_at for cooldown tracking
          await supabase
            .from("trial_signups")
            .update({ last_email_sent_at: now.toISOString() })
            .eq("id", trial.id);
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, notificationsSent: sent, emailsSent, skippedCooldown }),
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
