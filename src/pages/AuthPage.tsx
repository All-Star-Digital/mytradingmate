import { useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { LogIn, UserPlus, TrendingUp, KeyRound, ArrowLeft } from "lucide-react";

const AuthPage = () => {
  const { user, loading: authLoading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  if (authLoading) return null;
  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    if (mode === "forgot") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) setError(error.message);
      else setMessage("Check your email for a password reset link!");
    } else if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
    } else {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) setError(error.message);
      else {
        // Save referral code to profile if provided
        if (referralCode.trim() && data.user) {
          await supabase.from('profiles').update({ referral_code_used: referralCode.trim().toUpperCase() } as any).eq('user_id', data.user.id);
        }
        // Send welcome email from hello@
        if (data.user?.email) {
          const welcomeHtml = `
            <div style="font-family:'DM Sans',Arial,sans-serif;max-width:600px;margin:0 auto;padding:32px 24px;">
              <h2 style="color:#1a1a1a;margin-bottom:16px;">🎉 Welcome to My Trading Mate!</h2>
              <p style="color:#555;font-size:16px;line-height:1.6;">
                Thanks for signing up! We're excited to have you on board.
              </p>
              <p style="color:#555;font-size:16px;line-height:1.6;">
                My Trading Mate gives you the tools to track trades, manage your portfolio, set goals, and grow as a trader.
              </p>
              <div style="margin-top:24px;">
                <a href="https://mytradingmate.lovable.app"
                   style="display:inline-block;background:#0066ff;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:600;">
                  Get Started
                </a>
              </div>
              <p style="color:#888;font-size:14px;margin-top:24px;">— The My Trading Mate Team</p>
            </div>`;
          supabase.functions.invoke("send-resend-email", {
            body: { to: data.user.email, subject: "🎉 Welcome to My Trading Mate!", html: welcomeHtml, sender_type: "hello" },
          });
        }
        setMessage("Check your email for a confirmation link!");
      }
    }
    setLoading(false);
  };

  const switchMode = (newMode: "login" | "signup" | "forgot") => {
    setMode(newMode);
    setError("");
    setMessage("");
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <TrendingUp className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold text-foreground">My Trading Mate</h1>
          </div>
          <p className="text-muted-foreground text-sm text-center">Transformational Tools For Trading</p>
        </div>

        <div className="bg-card border border-border rounded-lg p-6">
          <h2 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
            {mode === "forgot" ? (
              <><KeyRound className="w-5 h-5 text-primary" />Reset Password</>
            ) : mode === "login" ? (
              <><LogIn className="w-5 h-5 text-primary" />Sign In</>
            ) : (
              <><UserPlus className="w-5 h-5 text-primary" />Create Account</>
            )}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>
            {mode !== "forgot" && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
            )}
            {mode === "signup" && (
              <div>
                <label className="text-sm text-muted-foreground block mb-1.5">Referral Code <span className="text-xs opacity-60">(optional)</span></label>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="REF-XXXXXX"
                  className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
            )}

            {error && <p className="text-sm text-loss">{error}</p>}
            {message && <p className="text-sm text-profit">{message}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Please wait..." : mode === "forgot" ? "Send Reset Link" : mode === "login" ? "Sign In" : "Create Account"}
            </button>
          </form>

          {mode === "login" && (
            <button
              onClick={() => switchMode("forgot")}
              className="text-xs text-muted-foreground hover:text-primary hover:underline mt-3 block w-full text-center"
            >
              Forgot your password?
            </button>
          )}

          {mode === "forgot" ? (
            <p className="text-sm text-muted-foreground text-center mt-4">
              <button
                onClick={() => switchMode("login")}
                className="text-primary hover:underline font-medium inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </button>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground text-center mt-4">
              {mode === "login" ? "Don't have an account?" : "Already have an account?"}{" "}
              <button
                onClick={() => switchMode(mode === "login" ? "signup" : "login")}
                className="text-primary hover:underline font-medium"
              >
                {mode === "login" ? "Sign Up" : "Sign In"}
              </button>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
