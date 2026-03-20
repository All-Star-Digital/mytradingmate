import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { trackFunnelEvent } from "@/lib/funnelTracking";
import { User, Mail, Shield, Phone, Rocket } from "lucide-react";
import { cn } from "@/lib/utils";

const COUNTRY_CODES = [
  { code: "+1", label: "🇺🇸 +1" }, { code: "+44", label: "🇬🇧 +44" }, { code: "+61", label: "🇦🇺 +61" },
  { code: "+91", label: "🇮🇳 +91" }, { code: "+49", label: "🇩🇪 +49" }, { code: "+33", label: "🇫🇷 +33" },
  { code: "+81", label: "🇯🇵 +81" }, { code: "+86", label: "🇨🇳 +86" }, { code: "+55", label: "🇧🇷 +55" },
  { code: "+27", label: "🇿🇦 +27" }, { code: "+971", label: "🇦🇪 +971" }, { code: "+65", label: "🇸🇬 +65" },
  { code: "+64", label: "🇳🇿 +64" }, { code: "+34", label: "🇪🇸 +34" }, { code: "+39", label: "🇮🇹 +39" },
];

interface FunnelSignupFormProps {
  accentColor: string;
  ctaText?: string;
  slug?: string;
  isTestMode?: boolean;
}

const FunnelSignupForm = ({ accentColor, ctaText = "Create My Account & Launch 🚀", slug, isTestMode }: FunnelSignupFormProps) => {
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const [firstName, setFirstName] = useState(urlParams.get("name") || "");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState(urlParams.get("email") || "");
  const [password, setPassword] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(""); setSuccess("");
    if (firstName.trim().length < 2) { setError("Please enter your first name."); setLoading(false); return; }
    if (lastName.trim().length < 1) { setError("Please enter your last name."); setLoading(false); return; }
    if (password.length < 8) { setError("Password must be at least 8 characters."); setLoading(false); return; }
    const fullName = `${firstName.trim()} ${lastName.trim()}`;
    const { data: authData, error: authErr } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (authErr) { setError(authErr.message); setLoading(false); return; }
    if (authData.user) {
      await supabase.from("profiles").update({ display_name: fullName }).eq("user_id", authData.user.id);
      const utmParams = (() => { try { const s = sessionStorage.getItem("mtm_utm"); return s ? JSON.parse(s) : {}; } catch { return {}; } })();
      await supabase.from("trial_signups").insert({ user_id: authData.user.id, full_name: fullName, email: email.trim(), phone: phone.trim(), country_code: countryCode, utm_source: utmParams.utm_source || "", utm_medium: utmParams.utm_medium || "", utm_campaign: utmParams.utm_campaign || "", utm_content: utmParams.utm_content || "", utm_term: utmParams.utm_term || "" } as any);
      // Save to email lists as "verification_sent"
      await supabase.from("newsletter_subscribers" as any).upsert(
        { full_name: fullName, email: email.trim().toLowerCase(), source: "verification_sent", is_active: true } as any,
        { onConflict: "email" }
      );
      // Log verification email to Copies Of All Emails
      const verificationBody = `<div style="padding:30px 25px;font-family:'DM Sans',Arial,sans-serif;">
<img src="https://mytradingmate.lovable.app/icon-192.png" width="48" height="48" alt="My Trading Mate" style="margin-bottom:20px;" />
<h1 style="font-size:24px;font-weight:bold;color:hsl(220,40%,15%);margin:0 0 20px;">Welcome aboard! 🚀</h1>
<p style="font-size:14px;color:hsl(220,10%,40%);line-height:1.6;margin:0 0 25px;">Thanks for signing up for <a href="https://mytradingmate.lovable.app" style="color:hsl(210,100%,50%);text-decoration:underline;"><strong>My Trading Mate</strong></a> — Transformational Tools For Trading.</p>
<p style="font-size:14px;color:hsl(220,10%,40%);line-height:1.6;margin:0 0 25px;">Please confirm your email address (<a href="mailto:${email.trim().toLowerCase()}" style="color:hsl(210,100%,50%);text-decoration:underline;">${email.trim().toLowerCase()}</a>) by clicking the button below:</p>
<a href="#" style="background-color:hsl(210,100%,50%);color:#ffffff;font-size:14px;font-weight:600;border-radius:4px;padding:12px 24px;text-decoration:none;display:inline-block;">Confirm My Email</a>
<p style="font-size:12px;color:hsl(220,10%,55%);margin:30px 0 0;">If you didn't create an account, you can safely ignore this email.</p>
</div>`;
      await supabase.from("email_send_logs").insert({
        recipient_email: email.trim().toLowerCase(),
        subject: "Confirm your email",
        sender_type: "info",
        email_category: "verification",
        status: "sent",
        email_body: verificationBody,
      } as any);
      if (!isTestMode) {
        trackFunnelEvent("trial_signup_complete", { user_id: authData.user.id, page_slug: slug });
      }
      supabase.functions.invoke("send-trial-drip", { body: { immediate_user_id: authData.user.id } }).catch(console.error);
    }
    setSuccess("🎉 Check your email to verify your account and start your 7-day free trial!");
    setLoading(false);
  };

  if (success) {
    return (
      <div className="bg-card/70 backdrop-blur-sm border rounded-2xl p-6 md:p-8 max-w-md mx-auto shadow-2xl text-center animate-fade-in" style={{ borderColor: `${accentColor}40` }}>
        <div className="text-5xl mb-4">🎉</div>
        <h3 className="text-xl font-bold text-foreground mb-2">You're Almost There!</h3>
        <p className="text-muted-foreground text-sm">{success}</p>
        <button onClick={() => navigate("/website")} className="mt-6 px-6 py-2.5 rounded-xl font-medium text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: accentColor }}>
          Go to Sign In
        </button>
      </div>
    );
  }

  const inputClass = "w-full h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 transition-all";

  return (
    <div className="bg-card/70 backdrop-blur-sm border rounded-2xl p-6 md:p-8 space-y-4 max-w-md mx-auto shadow-2xl" style={{ borderColor: `${accentColor}40`, boxShadow: `0 20px 60px -15px ${accentColor}25` }}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><User className="w-3 h-3" /> First Name <span className="text-destructive">*</span></label>
            <input type="text" required value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John" maxLength={50} className={inputClass} style={{ "--tw-ring-color": `${accentColor}66` } as any} />
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><User className="w-3 h-3" /> Last Name <span className="text-destructive">*</span></label>
            <input type="text" required value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe" maxLength={50} className={inputClass} style={{ "--tw-ring-color": `${accentColor}66` } as any} />
          </div>
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><Mail className="w-3 h-3" /> Email <span className="text-destructive">*</span></label>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" maxLength={255} className={inputClass} style={{ "--tw-ring-color": `${accentColor}66` } as any} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><Shield className="w-3 h-3" /> Password <span className="text-destructive">*</span></label>
          <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 8 characters" minLength={8} className={inputClass} style={{ "--tw-ring-color": `${accentColor}66` } as any} />
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5"><Phone className="w-3 h-3" /> Phone <span className="text-xs opacity-60">(optional)</span></label>
          <div className="flex gap-2">
            <select value={countryCode} onChange={e => setCountryCode(e.target.value)} className="h-12 rounded-xl border border-border bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-2 w-[100px]" style={{ "--tw-ring-color": `${accentColor}66` } as any}>
              <option value="">Code</option>
              {COUNTRY_CODES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
            <input type="tel" value={phone} onChange={e => setPhone(e.target.value.replace(/[^0-9]/g, ""))} placeholder="Phone number" maxLength={15} className={cn(inputClass, "flex-1")} style={{ "--tw-ring-color": `${accentColor}66` } as any} />
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button type="submit" disabled={loading} className={cn("w-full py-3.5 rounded-xl text-white font-bold text-sm transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2")} style={{ backgroundColor: accentColor, boxShadow: `0 10px 40px -8px ${accentColor}90` }}>
          {loading ? "Creating your account..." : <><Rocket className="w-4 h-4" /> {ctaText}</>}
        </button>
        <p className="text-xs text-muted-foreground text-center">
          Already have an account? <button type="button" onClick={() => navigate("/auth")} className="text-primary hover:underline font-medium">Sign In</button>
        </p>
        <p className="text-[10px] text-muted-foreground text-center">🔒 Your info is safe. No spam, ever.</p>
      </form>
    </div>
  );
};

export default FunnelSignupForm;
