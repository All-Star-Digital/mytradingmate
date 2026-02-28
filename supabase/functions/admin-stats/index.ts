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

    // Verify the calling user is an admin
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

    // Check admin role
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

    // Fetch stats using service role
    const [usersRes, tradesRes, accountsRes, strategiesRes, goalsRes, profilesRes] = await Promise.all([
      adminClient.auth.admin.listUsers({ perPage: 1000 }),
      adminClient.from("trades").select("user_id"),
      adminClient.from("trading_accounts").select("user_id"),
      adminClient.from("strategies").select("user_id"),
      adminClient.from("goal_areas").select("user_id"),
      adminClient.from("profiles").select("user_id, display_name, default_currency, preferred_assets, is_premium"),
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
    }));

    return new Response(
      JSON.stringify({
        stats: {
          totalUsers: allUsers.length,
          totalTrades: tradesRes.data?.length || 0,
          totalAccounts: accountsRes.data?.length || 0,
          activeToday,
        },
        users,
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
