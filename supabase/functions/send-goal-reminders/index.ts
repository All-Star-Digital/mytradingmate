// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "") || "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    if (token !== serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Forbidden" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      serviceRoleKey
    );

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

    for (const reminder of reminders) {
      const { error: notifError } = await supabase
        .from("notifications")
        .insert({
          user_id: reminder.user_id,
          title: reminder.reminder_type === "daily" ? "⚡ Action Required" 
            : reminder.reminder_type === "weekly" ? "📋 Weekly Goal Reminder"
            : reminder.reminder_type === "daily_tomorrow" ? "🌅 Plan Tomorrow's Actions"
            : reminder.reminder_type === "monthly_14d" ? "📅 Monthly Goal Check-in"
            : reminder.reminder_type === "monthly_7d" ? "⚠️ Monthly Goal Expiring Soon"
            : "🎯 Goal Reminder",
          message: reminder.message,
        });

      if (notifError) {
        console.error("Failed to create notification:", notifError);
        continue;
      }

      // Mark current reminder as sent
      await supabase
        .from("goal_reminders")
        .update({ is_sent: true })
        .eq("id", reminder.id);

      // If recurring, create next reminder using hours or days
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
      JSON.stringify({ success: true, sent }),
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
