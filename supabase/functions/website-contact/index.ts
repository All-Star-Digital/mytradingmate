import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { firstName, lastName, email, message } = await req.json();

    // Validate inputs
    if (!firstName || firstName.trim().length < 2 || firstName.length > 50) {
      return new Response(JSON.stringify({ error: "Valid first name is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!lastName || lastName.trim().length < 2 || lastName.length > 50) {
      return new Response(JSON.stringify({ error: "Valid last name is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255) {
      return new Response(JSON.stringify({ error: "Valid email is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!message || message.trim().length < 10 || message.length > 2000) {
      return new Response(JSON.stringify({ error: "Message must be 10-2000 characters" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limit: check recent submissions from same email
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await adminClient
      .from("contact_admin_submissions")
      .select("id", { count: "exact", head: true })
      .eq("email", email.trim().toLowerCase())
      .gte("created_at", oneHourAgo);

    if ((count ?? 0) >= 3) {
      return new Response(JSON.stringify({ error: "Too many submissions. Please try again later." }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use a placeholder UUID for anonymous website visitors
    const WEBSITE_VISITOR_ID = "00000000-0000-0000-0000-000000000000";

    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    const { error: insertError } = await adminClient
      .from("contact_admin_submissions")
      .insert({
        user_id: WEBSITE_VISITOR_ID,
        category: "other",
        priority: "normal",
        subject: `Website Contact: ${fullName}`,
        notes: message.trim(),
        full_name: fullName,
        email: email.trim().toLowerCase(),
        menu_section: "website",
        status: "open",
      });

    if (insertError) {
      console.error("Insert error:", insertError.message);
      return new Response(JSON.stringify({ error: "Failed to submit. Please try again." }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Send email notification to admin
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const ADMIN_ALERT_EMAIL = Deno.env.get("ADMIN_ALERT_EMAIL");

    if (RESEND_API_KEY && ADMIN_ALERT_EMAIL) {
      try {
        // Escape all user-supplied values before interpolating into email HTML
        // to prevent HTML injection into the admin inbox.
        const escapeHtml = (value: string) =>
          value
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

        const safeName = escapeHtml(fullName);
        const safeEmail = escapeHtml(email.trim());
        const safeMessage = escapeHtml(message.trim());

        const emailHtml = `
          <div style="font-family:'DM Sans',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#0a0a0a;color:#e5e5e5;border-radius:12px;">
            <h2 style="color:#3b82f6;margin:0 0 16px;">📩 New Website Contact Submission</h2>
            <table style="width:100%;border-collapse:collapse;">
              <tr><td style="padding:8px 0;color:#888;width:120px;">Name:</td><td style="padding:8px 0;font-weight:600;">${safeName}</td></tr>
              <tr><td style="padding:8px 0;color:#888;">Email:</td><td style="padding:8px 0;"><a href="mailto:${safeEmail}" style="color:#3b82f6;">${safeEmail}</a></td></tr>
            </table>
            <div style="margin-top:16px;padding:16px;background:#111;border-radius:8px;border:1px solid #222;">
              <p style="color:#888;margin:0 0 8px;font-size:12px;">Message:</p>
              <p style="margin:0;white-space:pre-wrap;">${safeMessage}</p>
            </div>
            <p style="margin-top:16px;font-size:12px;color:#666;">View in Admin Dashboard → Contact Submissions → Email Support</p>
          </div>
        `;


        // Send to both admin alert email and Kaleid Software alerts
        const recipients = [ADMIN_ALERT_EMAIL, "alerts@kaleidsoftware.com"];
        await Promise.all(
          recipients.map((to) =>
            fetch("https://api.resend.com/emails", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${RESEND_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                from: "support@mytradingmate.app",
                to: [to],
                subject: `🌐 Website Contact: ${fullName}`,
                html: emailHtml,
              }),
            })
          )
        );
      } catch (emailErr) {
        console.error("Email notification failed:", emailErr);
        // Don't fail the submission if email fails
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("website-contact error:", err.message);
    return new Response(JSON.stringify({ error: "Something went wrong. Please try again." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
