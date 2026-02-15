import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { KeyRound, TrendingUp, Check } from "lucide-react";

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    // Listen for the PASSWORD_RECOVERY event from the magic link
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setSessionReady(true);
      }
    });

    // Also check if we already have a session (user clicked link and session was restored)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setSessionReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    if (password !== confirmPassword) { setError("Passwords do not match"); return; }

    setLoading(true);
    setError("");
    const { error, data } = await supabase.auth.updateUser({ password });
    if (error) {
      setLoading(false);
      setError(error.message);
      return;
    }

    // Update last_password_changed_at in profiles
    if (data.user) {
      await supabase
        .from("profiles")
        .update({ last_password_changed_at: new Date().toISOString() })
        .eq("user_id", data.user.id);
    }

    setLoading(false);
    setSuccess(true);
    setTimeout(() => navigate("/"), 2000);
  };

  // Password strength
  const hasLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const score = [hasLength, hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;
  const level = score <= 2 ? "Weak" : score <= 3 ? "Medium" : "Strong";
  const color = level === "Weak" ? "bg-destructive" : level === "Medium" ? "bg-yellow-500" : "bg-profit";
  const textColor = level === "Weak" ? "text-destructive" : level === "Medium" ? "text-yellow-500" : "text-profit";
  const width = level === "Weak" ? "w-1/3" : level === "Medium" ? "w-2/3" : "w-full";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-2">
            <TrendingUp className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold text-foreground">My Trading Mate</h1>
          </div>
          <p className="text-muted-foreground text-sm">Set your new password</p>
        </div>

        <div className="bg-card border border-border rounded-lg p-6">
          {success ? (
            <div className="text-center space-y-3 py-4">
              <Check className="w-12 h-12 text-profit mx-auto" />
              <h2 className="text-xl font-semibold text-foreground">Password Updated!</h2>
              <p className="text-sm text-muted-foreground">Redirecting you to the app...</p>
            </div>
          ) : !sessionReady ? (
            <div className="text-center py-4">
              <p className="text-muted-foreground text-sm">Verifying your reset link...</p>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-semibold text-foreground mb-6 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-primary" />
                New Password
              </h2>
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground block mb-1.5">New Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                  {password && (
                    <div className="mt-2 space-y-1.5">
                      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                        <div className={`h-full ${color} ${width} rounded-full transition-all duration-300`} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-medium ${textColor}`}>{level}</span>
                        <span className="text-xs text-muted-foreground">
                          {!hasLength && "8+ chars • "}{!hasUpper && "uppercase • "}{!hasNumber && "number • "}{!hasSpecial && "symbol"}
                          {hasLength && hasUpper && hasNumber && hasSpecial && "Great password!"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-sm text-muted-foreground block mb-1.5">Confirm Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
                {error && <p className="text-sm text-loss">{error}</p>}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {loading ? "Updating..." : "Set New Password"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
