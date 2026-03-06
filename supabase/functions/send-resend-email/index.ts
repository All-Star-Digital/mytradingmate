import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Sender address map — all use the verified mytradingmate.app domain
const senderMap: Record<string, string> = {
  alerts:  "My Trading Mate <alerts@mytradingmate.app>",
  hello:   "My Trading Mate <hello@mytradingmate.app>",
  support: "My Trading Mate <support@mytradingmate.app>",
  info:    "My Trading Mate <info@mytradingmate.app>",
};

// Unsubscribe footer appended to all outgoing emails
const unsubscribeFooter = `
  <div style="margin-top:40px;padding-top:20px;border-top:1px solid #e5e7eb;text-align:center;">
    <p style="color:#9ca3af;font-size:12px;line-height:1.5;">
      You're receiving this because you have an account at My Trading Mate.<br/>
      To manage your email preferences, go to <a href="https://mytradingmate.lovable.app" style="color:#0066ff;text-decoration:underline;">Account Settings → Notifications</a>.<br/>
      <a href="https://mytradingmate.lovable.app" style="color:#9ca3af;text-decoration:underline;">Unsubscribe from all emails</a>
    </p>
  </div>`;

interface EmailRequest {
  to: string;
  subject: string;
  html: string;
  from?: string;
  sender_type?: string;
  skip_unsubscribe?: boolean; // for auth emails that shouldn't have unsubscribe
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const isServiceRole = token === serviceRoleKey;

    let authorized = isServiceRole;

    // Also allow authenticated admin users
    if (!authorized && token) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      const { data: { user } } = await createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: `Bearer ${token}` } },
      }).auth.getUser();

      if (user) {
        const { data: roleData } = await adminClient
          .from("user_roles")
          .select("role")
          .eq("user_id", user.id)
          .eq("role", "admin")
          .maybeSingle();
        if (roleData) authorized = true;
      }
    }

    if (!authorized) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({ error: "RESEND_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { to, subject, html, from, sender_type, skip_unsubscribe } = (await req.json()) as EmailRequest;

    const resolvedFrom = from || senderMap[sender_type || ""] || senderMap.info;

    if (!to || !subject || !html) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: to, subject, html" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Append unsubscribe footer unless explicitly skipped
    const finalHtml = skip_unsubscribe ? html : html + unsubscribeFooter;

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: resolvedFrom,
        to: [to],
        subject,
        html: finalHtml,
      }),
    });

    const resendData = await resendRes.json();

    // Log the email send attempt
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const logClient = createClient(supabaseUrl, serviceRoleKey);
      await logClient.from("email_send_logs").insert({
        recipient_email: to,
        subject,
        sender_type: sender_type || "info",
        email_category: from ? "custom" : (sender_type || "general"),
        status: resendRes.ok ? "sent" : "failed",
        resend_id: resendData?.id || "",
        error_message: resendRes.ok ? "" : JSON.stringify(resendData).slice(0, 500),
        metadata: { from: resolvedFrom, skip_unsubscribe: !!skip_unsubscribe },
      });
    } catch (logErr) {
      console.error("Failed to log email:", logErr);
    }

    if (!resendRes.ok) {
      console.error("Resend API error:", resendData);
      return new Response(
        JSON.stringify({ error: "Failed to send email", details: resendData }),
        { status: resendRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, id: resendData.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("send-resend-email error:", msg);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
