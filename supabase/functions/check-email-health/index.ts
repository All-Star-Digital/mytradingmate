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
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    // Admin authorization check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const userId = claimsData.claims.sub;

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleData) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // Get all emails from the last 24 hours
    const { data: logs, error: logsError } = await supabase
      .from("email_send_logs")
      .select("id, recipient_email, subject, status, error_message, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false });

    if (logsError) throw logsError;

    const total = logs?.length || 0;
    const failed = logs?.filter((l) => l.status === "failed") || [];
    const sent = logs?.filter((l) => l.status === "sent") || [];

    const hasIssues = failed.length > 0;
    const noEmailsSent = total === 0;

    // Build summary
    let summary = `📧 Daily Email Health Report\n\n`;
    summary += `📊 Last 24 hours:\n`;
    summary += `• Total emails: ${total}\n`;
    summary += `• ✅ Sent: ${sent.length}\n`;
    summary += `• ❌ Failed: ${failed.length}\n`;

    if (noEmailsSent) {
      summary += `\n⚠️ WARNING: No emails were sent in the last 24 hours. The drip system may not be running.`;
    }

    if (hasIssues) {
      summary += `\n\n❌ Failed emails:\n`;
      for (const f of failed.slice(0, 10)) {
        summary += `• ${f.recipient_email} — "${f.subject}" at ${new Date(f.created_at).toLocaleString()}\n`;
        if (f.error_message) {
          summary += `  Error: ${f.error_message.slice(0, 120)}\n`;
        }
      }
      if (failed.length > 10) {
        summary += `  ... and ${failed.length - 10} more\n`;
      }
    }

    const alertTitle = hasIssues
      ? `⚠️ Email Alert: ${failed.length} failed email(s) in last 24h`
      : noEmailsSent
      ? "⚠️ Email Alert: No emails sent in last 24h"
      : "✅ Email Health: All emails sent successfully";

    // 1. Create in-app notification for admin
    // Find all admin user IDs
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");

    if (adminRoles && adminRoles.length > 0) {
      const notifications = adminRoles.map((r) => ({
        user_id: r.user_id,
        title: alertTitle,
        message: summary.slice(0, 900),
        is_read: false,
      }));
      await supabase.from("notifications").insert(notifications);
    }

    // 2. Send email alert to admin
    if ((hasIssues || noEmailsSent) && resendApiKey) {
      const adminEmail = Deno.env.get("ADMIN_ALERT_EMAIL") || "";
      const htmlSummary = summary
        .replace(/\n/g, "<br/>")
        .replace(/•/g, "&#8226;");

      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "My Trading Mate <alerts@mytradingmate.app>",
          to: [adminEmail],
          subject: alertTitle,
          html: `<div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
            <h2 style="color:#1a1a1a;margin-bottom:16px;">${alertTitle}</h2>
            <div style="color:#555;font-size:15px;line-height:1.7;">${htmlSummary}</div>
            <div style="margin-top:24px;">
              <a href="https://mytradingmate.lovable.app/admin" 
                 style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
                Open Admin Dashboard
              </a>
            </div>
            <p style="color:#888;font-size:13px;margin-top:24px;">— My Trading Mate Alerts</p>
          </div>`,
        }),
      });

      // Log the alert email
      await supabase.from("email_send_logs").insert({
        recipient_email: adminEmail,
        subject: alertTitle,
        sender_type: "alerts",
        email_category: "system",
        status: "sent",
        resend_id: "",
        error_message: "",
        metadata: { type: "email_health_check" },
      });
    }

    console.log(`Email health check complete: ${sent.length} sent, ${failed.length} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        total,
        sent: sent.length,
        failed: failed.length,
        alert_sent: hasIssues || noEmailsSent,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("Email health check error:", msg);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
