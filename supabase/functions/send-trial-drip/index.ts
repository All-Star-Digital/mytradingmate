import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DRIP_MESSAGES: Record<number, { title: string; message: string }> = {
  1: {
    title: "🎉 Welcome to My Trading Mate!",
    message: "Your 7-day free trial has started! Explore the Dashboard, Trade Journal, Calculators, and more. We're excited to have you on board!",
  },
  2: {
    title: "📊 Have you tried the Dashboard?",
    message: "Track your P&L, win rate, and performance at a glance. Head to the Dashboard to see your trading stats come alive!",
  },
  3: {
    title: "📝 How are you finding it so far?",
    message: "Day 3 of your trial! Have you logged any trades in the Journal? Try the Profit & Risk Calculator to plan your next move.",
  },
  4: {
    title: "🧮 Discover Smart Calculators",
    message: "Position sizing, DCA, Staking, Currency Converter — we've got tools for every trading style. Give them a try!",
  },
  5: {
    title: "⏳ Your trial is halfway through!",
    message: "Only 3 days left on your free trial. Make the most of it — explore Goal Planning and the Budget Manager to level up your finances.",
  },
  6: {
    title: "⚡ Time is running out!",
    message: "Just 2 days left on your trial! Don't lose access to your trading toolkit. Check out our plans to keep going.",
  },
  7: {
    title: "🔔 Final day of your free trial!",
    message: "Your trial ends today! Upgrade now to keep your Dashboard, Journal, Calculators, and all your data. Visit the pricing page to choose a plan.",
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Get all active trial signups
    const now = new Date();
    const { data: trials, error: trialErr } = await supabase
      .from("trial_signups")
      .select("id, user_id, trial_start, trial_end, last_drip_day")
      .lte("trial_start", now.toISOString())
      .gte("trial_end", new Date(now.getTime() - 86400000).toISOString()); // include day 7

    if (trialErr) throw trialErr;

    let sent = 0;

    for (const trial of trials || []) {
      const startDate = new Date(trial.trial_start);
      const daysSinceStart = Math.floor(
        (now.getTime() - startDate.getTime()) / 86400000
      );
      const currentDay = Math.min(Math.max(daysSinceStart + 1, 1), 7);

      // Skip if we've already sent this day's notification
      if (trial.last_drip_day >= currentDay) continue;

      const drip = DRIP_MESSAGES[currentDay];
      if (!drip) continue;

      // Insert notification
      const { error: notifErr } = await supabase
        .from("notifications")
        .insert({
          user_id: trial.user_id,
          title: drip.title,
          message: drip.message,
        });

      if (notifErr) {
        console.error(`Failed to send drip day ${currentDay} to ${trial.user_id}:`, notifErr);
        continue;
      }

      // Update last_drip_day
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
