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

    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const todayStr = today.toISOString().split("T")[0];
    const weekAgoStr = sevenDaysAgo.toISOString().split("T")[0];

    const { data: recentCompletions } = await supabase
      .from("goal_completion_history")
      .select("user_id, goal_id, completed_date, period_type, area_id")
      .gte("completed_date", weekAgoStr)
      .lte("completed_date", todayStr);

    if (!recentCompletions || recentCompletions.length === 0) {
      return new Response(JSON.stringify({ message: "No completions this week" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userCompletions: Record<string, any[]> = {};
    for (const c of recentCompletions) {
      if (!userCompletions[c.user_id]) userCompletions[c.user_id] = [];
      userCompletions[c.user_id].push(c);
    }

    let notificationsCreated = 0;
    let emailsSent = 0;

    for (const [userId, completions] of Object.entries(userCompletions)) {
      const uniqueGoals = new Set(completions.map(c => c.goal_id)).size;
      const uniqueDays = new Set(completions.map(c => c.completed_date)).size;
      const totalCompletions = completions.length;

      const periodCounts: Record<string, number> = {};
      for (const c of completions) {
        periodCounts[c.period_type] = (periodCounts[c.period_type] || 0) + 1;
      }

      const parts: string[] = [];
      if (periodCounts.daily) parts.push(`${periodCounts.daily} daily`);
      if (periodCounts.weekly) parts.push(`${periodCounts.weekly} weekly`);
      if (periodCounts.monthly) parts.push(`${periodCounts.monthly} monthly`);
      if (periodCounts.quarterly) parts.push(`${periodCounts.quarterly} quarterly`);
      if (periodCounts.yearly) parts.push(`${periodCounts.yearly} yearly`);

      const dates = [...new Set(completions.map(c => c.completed_date))].sort().reverse();
      let bestStreak = 0;
      let currentStreak = 1;
      for (let i = 1; i < dates.length; i++) {
        const d1 = new Date(dates[i - 1]);
        const d2 = new Date(dates[i]);
        const diff = (d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24);
        if (diff === 1) {
          currentStreak++;
        } else {
          bestStreak = Math.max(bestStreak, currentStreak);
          currentStreak = 1;
        }
      }
      bestStreak = Math.max(bestStreak, currentStreak);

      const message = `📊 This week: ${totalCompletions} goal completions across ${uniqueGoals} goals over ${uniqueDays} active days. Breakdown: ${parts.join(", ")}. ${bestStreak >= 3 ? `🔥 Best streak: ${bestStreak} days!` : ""} Keep it up! 💪`;

      const title = "📈 Weekly Streak Summary";

      // Check if already sent today
      const { data: existing } = await supabase
        .from("notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("title", title)
        .gte("created_at", todayStr + "T00:00:00Z")
        .maybeSingle();

      if (!existing) {
        await supabase.from("notifications").insert({
          user_id: userId,
          title,
          message,
        });
        notificationsCreated++;

        // Send email (if user opted in)
        const { data: profile } = await supabase.from("profiles").select("email_weekly_summary").eq("user_id", userId).single();
        if (profile?.email_weekly_summary !== false) {
          const { data: userData } = await supabase.auth.admin.getUserById(userId);
          if (userData?.user?.email) {
            const streakHtml = bestStreak >= 3 ? `<p style="color:#f59e0b;font-size:18px;font-weight:bold;">🔥 Best streak: ${bestStreak} days!</p>` : "";
            const html = `
              <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
                <h2 style="color:#1a1a1a;margin-bottom:16px;">📈 Your Weekly Streak Summary</h2>
                <p style="color:#555;font-size:16px;line-height:1.6;">
                  This week you completed <strong>${totalCompletions}</strong> goals across 
                  <strong>${uniqueGoals}</strong> goal areas over <strong>${uniqueDays}</strong> active days.
                </p>
                <p style="color:#555;font-size:15px;">Breakdown: ${parts.join(", ")}</p>
                ${streakHtml}
                <p style="color:#555;font-size:16px;">Keep it up! 💪</p>
                <p style="color:#888;font-size:14px;margin-top:24px;">— My Trading Mate</p>
              </div>`;
            await sendEmail(supabaseUrl, serviceRoleKey, userData.user.email, title, html, "alerts");
            emailsSent++;
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, notificationsCreated, emailsSent, usersProcessed: Object.keys(userCompletions).length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const safeError = error instanceof Error ? error.message : 'Unknown error';
    console.error("Error in send-streak-summary:", safeError);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
