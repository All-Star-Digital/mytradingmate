import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { 
  TrendingUp, CheckCircle, Star, Zap, Shield, Clock, ArrowRight, 
  Rocket, BarChart3, Calculator, Target, Wallet, Crown, ChevronDown, 
  Phone, Mail, User, Globe 
} from "lucide-react";
import { TIER_PRICING, TIER_FEATURES, type PaidTier } from "@/lib/tierConfig";
import { cn } from "@/lib/utils";

const COUNTRY_CODES = [
  { code: "+1", label: "🇺🇸 +1" }, { code: "+44", label: "🇬🇧 +44" }, { code: "+61", label: "🇦🇺 +61" },
  { code: "+91", label: "🇮🇳 +91" }, { code: "+49", label: "🇩🇪 +49" }, { code: "+33", label: "🇫🇷 +33" },
  { code: "+81", label: "🇯🇵 +81" }, { code: "+86", label: "🇨🇳 +86" }, { code: "+55", label: "🇧🇷 +55" },
  { code: "+27", label: "🇿🇦 +27" }, { code: "+971", label: "🇦🇪 +971" }, { code: "+65", label: "🇸🇬 +65" },
  { code: "+64", label: "🇳🇿 +64" }, { code: "+34", label: "🇪🇸 +34" }, { code: "+39", label: "🇮🇹 +39" },
];

const FEATURES_HIGHLIGHT = [
  { icon: BarChart3, label: "Trading Dashboard", desc: "Track P&L, win rate, and performance at a glance" },
  { icon: Calculator, label: "Smart Calculators", desc: "Profit/Risk, Position Sizing, DCA, Staking & more" },
  { icon: Target, label: "Goal Planning", desc: "Set & track trading goals with visual progress" },
  { icon: Wallet, label: "Budget Manager", desc: "Full budgeting suite with debt snowball" },
  { icon: Shield, label: "Trade Journal", desc: "Log every trade with emotions, notes & take profits" },
  { icon: TrendingUp, label: "Live Market Data", desc: "Real-time crypto, forex & stock price tickers" },
];

const SalesPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showPricing, setShowPricing] = useState(false);

  // Trial countdown for logged-in users
  const [trialEnd, setTrialEnd] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    if (!user) return;
    const fetchTrial = async () => {
      const { data } = await supabase
        .from("trial_signups")
        .select("trial_end")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data?.trial_end) setTrialEnd(new Date(data.trial_end));
    };
    fetchTrial();
  }, [user]);

  useEffect(() => {
    if (!trialEnd) return;
    const tick = () => {
      const now = new Date();
      const diff = trialEnd.getTime() - now.getTime();
      if (diff <= 0) {
        setCountdown({ days: 0, hours: 0, mins: 0, secs: 0 });
        return;
      }
      setCountdown({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        mins: Math.floor((diff % 3600000) / 60000),
        secs: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [trialEnd]);

  const handleTrialSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    if (fullName.trim().length < 2) { setError("Please enter your full name."); setLoading(false); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); setLoading(false); return; }

    // Create auth account
    const { data: authData, error: authErr } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (authErr) { setError(authErr.message); setLoading(false); return; }

    if (authData.user) {
      // Update profile display name
      await supabase.from("profiles").update({ display_name: fullName.trim() }).eq("user_id", authData.user.id);

      // Create trial signup record
      await supabase.from("trial_signups").insert({
        user_id: authData.user.id,
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        country_code: countryCode,
      } as any);
    }

    setSuccess("🎉 Check your email to verify your account and start your 7-day free trial!");
    setLoading(false);
  };

  const tiers: { key: PaidTier; color: string; gradient: string; icon: string }[] = [
    { key: "bronze", color: "text-amber-600", gradient: "from-amber-600 to-amber-800", icon: "🥉" },
    { key: "silver", color: "text-slate-400", gradient: "from-slate-400 to-slate-600", icon: "🥈" },
    { key: "gold", color: "text-yellow-500", gradient: "from-yellow-400 to-amber-600", icon: "🥇" },
    { key: "platinum", color: "text-violet-400", gradient: "from-violet-500 to-purple-700", icon: "💎" },
  ];

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Trial Countdown Banner */}
      {user && trialEnd && (
        <div className="bg-gradient-to-r from-primary to-accent text-primary-foreground py-3 px-4 text-center">
          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Clock className="w-5 h-5" />
            <span className="font-semibold">Your Free Trial Ends In:</span>
            <div className="flex gap-2">
              {[
                { val: countdown.days, label: "Days" },
                { val: countdown.hours, label: "Hrs" },
                { val: countdown.mins, label: "Min" },
                { val: countdown.secs, label: "Sec" },
              ].map((t) => (
                <div key={t.label} className="bg-background/20 backdrop-blur-sm rounded-lg px-3 py-1 text-center min-w-[50px]">
                  <span className="text-lg font-bold font-mono">{String(t.val).padStart(2, "0")}</span>
                  <span className="text-[10px] block opacity-80">{t.label}</span>
                </div>
              ))}
            </div>
            <button onClick={() => navigate("/")} className="px-4 py-1.5 bg-background/20 hover:bg-background/30 rounded-lg text-sm font-medium transition-colors">
              Go to App →
            </button>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="relative py-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10" />
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/20 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-accent/20 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: "1s" }} />
        
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6 animate-fade-in">
            <Rocket className="w-4 h-4" />
            7-Day Free Trial — No Credit Card Required
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold text-foreground mb-6 animate-fade-in leading-tight">
            Your Complete{" "}
            <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Trading Toolkit
            </span>
          </h1>

          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            Track trades, manage risk, plan goals, and grow your portfolio — all in one powerful, beautifully designed app.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
            <a href="#trial-signup" className="px-8 py-3.5 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl text-lg font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-105 flex items-center gap-2">
              Start Free Trial <ArrowRight className="w-5 h-5" />
            </a>
            <button onClick={() => setShowPricing(!showPricing)} className="px-8 py-3.5 border border-border bg-card text-foreground rounded-xl text-lg font-medium hover:bg-muted transition-colors flex items-center gap-2">
              View Pricing <ChevronDown className={cn("w-5 h-5 transition-transform", showPricing && "rotate-180")} />
            </button>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-16 px-4 bg-card/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-12">
            Everything You Need to <span className="text-primary">Trade Smarter</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES_HIGHLIGHT.map((f, i) => (
              <div
                key={f.label}
                className="group p-6 rounded-2xl bg-card border border-border hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 animate-fade-in"
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/20 group-hover:scale-110 transition-all">
                  <f.icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">{f.label}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Table */}
      <section className={cn("transition-all duration-500 overflow-hidden", showPricing ? "max-h-[3000px] opacity-100 py-16" : "max-h-0 opacity-0 py-0")} id="pricing">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            Simple, <span className="text-primary">Transparent Pricing</span>
          </h2>
          <p className="text-center text-muted-foreground mb-10">All prices in USD. Cancel anytime.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {tiers.map((t, i) => (
              <div
                key={t.key}
                className={cn(
                  "relative rounded-2xl border overflow-hidden transition-all hover:scale-[1.02] hover:shadow-xl animate-fade-in",
                  t.key === "platinum" ? "border-violet-400/50 shadow-lg shadow-violet-500/10" : "border-border"
                )}
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                {t.key === "platinum" && (
                  <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-500 to-purple-600" />
                )}
                <div className={cn("p-6 bg-gradient-to-br", t.gradient, "text-white")}>
                  <div className="text-2xl mb-1">{t.icon}</div>
                  <h3 className="text-xl font-bold capitalize">{t.key}</h3>
                  <div className="mt-3">
                    <span className="text-3xl font-extrabold">${TIER_PRICING[t.key].monthly}</span>
                    <span className="text-sm opacity-80">/month</span>
                  </div>
                  <div className="mt-1 text-xs opacity-80">
                    or ${TIER_PRICING[t.key].quarterly}/qtr • ${TIER_PRICING[t.key].yearly}/yr
                  </div>
                </div>
                <div className="p-5 bg-card">
                  <ul className="space-y-2.5">
                    {TIER_FEATURES[t.key].map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-sm text-foreground">
                        <CheckCircle className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex items-center justify-center gap-1 mb-4">
            {[...Array(5)].map((_, i) => (
              <Star key={i} className="w-6 h-6 text-yellow-500 fill-yellow-500" />
            ))}
          </div>
          <p className="text-lg text-foreground font-medium italic">
            "The most comprehensive trading toolkit I've ever used. The journal and risk calculators alone are worth it."
          </p>
          <p className="text-sm text-muted-foreground mt-2">— Active Trader</p>
        </div>
      </section>

      {/* Trial Signup Form */}
      <section id="trial-signup" className="py-20 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-t from-primary/5 via-transparent to-transparent" />
        <div className="max-w-lg mx-auto relative z-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-bold mb-4">
              <Zap className="w-4 h-4" />
              No Credit Card Required
            </div>
            <h2 className="text-3xl font-bold text-foreground mb-2">
              Start Your <span className="text-primary">7-Day Free Trial</span>
            </h2>
            <p className="text-muted-foreground">Full access to all features. No strings attached.</p>
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 shadow-xl shadow-primary/5">
            {success ? (
              <div className="text-center py-8 animate-fade-in">
                <div className="text-5xl mb-4">🎉</div>
                <h3 className="text-xl font-bold text-foreground mb-2">You're Almost There!</h3>
                <p className="text-muted-foreground">{success}</p>
                <button onClick={() => navigate("/auth")} className="mt-6 px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:opacity-90 transition-opacity">
                  Go to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleTrialSignup} className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> Full Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    maxLength={100}
                    className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Email <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    maxLength={255}
                    className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" /> Password <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    minLength={6}
                    className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> Phone <span className="text-xs opacity-60">(optional)</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="bg-muted border border-border rounded-xl px-2 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 w-[100px]"
                    >
                      <option value="">Code</option>
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))}
                      placeholder="Phone number"
                      maxLength={15}
                      className="flex-1 bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                    />
                  </div>
                </div>

                {error && <p className="text-sm text-destructive">{error}</p>}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-xl text-sm font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? "Creating your account..." : (
                    <>
                      <Rocket className="w-4 h-4" />
                      Start My Free 7-Day Trial
                    </>
                  )}
                </button>

                <p className="text-xs text-muted-foreground text-center">
                  Already have an account?{" "}
                  <button type="button" onClick={() => navigate("/auth")} className="text-primary hover:underline font-medium">
                    Sign In
                  </button>
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8 px-4 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          <span className="font-bold text-foreground">My Trading Mate</span>
        </div>
        <p className="text-xs text-muted-foreground">Transformational Tools For Trading</p>
      </footer>
    </div>
  );
};

export default SalesPage;
