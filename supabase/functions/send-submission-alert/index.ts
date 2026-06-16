import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const ALERT_EMAIL = "alerts@kaleidsoftware.com";

/**
 * Sends an immediate email alert to alerts@kaleidsoftware.com
 * when a contact submission, in-app message, or email support message is received.
 *
 * Body: { type: "contact_submission" | "in_app_message" | "email_support", subject: string, details: Record<string, string> }
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !userData?.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const { type, subject, details } = body;

    if (!type || !subject) {
      return new Response(
        JSON.stringify({ error: "Missing type or subject" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Sanitize all detail values
    const safeDetails: Record<string, string> = {};
    if (details && typeof details === "object") {
      for (const [k, v] of Object.entries(details)) {
        const key = String(k).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").slice(0, 50);
        const val = String(v || "").replace(/</g, "&lt;").replace(/>/g, "&gt;").slice(0, 2000);
        safeDetails[key] = val;
      }
    }

    const typeLabels: Record<string, { emoji: string; label: string; color: string }> = {
      contact_submission: { emoji: "📩", label: "Contact Submission", color: "#3b82f6" },
      in_app_message: { emoji: "💬", label: "In-App Message", color: "#8b5cf6" },
      email_support: { emoji: "📧", label: "Email Support", color: "#f59e0b" },
      bug_report: { emoji: "🚨", label: "Bug Report", color: "#ef4444" },
      feature_suggestion: { emoji: "💡", label: "Feature Suggestion", color: "#10b981" },
      become_referrer: { emoji: "🤝", label: "Referrer Application", color: "#6366f1" },
      website_contact: { emoji: "🌐", label: "Website Contact", color: "#0ea5e9" },
    };

    const safeType = String(type).replace(/</g, "&lt;").replace(/>/g, "&gt;").slice(0, 50);
    const info = typeLabels[type] || { emoji: "📬", label: safeType, color: "#3b82f6" };
    const safeSubject = String(subject).replace(/</g, "&lt;").replace(/>/g, "&gt;").slice(0, 200);

    // Build detail rows
    const detailRows = Object.entries(safeDetails)
      .map(
        ([k, v]) =>
          `<tr><td style="padding:6px 12px 6px 0;color:#888;vertical-align:top;white-space:nowrap;">${k}:</td><td style="padding:6px 0;white-space:pre-wrap;">${v}</td></tr>`
      )
      .join("");

    const html = `
      <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0a0a0a;color:#e5e5e5;border-radius:12px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
          <span style="font-size:24px;">${info.emoji}</span>
          <h2 style="color:${info.color};margin:0;font-size:18px;">${info.label}</h2>
        </div>
        <p style="margin:0 0 12px;font-size:15px;font-weight:600;color:#f5f5f5;">${safeSubject}</p>
        ${
          detailRows
            ? `<table style="width:100%;border-collapse:collapse;font-size:14px;">${detailRows}</table>`
            : ""
        }
        <hr style="border:none;border-top:1px solid #222;margin:16px 0;" />
        <p style="margin:0;font-size:11px;color:#666;">MyTradingMate Admin Alert • ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC</p>
      </div>
    `;

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY not configured — cannot send alert email");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "alerts@mytradingmate.app",
        to: [ALERT_EMAIL],
        subject: `${info.emoji} ${info.label}: ${safeSubject}`,
        html,
      }),
    });

    if (!emailRes.ok) {
      const errText = await emailRes.text();
      console.error("Resend error:", emailRes.status, errText);
      // Continue to Kaleid sync even if email fails
    }

    // Push to Kaleid CRM (fire-and-forget, don't block response)
    const KALEID_SYNC_URL = Deno.env.get("KALEID_SYNC_URL");
    const KALEID_SYNC_KEY = Deno.env.get("KALEID_SYNC_KEY");
    if (KALEID_SYNC_URL && KALEID_SYNC_KEY) {
      try {
        const syncPayload = {
          source: "mytradingmate",
          submission_id: crypto.randomUUID(),
          type,
          subject: safeSubject,
          details: safeDetails,
          user_email: userData?.user?.email || "",
          created_at: new Date().toISOString(),
        };
        fetch(KALEID_SYNC_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Sync-Key": KALEID_SYNC_KEY,
          },
          body: JSON.stringify(syncPayload),
        }).catch((e) => console.error("Kaleid sync fire-and-forget failed:", e.message));
      } catch (syncErr: any) {
        console.error("Kaleid sync error:", syncErr.message);
      }
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("send-submission-alert error:", err.message);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
