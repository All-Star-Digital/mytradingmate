import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MIN_PASSWORD_LENGTH = 8;

// Constant-time string comparison to avoid timing attacks on the recovery secret.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const recoverySecret = Deno.env.get("ADMIN_RECOVERY_SECRET") ?? "";

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      throw new Error("Invalid request body");
    }

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const providedSecret = typeof body.recoverySecret === "string" ? body.recoverySecret : "";

    if (!email) throw new Error("Missing email");
    if (!newPassword || newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

    // Determine the authorization mode.
    let mode: "session" | "secret" | null = null;

    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.replace("Bearer ", "");
      // Tokens that equal the anon key are not a user session.
      if (token && token !== anonKey) {
        const userClient = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: authHeader } },
        });
        const { data: { user: caller } } = await userClient.auth.getUser();
        if (caller) {
          const { data: roleCheck } = await supabaseAdmin
            .from("user_roles")
            .select("role")
            .eq("user_id", caller.id)
            .eq("role", "admin")
            .maybeSingle();
          if (roleCheck) mode = "session";
        }
      }
    }

    // Fall back to the recovery-secret bootstrap mode.
    if (!mode && providedSecret && recoverySecret && safeEqual(providedSecret, recoverySecret)) {
      mode = "secret";
    }

    if (!mode) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Resolve the target account id ONLY if it is an admin account.
    const { data: targetUserId, error: lookupError } = await supabaseAdmin.rpc(
      "admin_lookup_admin_by_email",
      { lookup_email: email },
    );
    if (lookupError) {
      console.error("Lookup error:", lookupError.message);
      throw new Error("Unable to look up account");
    }
    if (!targetUserId) {
      throw new Error("No admin account found for that email");
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      targetUserId as string,
      { password: newPassword },
    );
    if (updateError) {
      console.error("Update error:", updateError.message);
      throw new Error("Unable to update password");
    }

    console.log(`Admin password reset succeeded via ${mode} mode for ${email}`);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    console.error("admin-reset-password error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
