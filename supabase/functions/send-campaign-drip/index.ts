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
    if (!res.ok) console.error("Campaign email send failed:", await res.text());
    return res.ok;
  } catch (err) {
    console.error("Campaign email send error:", err);
    return false;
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

function renderEmailHtml(title: string, message: string): string {
  // Convert markdown bold to HTML AFTER escaping user content
  const safeMessage = escapeHtml(message);
  const htmlMessage = safeMessage
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br/>");
  const safeTitle = escapeHtml(title);
  return `
    <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
      <img src="https://mytradingmate.lovable.app/icon-192.png" width="48" height="48" alt="My Trading Mate" style="margin-bottom:20px;" />
      <h2 style="color:#1a1a1a;margin-bottom:16px;font-size:22px;">${safeTitle}</h2>
      <div style="color:#555;font-size:16px;line-height:1.7;">${htmlMessage}</div>
      <div style="margin-top:28px;">
        <a href="https://mytradingmate.com"
           style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
          Open My Trading Mate
        </a>
      </div>
      <p style="color:#888;font-size:13px;margin-top:28px;">— The My Trading Mate Team 👍</p>
    </div>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";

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

    // Parse body for immediate enrollment trigger
    let immediateUserId: string | null = null;
    let immediateCampaignId: string | null = null;
    try {
      const body = await req.json();
      immediateUserId = body?.immediate_user_id || null;
      immediateCampaignId = body?.campaign_id || null;
    } catch { /* no body */ }

    // Auth check - allow service role or cron secret only
    if (!isServiceRole && !isCronCall) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // --- Immediate mode: send Day 1 to a newly subscribed user ---
    if (immediateUserId && immediateCampaignId) {
      const { data: enrollment } = await supabase
        .from("campaign_enrollments")
        .select("*")
        .eq("user_id", immediateUserId)
        .eq("campaign_id", immediateCampaignId)
        .maybeSingle();

      if (!enrollment || enrollment.last_step_sent >= 1) {
        return new Response(
          JSON.stringify({ success: true, sent: 0, reason: "already_sent_or_not_found" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get campaign steps
      const { data: campaign } = await supabase
        .from("admin_campaigns")
        .select("steps, name")
        .eq("id", immediateCampaignId)
        .single();

      if (!campaign?.steps) {
        return new Response(
          JSON.stringify({ success: true, sent: 0, reason: "no_campaign_steps" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const steps = (campaign.steps as any[])
        .filter((s: any) => s.confirmed)
        .sort((a: any, b: any) => a.day_number - b.day_number);

      const firstStep = steps[0];
      if (!firstStep) {
        return new Response(
          JSON.stringify({ success: true, sent: 0, reason: "no_confirmed_steps" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get user info
      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, email_drip_campaign")
        .eq("user_id", immediateUserId)
        .single();

      if (profile?.email_drip_campaign === false) {
        return new Response(
          JSON.stringify({ success: true, sent: 0, reason: "user_opted_out" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const firstName = (profile?.display_name || "").split(" ")[0] || "there";
      const title = firstStep.title.replace(/\{\{first_name\}\}/gi, firstName);
      const message = firstStep.message.replace(/\{\{first_name\}\}/gi, firstName);

      // Send in-app notification
      await supabase.from("notifications").insert({
        user_id: immediateUserId,
        title,
        message,
      });

      // Get user email from auth
      const { data: { users } } = await supabase.auth.admin.listUsers();
      const userEmail = users?.find((u: any) => u.id === immediateUserId)?.email;

      let emailSent = false;
      if (userEmail) {
        const html = renderEmailHtml(title, message);
        emailSent = await sendEmail(supabaseUrl, serviceRoleKey, userEmail, title, html, "hello");
      }

      // Update enrollment
      const now = new Date().toISOString();
      await supabase
        .from("campaign_enrollments")
        .update({ last_step_sent: firstStep.day_number, last_email_sent_at: now })
        .eq("id", enrollment.id);

      // Log email
      if (emailSent && userEmail) {
        await supabase.from("email_send_logs").insert({
          recipient_email: userEmail,
          subject: title,
          sender_type: "hello",
          email_category: "campaign_drip",
          status: "sent",
          email_body: renderEmailHtml(title, message),
        } as any);
      }

      console.log(`Sent campaign day ${firstStep.day_number} to user ${immediateUserId} for campaign ${campaign.name}`);
      return new Response(
        JSON.stringify({ success: true, sent: 1, emailSent }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // --- Batch mode: process all active enrollments ---
    // Load send rules for cooldown
    const { data: sendRules } = await supabase
      .from("email_send_rules")
      .select("campaign_id, cooldown_hours");
    
    const defaultCooldown = 24;
    const cooldownMap: Record<string, number> = {};
    for (const rule of sendRules || []) {
      if (rule.campaign_id) cooldownMap[rule.campaign_id] = rule.cooldown_hours || defaultCooldown;
    }

    const now = new Date();

    // Get all active (non-completed) enrollments
    const { data: enrollments, error: enrollErr } = await supabase
      .from("campaign_enrollments")
      .select("*")
      .eq("completed", false);

    if (enrollErr) throw enrollErr;
    if (!enrollments || enrollments.length === 0) {
      return new Response(
        JSON.stringify({ success: true, sent: 0, reason: "no_active_enrollments" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all active drip campaigns
    const campaignIds = [...new Set(enrollments.map((e: any) => e.campaign_id))];
    const { data: campaigns } = await supabase
      .from("admin_campaigns")
      .select("id, steps, name")
      .in("id", campaignIds)
      .eq("is_active", true)
      .eq("flow_type", "drip");

    if (!campaigns || campaigns.length === 0) {
      return new Response(
        JSON.stringify({ success: true, sent: 0, reason: "no_active_campaigns" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const campaignMap: Record<string, any> = {};
    for (const c of campaigns) campaignMap[c.id] = c;

    // Get all user profiles for enrolled users
    const userIds = [...new Set(enrollments.map((e: any) => e.user_id))];
    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, display_name, email_drip_campaign")
      .in("user_id", userIds);

    const profileMap: Record<string, any> = {};
    for (const p of profiles || []) profileMap[p.user_id] = p;

    // Get emails from auth
    const { data: { users } } = await supabase.auth.admin.listUsers();
    const emailMap: Record<string, string> = {};
    for (const u of users || []) {
      if (u.email) emailMap[u.id] = u.email;
    }

    let sent = 0;
    let emailsSent = 0;

    for (const enrollment of enrollments) {
      const campaign = campaignMap[enrollment.campaign_id];
      if (!campaign) continue;

      const cooldownHours = cooldownMap[enrollment.campaign_id] || defaultCooldown;

      // Cooldown check
      if (enrollment.last_email_sent_at) {
        const lastSent = new Date(enrollment.last_email_sent_at);
        const hoursSince = (now.getTime() - lastSent.getTime()) / 3600000;
        if (hoursSince < cooldownHours) continue;
      }

      const steps = ((campaign.steps as any[]) || [])
        .filter((s: any) => s.confirmed)
        .sort((a: any, b: any) => a.day_number - b.day_number);

      // Find next step
      const nextStep = steps.find((s: any) => s.day_number > enrollment.last_step_sent);
      if (!nextStep) {
        // All steps sent — mark completed
        await supabase
          .from("campaign_enrollments")
          .update({ completed: true })
          .eq("id", enrollment.id);
        continue;
      }

      // Check if enough days have passed since enrollment
      const enrolledAt = new Date(enrollment.enrolled_at);
      const daysSinceEnrollment = Math.floor((now.getTime() - enrolledAt.getTime()) / 86400000) + 1;
      if (daysSinceEnrollment < nextStep.day_number) continue;

      const profile = profileMap[enrollment.user_id];
      if (profile?.email_drip_campaign === false) continue;

      const firstName = (profile?.display_name || "").split(" ")[0] || "there";
      const title = nextStep.title.replace(/\{\{first_name\}\}/gi, firstName);
      const message = nextStep.message.replace(/\{\{first_name\}\}/gi, firstName);

      // Send in-app notification
      await supabase.from("notifications").insert({
        user_id: enrollment.user_id,
        title,
        message,
      });

      // Send email
      const userEmail = emailMap[enrollment.user_id];
      let emailSent = false;
      if (userEmail) {
        const html = renderEmailHtml(title, message);
        emailSent = await sendEmail(supabaseUrl, serviceRoleKey, userEmail, title, html, "hello");

        if (emailSent) {
          await supabase.from("email_send_logs").insert({
            recipient_email: userEmail,
            subject: title,
            sender_type: "hello",
            email_category: "campaign_drip",
            status: "sent",
            email_body: html,
          } as any);
        }
      }

      // Update enrollment progress
      await supabase
        .from("campaign_enrollments")
        .update({
          last_step_sent: nextStep.day_number,
          last_email_sent_at: now.toISOString(),
        })
        .eq("id", enrollment.id);

      sent++;
      if (emailSent) emailsSent++;
      console.log(`Campaign "${campaign.name}": sent step ${nextStep.day_number} to user ${enrollment.user_id}`);
    }

    return new Response(
      JSON.stringify({ success: true, notificationsSent: sent, emailsSent }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const safeError = err instanceof Error ? err.message : "Unknown error";
    console.error("Campaign drip error:", safeError);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
