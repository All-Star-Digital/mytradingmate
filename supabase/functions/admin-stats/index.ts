import { createClient } from "npm:@supabase/supabase-js@2";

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
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    const { data: roleData } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if this is a section defaults update
    const contentType = req.headers.get("content-type") || "";
    if (req.method === "POST" && contentType.includes("application/json")) {
      const body = await req.json();
      if (body.action === "update_section_defaults" && body.defaults) {
        const { error } = await adminClient
          .from("app_settings")
          .update({ value: JSON.stringify(body.defaults) })
          .eq("key", "section_defaults");
        if (error) throw error;
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Fetch stats using service role
    const [usersRes, tradesRes, accountsRes, strategiesRes, goalsRes, profilesRes] = await Promise.all([
      adminClient.auth.admin.listUsers({ perPage: 1000 }),
      adminClient.from("trades").select("user_id, created_at"),
      adminClient.from("trading_accounts").select("user_id"),
      adminClient.from("strategies").select("user_id"),
      adminClient.from("goal_areas").select("user_id"),
      adminClient.from("profiles").select("user_id, display_name, default_currency, preferred_assets, is_premium, subscription_tier, billing_cycle, subscription_started_at, subscription_expires_at, email_reminders, email_weekly_summary, email_support_replies, email_welcome, email_drip_campaign, gender, date_of_birth, user_category, category_expires_at"),
    ]);

    const allUsers = usersRes.data?.users || [];
    const today = new Date().toISOString().split("T")[0];
    const activeToday = allUsers.filter(
      (u: any) => u.last_sign_in_at && u.last_sign_in_at.startsWith(today)
    ).length;

    // Build per-user detail counts
    const tradesByUser: Record<string, number> = {};
    (tradesRes.data || []).forEach((t: any) => { tradesByUser[t.user_id] = (tradesByUser[t.user_id] || 0) + 1; });

    const accountsByUser: Record<string, number> = {};
    (accountsRes.data || []).forEach((a: any) => { accountsByUser[a.user_id] = (accountsByUser[a.user_id] || 0) + 1; });

    const strategiesByUser: Record<string, number> = {};
    (strategiesRes.data || []).forEach((s: any) => { strategiesByUser[s.user_id] = (strategiesByUser[s.user_id] || 0) + 1; });

    const goalsByUser: Record<string, number> = {};
    (goalsRes.data || []).forEach((g: any) => { goalsByUser[g.user_id] = (goalsByUser[g.user_id] || 0) + 1; });

    const profilesByUser: Record<string, any> = {};
    (profilesRes.data || []).forEach((p: any) => { profilesByUser[p.user_id] = p; });

    // Analytics: signups over last 12 months
    const now = new Date();
    const months: string[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }

    const signupsByMonth: Record<string, number> = {};
    const activeByMonth: Record<string, number> = {};
    const tradesByMonth: Record<string, number> = {};
    months.forEach((m) => { signupsByMonth[m] = 0; activeByMonth[m] = 0; tradesByMonth[m] = 0; });

    allUsers.forEach((u: any) => {
      const m = u.created_at?.substring(0, 7);
      if (m && signupsByMonth[m] !== undefined) signupsByMonth[m]++;
      const lm = u.last_sign_in_at?.substring(0, 7);
      if (lm && activeByMonth[lm] !== undefined) activeByMonth[lm]++;
    });

    (tradesRes.data || []).forEach((t: any) => {
      const m = t.created_at?.substring(0, 7);
      if (m && tradesByMonth[m] !== undefined) tradesByMonth[m]++;
    });

    const premiumCount = (profilesRes.data || []).filter((p: any) => p.is_premium).length;
    const freeCount = allUsers.length - premiumCount;

    // Gender breakdown
    const genderCounts: Record<string, number> = {};
    (profilesRes.data || []).forEach((p: any) => {
      if (p.gender && p.gender.trim() !== "") {
        const g = p.gender.toLowerCase();
        genderCounts[g] = (genderCounts[g] || 0) + 1;
      }
    });

    // Age statistics
    const ageStats: { all: number[]; male: number[]; female: number[]; other: number[] } = { all: [], male: [], female: [], other: [] };
    (profilesRes.data || []).forEach((p: any) => {
      if (p.date_of_birth) {
        const birth = new Date(p.date_of_birth);
        const age = Math.floor((now.getTime() - birth.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
        if (age >= 0 && age <= 150) {
          ageStats.all.push(age);
          const g = (p.gender || "").toLowerCase();
          if (g === "male") ageStats.male.push(age);
          else if (g === "female") ageStats.female.push(age);
          else if (g) ageStats.other.push(age);
        }
      }
    });
    const avgAge = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null;
    const ageBreakdown = {
      total: ageStats.all.length,
      averageAge: avgAge(ageStats.all),
      youngest: ageStats.all.length ? Math.min(...ageStats.all) : null,
      oldest: ageStats.all.length ? Math.max(...ageStats.all) : null,
      averageAgeMale: avgAge(ageStats.male),
      averageAgeFemale: avgAge(ageStats.female),
      averageAgeOther: avgAge(ageStats.other),
      maleCount: ageStats.male.length,
      femaleCount: ageStats.female.length,
      otherCount: ageStats.other.length,
    };

    const chartData = months.map((m) => ({
      month: m,
      signups: signupsByMonth[m],
      active: activeByMonth[m],
      trades: tradesByMonth[m],
    }));

    // Fetch section defaults
    const { data: sectionData } = await adminClient
      .from("app_settings")
      .select("value")
      .eq("key", "section_defaults")
      .maybeSingle();

    const users = allUsers.map((u: any) => ({
      id: u.id,
      email: u.email,
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at,
      trades: tradesByUser[u.id] || 0,
      accounts: accountsByUser[u.id] || 0,
      strategies: strategiesByUser[u.id] || 0,
      goals: goalsByUser[u.id] || 0,
      displayName: profilesByUser[u.id]?.display_name || "",
      currency: profilesByUser[u.id]?.default_currency || "",
      preferredAssets: profilesByUser[u.id]?.preferred_assets || [],
      isPremium: profilesByUser[u.id]?.is_premium || false,
      subscriptionTier: profilesByUser[u.id]?.subscription_tier || "free",
      billingCycle: profilesByUser[u.id]?.billing_cycle || "monthly",
      subscriptionStartedAt: profilesByUser[u.id]?.subscription_started_at || null,
      subscriptionExpiresAt: profilesByUser[u.id]?.subscription_expires_at || null,
      emailReminders: profilesByUser[u.id]?.email_reminders ?? true,
      emailWeeklySummary: profilesByUser[u.id]?.email_weekly_summary ?? true,
      emailSupportReplies: profilesByUser[u.id]?.email_support_replies ?? true,
      emailWelcome: profilesByUser[u.id]?.email_welcome ?? true,
      emailDripCampaign: profilesByUser[u.id]?.email_drip_campaign ?? true,
      gender: profilesByUser[u.id]?.gender || "",
      userCategory: profilesByUser[u.id]?.user_category || "",
      categoryExpiresAt: profilesByUser[u.id]?.category_expires_at || null,
    }));

    return new Response(
      JSON.stringify({
        stats: {
          totalUsers: allUsers.length,
          totalTrades: tradesRes.data?.length || 0,
          totalAccounts: accountsRes.data?.length || 0,
          activeToday,
          premiumCount,
          freeCount,
          genderCounts,
        },
        users,
        chartData,
        ageBreakdown,
        sectionDefaults: sectionData ? JSON.parse(sectionData.value) : null,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Admin stats error:", error);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
