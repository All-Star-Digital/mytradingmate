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

    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const todayStr = today.toISOString().split("T")[0];
    const weekAgoStr = sevenDaysAgo.toISOString().split("T")[0];

    // Get all users who have completion history in the last 7 days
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

    // Group by user
    const userCompletions: Record<string, any[]> = {};
    for (const c of recentCompletions) {
      if (!userCompletions[c.user_id]) userCompletions[c.user_id] = [];
      userCompletions[c.user_id].push(c);
    }

    let notificationsCreated = 0;

    for (const [userId, completions] of Object.entries(userCompletions)) {
      // Calculate stats
      const uniqueGoals = new Set(completions.map(c => c.goal_id)).size;
      const uniqueDays = new Set(completions.map(c => c.completed_date)).size;
      const totalCompletions = completions.length;

      // Count by period type
      const periodCounts: Record<string, number> = {};
      for (const c of completions) {
        periodCounts[c.period_type] = (periodCounts[c.period_type] || 0) + 1;
      }

      // Build summary
      const parts: string[] = [];
      if (periodCounts.daily) parts.push(`${periodCounts.daily} daily`);
      if (periodCounts.weekly) parts.push(`${periodCounts.weekly} weekly`);
      if (periodCounts.monthly) parts.push(`${periodCounts.monthly} monthly`);
      if (periodCounts.quarterly) parts.push(`${periodCounts.quarterly} quarterly`);
      if (periodCounts.yearly) parts.push(`${periodCounts.yearly} yearly`);

      // Calculate best streak (consecutive days with at least one completion)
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

      // Check if we already sent a weekly summary today
      const { data: existing } = await supabase
        .from("notifications")
        .select("id")
        .eq("user_id", userId)
        .eq("title", "📈 Weekly Streak Summary")
        .gte("created_at", todayStr + "T00:00:00Z")
        .maybeSingle();

      if (!existing) {
        await supabase.from("notifications").insert({
          user_id: userId,
          title: "📈 Weekly Streak Summary",
          message,
        });
        notificationsCreated++;
      }
    }

    return new Response(
      JSON.stringify({ success: true, notificationsCreated, usersProcessed: Object.keys(userCompletions).length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
