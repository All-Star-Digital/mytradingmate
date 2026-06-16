// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function escapeHtml(s: string): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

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
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    
    if (token !== serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const now = new Date().toISOString();

    const { data: reminders, error } = await supabase
      .from("goal_reminders")
      .select("*")
      .eq("is_sent", false)
      .lte("remind_at", now);

    if (error) throw error;
    if (!reminders || reminders.length === 0) {
      return new Response(
        JSON.stringify({ message: "No due reminders", sent: 0 }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let sent = 0;
    let emailsSent = 0;

    for (const reminder of reminders) {
      const title = reminder.reminder_type === "daily" ? "⚡ Action Required" 
        : reminder.reminder_type === "weekly" ? "📋 Weekly Goal Reminder"
        : reminder.reminder_type === "daily_tomorrow" ? "🌅 Plan Tomorrow's Actions"
        : reminder.reminder_type === "monthly_14d" ? "📅 Monthly Goal Check-in"
        : reminder.reminder_type === "monthly_7d" ? "⚠️ Monthly Goal Expiring Soon"
        : "🎯 Goal Reminder";

      const { error: notifError } = await supabase
        .from("notifications")
        .insert({
          user_id: reminder.user_id,
          title,
          message: reminder.message,
        });

      if (notifError) {
        console.error("Failed to create notification:", notifError);
        continue;
      }

      // Send email (if user opted in)
      const { data: profile } = await supabase.from("profiles").select("email_reminders").eq("user_id", reminder.user_id).single();
      if (profile?.email_reminders !== false) {
        const { data: userData } = await supabase.auth.admin.getUserById(reminder.user_id);
        if (userData?.user?.email) {
          const safeMessage = escapeHtml(reminder.message);
          const html = `
            <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
              <h2 style="color:#1a1a1a;margin-bottom:16px;">${title}</h2>
              <p style="color:#555;font-size:16px;line-height:1.6;">${safeMessage}</p>
              <p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate</p>
            </div>`;
          await sendEmail(supabaseUrl, serviceRoleKey, userData.user.email, title, html, "alerts");
          emailsSent++;
        }
      }

      // Mark as sent
      await supabase
        .from("goal_reminders")
        .update({ is_sent: true })
        .eq("id", reminder.id);

      // If recurring, create next reminder
      if (reminder.is_recurring) {
        const intervalMs = reminder.recurrence_interval_hours
          ? reminder.recurrence_interval_hours * 60 * 60 * 1000
          : reminder.recurrence_interval_days
            ? reminder.recurrence_interval_days * 24 * 60 * 60 * 1000
            : null;

        if (intervalMs) {
          const nextRemindAt = new Date(
            new Date(reminder.remind_at).getTime() + intervalMs
          ).toISOString();

          await supabase
            .from("goal_reminders")
            .insert({
              user_id: reminder.user_id,
              reminder_type: reminder.reminder_type,
              remind_at: nextRemindAt,
              message: reminder.message,
              is_sent: false,
              is_recurring: true,
              recurrence_interval_days: reminder.recurrence_interval_days,
              recurrence_interval_hours: reminder.recurrence_interval_hours,
              source_id: reminder.source_id,
            });
        }
      }

      sent++;
    }

    return new Response(
      JSON.stringify({ success: true, sent, emailsSent }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const safeError = error instanceof Error ? error.message : 'Unknown error';
    console.error("Error in send-goal-reminders:", safeError);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
