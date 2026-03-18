import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { initFunnelTracking, trackFunnelEvent } from "@/lib/funnelTracking";
import { usePageContent } from "@/hooks/usePageContent";
import { useAuth } from "@/hooks/useAuth";
import {
  TrendingUp, CheckCircle, Star, ArrowRight,
  BarChart3, Calculator, Target, Wallet, BookOpen,
  ChevronDown, Mail, User, Zap, Send, LogIn, Shield, Eye, EyeOff,
  MessageSquare, Loader2
} from "lucide-react";
import { TIER_PRICING, TIER_FEATURES, type PaidTier } from "@/lib/tierConfig";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/* ─── Mock Feature Previews (same as sales page) ─── */
const DashboardPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-4 text-xs">
    <div className="flex items-center gap-2 mb-2"><BarChart3 className="w-4 h-4 text-primary" /><span className="font-bold text-foreground">Trading Dashboard</span></div>
    <div className="grid grid-cols-3 gap-2">
      {[
        { label: "Total P&L", value: "+$12,450", color: "text-emerald-400" },
        { label: "Win Rate", value: "68.5%", color: "text-primary" },
        { label: "Total Trades", value: "142", color: "text-foreground" },
      ].map(s => (
        <div key={s.label} className="bg-card border border-border rounded-lg p-3 text-center">
          <div className="text-muted-foreground text-[10px]">{s.label}</div>
          <div className={cn("font-bold text-sm", s.color)}>{s.value}</div>
        </div>
      ))}
    </div>
    <div className="bg-card border border-border rounded-lg p-3">
      <div className="text-muted-foreground text-[10px] mb-2">Monthly Performance</div>
      <div className="flex items-end gap-1 h-16">
        {[40, 65, 35, 80, 55, 90, 70, 45, 85, 60, 75, 95].map((h, i) => (
          <div key={i} className={cn("flex-1 rounded-t", h > 50 ? "bg-emerald-500/70" : "bg-red-500/50")} style={{ height: `${h}%` }} />
        ))}
      </div>
      <div className="flex justify-between text-[9px] text-muted-foreground mt-1"><span>Jan</span><span>Jun</span><span>Dec</span></div>
    </div>
  </div>
);

const CalculatorsPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-3 text-xs">
    <div className="flex items-center gap-2 mb-2"><Calculator className="w-4 h-4 text-primary" /><span className="font-bold text-foreground">Smart Calculators</span></div>
    {[
      { name: "📊 Profit & Risk Calculator", desc: "Entry: $45,200 → Exit: $48,500 | Risk: 2% | R:R = 3.2:1", accent: "border-emerald-500/30" },
      { name: "🪙 Token Purchase Calculator", desc: "Buy 0.5 BTC @ $67,340 = $33,670 | +12.4% since purchase", accent: "border-yellow-500/30" },
      { name: "📈 DCA Calculator", desc: "$500/week into ETH | Avg: $3,240 | Current: $3,890 | +20%", accent: "border-primary/30" },
      { name: "🥩 Staking Calculator", desc: "10,000 SOL @ 7.2% APR = 720 SOL/yr | $14,400 value", accent: "border-violet-500/30" },
      { name: "💱 Currency Converter", desc: "$10,000 USD = £7,890 GBP = €9,210 EUR = ¥1,490,000 JPY", accent: "border-blue-500/30" },
    ].map(c => (
      <div key={c.name} className={cn("bg-card border rounded-lg p-3", c.accent)}>
        <div className="font-semibold text-foreground text-[11px]">{c.name}</div>
        <div className="text-muted-foreground text-[10px] mt-1">{c.desc}</div>
      </div>
    ))}
  </div>
);

const GoalPlanningPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-3 text-xs">
    <div className="flex items-center gap-2 mb-2"><Target className="w-4 h-4 text-primary" /><span className="font-bold text-foreground">Goal Planning</span></div>
    {[
      { icon: "💰", name: "Grow Portfolio to $100K", progress: 67, current: "$67,200", target: "$100,000", color: "bg-emerald-500" },
      { icon: "📚", name: "Complete Trading Course", progress: 85, current: "17/20", target: "20 modules", color: "bg-primary" },
      { icon: "🏆", name: "Win Rate Above 70%", progress: 48, current: "68.5%", target: "70%", color: "bg-yellow-500" },
      { icon: "🏠", name: "House Deposit Fund", progress: 34, current: "$17,000", target: "$50,000", color: "bg-violet-500" },
    ].map(g => (
      <div key={g.name} className="bg-card border border-border rounded-lg p-3">
        <div className="flex justify-between items-center mb-1.5">
          <span className="font-semibold text-foreground text-[11px]">{g.icon} {g.name}</span>
          <span className="text-[10px] font-bold text-primary">{g.progress}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full transition-all", g.color)} style={{ width: `${g.progress}%` }} />
        </div>
        <div className="flex justify-between mt-1 text-[9px] text-muted-foreground">
          <span>{g.current}</span><span>{g.target}</span>
        </div>
      </div>
    ))}
  </div>
);

const BudgetPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-3 text-xs">
    <div className="flex items-center gap-2 mb-2"><Wallet className="w-4 h-4 text-primary" /><span className="font-bold text-foreground">Budget Manager</span></div>
    <div className="grid grid-cols-2 gap-2">
      <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-center">
        <div className="text-[10px] text-emerald-400">Income</div>
        <div className="font-bold text-emerald-400">$8,500</div>
      </div>
      <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-center">
        <div className="text-[10px] text-red-400">Expenses</div>
        <div className="font-bold text-red-400">$5,230</div>
      </div>
    </div>
    {[
      { cat: "🏠 Rent", budgeted: "$2,000", spent: "$2,000", pct: 100, color: "bg-primary" },
      { cat: "🛒 Groceries", budgeted: "$600", spent: "$420", pct: 70, color: "bg-emerald-500" },
      { cat: "⛽ Transport", budgeted: "$300", spent: "$185", pct: 62, color: "bg-yellow-500" },
      { cat: "🎮 Entertainment", budgeted: "$200", spent: "$280", pct: 140, color: "bg-red-500" },
    ].map(b => (
      <div key={b.cat} className="bg-card border border-border rounded-lg p-3">
        <div className="flex justify-between text-[11px] mb-1">
          <span className="text-foreground font-medium">{b.cat}</span>
          <span className="text-muted-foreground">{b.spent} / {b.budgeted}</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div className={cn("h-full rounded-full", b.color)} style={{ width: `${Math.min(b.pct, 100)}%` }} />
        </div>
      </div>
    ))}
  </div>
);

const JournalPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-3 text-xs">
    <div className="flex items-center gap-2 mb-2"><BookOpen className="w-4 h-4 text-primary" /><span className="font-bold text-foreground">Trade Journal</span></div>
    {[
      { pair: "BTC/USD", dir: "Long", entry: "$67,340", exit: "$69,800", pnl: "+$2,460", emotion: "😊 Confident", win: true, date: "28 Feb 2026" },
      { pair: "EUR/USD", dir: "Short", entry: "1.0845", exit: "1.0790", pnl: "+$275", emotion: "😐 Neutral", win: true, date: "27 Feb 2026" },
      { pair: "AAPL", dir: "Long", entry: "$189.50", exit: "$185.20", pnl: "-$430", emotion: "😰 Anxious", win: false, date: "26 Feb 2026" },
      { pair: "SOL/USD", dir: "Long", entry: "$142.00", exit: "—", pnl: "+$890", emotion: "🔥 Excited", win: true, date: "25 Feb 2026" },
    ].map((t, i) => (
      <div key={i} className={cn("bg-card border rounded-lg p-3", t.win ? "border-emerald-500/20" : "border-red-500/20")}>
        <div className="flex justify-between items-center mb-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">{t.pair}</span>
            <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold", t.dir === "Long" ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400")}>{t.dir}</span>
          </div>
          <span className={cn("font-bold text-sm", t.win ? "text-emerald-400" : "text-red-400")}>{t.pnl}</span>
        </div>
        <div className="flex gap-3 text-[10px] text-muted-foreground">
          <span>Entry: {t.entry}</span><span>Exit: {t.exit}</span><span>{t.emotion}</span>
        </div>
        <div className="text-[9px] text-muted-foreground mt-1">{t.date}</div>
      </div>
    ))}
  </div>
);

const LiveMarketDataPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-4 text-xs">
    <div className="flex items-center gap-2 mb-1">
      <TrendingUp className="w-4 h-4 text-primary" />
      <span className="font-bold text-foreground">Live Market Data</span>
      <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">Powered by TradingView</span>
    </div>
    <p className="text-[10px] text-muted-foreground -mt-2">Real-time prices streamed from TradingView — crypto, forex & stocks updated every 60s.</p>
    <div className="rounded-lg border border-border overflow-hidden bg-card">
      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 border-b border-border">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-[9px] text-muted-foreground font-mono">TradingView • Live Feed</span>
      </div>
      <div className="p-3 space-y-2">
        <div className="flex items-end gap-[2px] h-20 px-1">
          {[30, 35, 28, 42, 38, 55, 48, 62, 58, 70, 65, 72, 60, 78, 74, 82, 68, 85, 80, 88, 75, 90, 86, 92, 84, 95, 88, 92, 85, 97].map((h, i) => (
            <div key={i} className={cn("flex-1 rounded-t-sm transition-all", i >= 25 ? "bg-emerald-500/80" : i >= 15 ? "bg-emerald-500/50" : "bg-emerald-500/30")} style={{ height: `${h}%` }} />
          ))}
        </div>
        <div className="flex justify-between text-[8px] text-muted-foreground font-mono px-1">
          <span>09:00</span><span>12:00</span><span>15:00</span><span>18:00</span><span>Now</span>
        </div>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2">
      {[
        { symbol: "BTC/USD", price: "$67,340.50", change: "+2.45%", up: true, tag: "Crypto" },
        { symbol: "EUR/USD", price: "1.0845", change: "-0.12%", up: false, tag: "Forex" },
        { symbol: "AAPL", price: "$189.50", change: "+1.18%", up: true, tag: "Stock" },
        { symbol: "SOL/USD", price: "$142.80", change: "+5.32%", up: true, tag: "Crypto" },
      ].map(t => (
        <div key={t.symbol} className="bg-muted/50 border border-border rounded-lg p-2.5">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold text-foreground font-mono text-[11px]">{t.symbol}</span>
            <span className={cn("text-[8px] px-1 py-0.5 rounded font-medium", t.tag === "Crypto" ? "bg-yellow-500/10 text-yellow-500" : t.tag === "Forex" ? "bg-emerald-500/10 text-emerald-400" : "bg-blue-500/10 text-blue-400")}>{t.tag}</span>
          </div>
          <div className="font-bold font-mono text-foreground text-sm">{t.price}</div>
          <div className={cn("text-[10px] font-mono font-medium", t.up ? "text-emerald-400" : "text-red-400")}>{t.change}</div>
        </div>
      ))}
    </div>
  </div>
);

const FEATURE_SHOWCASES = [
  { key: "dashboard", icon: BarChart3, label: "Trading Dashboard", desc: "Track your P&L, win rate, performance stats, capital flow, and open positions — all in real-time.", Preview: DashboardPreview },
  { key: "market-data", icon: TrendingUp, label: "Live Market Data — TradingView Integration", desc: "Real-time crypto, forex & stock prices streamed from TradingView directly into your dashboard. Auto-refreshes every 60 seconds.", Preview: LiveMarketDataPreview },
  { key: "journal", icon: BookOpen, label: "Trade Journal", desc: "Log every trade with entry/exit, P&L, emotions, self-reflection, take profits, and options strategies.", Preview: JournalPreview },
  { key: "calculators", icon: Calculator, label: "Smart Calculators", desc: "Profit & Risk, Position Sizing, DCA, Staking, Asset Value, and Currency Converter — all built in.", Preview: CalculatorsPreview },
  { key: "goals", icon: Target, label: "Goal Planning", desc: "Set trading & life goals with visual progress tracking, reminders, and milestone celebrations.", Preview: GoalPlanningPreview },
  { key: "budget", icon: Wallet, label: "Budget Manager", desc: "Full budgeting suite — income tracking, category budgets, recurring payments, savings goals & debt snowball.", Preview: BudgetPreview },
];

const WebsitePage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "quarterly" | "yearly">("yearly");
  const [showSignIn, setShowSignIn] = useState(false);
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signInLoading, setSignInLoading] = useState(false);
  const [signInError, setSignInError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [contactFirst, setContactFirst] = useState("");
  const [contactLast, setContactLast] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactLoading, setContactLoading] = useState(false);
  const [contactError, setContactError] = useState("");
  const [contactSuccess, setContactSuccess] = useState(false);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactLoading(true);
    setContactError("");
    const first = contactFirst.trim();
    const last = contactLast.trim();
    const email = contactEmail.trim();
    const msg = contactMessage.trim();
    if (first.length < 2) { setContactError("Please enter your first name."); setContactLoading(false); return; }
    if (last.length < 2) { setContactError("Please enter your last name."); setContactLoading(false); return; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setContactError("Please enter a valid email."); setContactLoading(false); return; }
    if (msg.length < 10) { setContactError("Message must be at least 10 characters."); setContactLoading(false); return; }

    try {
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/website-contact`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
          body: JSON.stringify({ firstName: first, lastName: last, email, message: msg }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send");
      setContactSuccess(true);
      trackFunnelEvent("hero_cta_click", { action: "website_contact", source: "website" });
    } catch (err: any) {
      setContactError(err.message || "Something went wrong.");
    }
    setContactLoading(false);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInLoading(true);
    setSignInError("");
    const { error } = await supabase.auth.signInWithPassword({ email: signInEmail.trim(), password: signInPassword });
    if (error) {
      setSignInError(error.message);
      setSignInLoading(false);
      return;
    }
    setSignInLoading(false);
    navigate("/");
  };

  const pc = usePageContent("website", {
    hero_badge: "Transformational Tools For Trading",
    hero_headline: "Your Complete ",
    hero_headline_highlight: "Trading Toolkit",
    hero_subtitle: "Track trades, manage risk, plan goals, and grow your portfolio — all in one powerful, beautifully designed app.",
    primary_cta_text: "Subscribe to Newsletter",
    primary_cta_link: "#newsletter",
    secondary_cta_text: "View Pricing",
    secondary_cta_link: "#pricing",
    features_title: "Everything You Need to ",
    features_title_highlight: "Trade Smarter",
    features_subtitle: "Click any feature to see a preview 👇",
    show_pricing: true,
    show_contact_form: true,
    show_trial_form: false,
    show_trial_banner: false,
    bottom_cta_title: "Stay In The Loop",
    bottom_cta_subtitle: "Get trading tips, feature updates, and exclusive insights — straight to your inbox.",
    bottom_cta_button: "Subscribe to Newsletter",
    bottom_cta_link: "#newsletter",
    social_proof_text: "",
    social_proof_author: "",
  });

  // Newsletter state
  const [nlName, setNlName] = useState("");
  const [nlEmail, setNlEmail] = useState("");
  const [nlLoading, setNlLoading] = useState(false);
  const [nlSuccess, setNlSuccess] = useState(false);
  const [nlError, setNlError] = useState("");

  const trackedRef = useRef(false);
  useEffect(() => {
    if (!trackedRef.current) {
      initFunnelTracking();
      trackedRef.current = true;
    }
  }, []);

  const handleNewsletterSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setNlLoading(true);
    setNlError("");
    const name = nlName.trim();
    const email = nlEmail.trim();
    if (name.length < 2) { setNlError("Please enter your first name."); setNlLoading(false); return; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setNlError("Please enter a valid email."); setNlLoading(false); return; }

    const { error } = await supabase
      .from("newsletter_subscribers" as any)
      .insert({ full_name: name, email, source: "website_landing" } as any);

    if (error) {
      if (error.code === "23505") {
        setNlError("You're already subscribed!");
      } else {
        setNlError("Something went wrong. Please try again.");
      }
      setNlLoading(false);
      return;
    }

    trackFunnelEvent("newsletter_signup", { source: "website" });
    setNlSuccess(true);
    setNlLoading(false);
  };

  const tiers: { key: PaidTier; color: string; gradient: string; icon: string; popular?: boolean }[] = [
    { key: "bronze", color: "text-amber-600", gradient: "from-amber-600 to-amber-800", icon: "🥉" },
    { key: "silver", color: "text-slate-400", gradient: "from-slate-400 to-slate-600", icon: "🥈" },
    { key: "gold", color: "text-yellow-500", gradient: "from-yellow-400 to-amber-600", icon: "🥇", popular: true },
    { key: "platinum", color: "text-violet-400", gradient: "from-violet-500 to-purple-700", icon: "💎" },
  ];

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Top Nav Bar */}
      <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <span className="font-bold text-foreground text-lg">My Trading Mate</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setContactSuccess(false); setContactError(""); setShowContact(true); }}
              className="px-4 py-2 border border-border bg-card text-foreground rounded-lg text-sm font-medium hover:bg-muted transition-colors flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4" /> Contact Us
            </button>
            <button
              onClick={() => user ? navigate("/") : setShowSignIn(true)}
              className="px-5 py-2 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg text-sm font-semibold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-105 flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" /> Sign In
            </button>
          </div>
        </div>
      </header>

      {/* Sign In Dialog */}
      <Dialog open={showSignIn} onOpenChange={setShowSignIn}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <TrendingUp className="w-5 h-5 text-primary" /> Sign In to My Trading Mate
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSignIn} className="space-y-4 pt-2">
            <div>
              <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email</label>
              <input
                type="email"
                required
                value={signInEmail}
                onChange={e => setSignInEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={signInPassword}
                  onChange={e => setSignInPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full h-11 rounded-lg border border-border bg-background px-4 pr-10 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {signInError && <p className="text-sm text-destructive">{signInError}</p>}
            <button
              type="submit"
              disabled={signInLoading}
              className="w-full h-11 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg font-semibold hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {signInLoading ? "Signing in…" : <><LogIn className="w-4 h-4" /> Sign In</>}
            </button>
            <div className="text-center">
              <button type="button" onClick={() => { setShowSignIn(false); navigate("/reset-password"); }} className="text-xs text-muted-foreground hover:text-primary transition-colors">
                Forgot your password?
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Contact Us Dialog */}
      <Dialog open={showContact} onOpenChange={setShowContact}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <MessageSquare className="w-5 h-5 text-primary" /> Contact Us
            </DialogTitle>
          </DialogHeader>
          {contactSuccess ? (
            <div className="text-center py-8 animate-fade-in">
              <div className="text-5xl mb-4">✅</div>
              <h3 className="text-xl font-bold text-foreground mb-2">Message Sent!</h3>
              <p className="text-muted-foreground">Thank you for reaching out. We'll get back to you as soon as possible.</p>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-4 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> First Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactFirst}
                    onChange={e => setContactFirst(e.target.value)}
                    placeholder="John"
                    maxLength={50}
                    className="w-full h-11 rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> Last Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={contactLast}
                    onChange={e => setContactLast(e.target.value)}
                    placeholder="Doe"
                    maxLength={50}
                    className="w-full h-11 rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>
              <div>
                <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Email <span className="text-destructive">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={e => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  maxLength={255}
                  className="w-full h-11 rounded-lg border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <div>
                <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5" /> Message <span className="text-destructive">*</span>
                </label>
                <textarea
                  required
                  value={contactMessage}
                  onChange={e => setContactMessage(e.target.value)}
                  placeholder="How can we help you?"
                  maxLength={2000}
                  rows={4}
                  className="w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                />
              </div>
              {contactError && <p className="text-sm text-destructive">{contactError}</p>}
              <button
                type="submit"
                disabled={contactLoading}
                className="w-full h-11 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg font-semibold hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {contactLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending...</> : <><Send className="w-4 h-4" /> Send Message</>}
              </button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <section className="relative py-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10" />
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/20 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-accent/20 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: "1s" }} />
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6 animate-fade-in">
            <TrendingUp className="w-4 h-4" /> {pc.hero_badge}
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold text-foreground mb-6 animate-fade-in leading-tight">
            {pc.hero_headline}<span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{pc.hero_headline_highlight}</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-in whitespace-pre-line" style={{ animationDelay: "0.1s" }}>
            {pc.hero_subtitle}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
            <a href={pc.secondary_cta_link || "#pricing"} className="px-8 py-3.5 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl text-lg font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-105 flex items-center gap-2">
              {pc.secondary_cta_text} <ArrowRight className="w-5 h-5" />
            </a>
          </div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section className="py-16 px-4 bg-card/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            {pc.features_title}<span className="text-primary">{pc.features_title_highlight}</span>
          </h2>
          <p className="text-center text-lg sm:text-xl font-semibold text-primary mb-12 animate-pulse">{pc.features_subtitle}</p>

          <div className="space-y-4">
            {FEATURE_SHOWCASES.map((f, i) => {
              const isOpen = expandedFeature === f.key;
              return (
                <div
                  key={f.key}
                  className={cn(
                    "rounded-2xl border transition-all duration-300 animate-fade-in overflow-hidden",
                    isOpen ? "border-primary/40 shadow-lg shadow-primary/10" : "border-border hover:border-primary/20"
                  )}
                  style={{ animationDelay: `${i * 0.08}s` }}
                >
                  <button
                    onClick={() => { setExpandedFeature(isOpen ? null : f.key); if (!isOpen) trackFunnelEvent("feature_expand", { feature: f.key }); }}
                    className="w-full flex items-center gap-4 p-5 text-left group"
                  >
                    <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-all", isOpen ? "bg-primary/20 scale-110" : "bg-primary/10 group-hover:bg-primary/15")}>
                      <f.icon className="w-6 h-6 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-lg font-bold text-foreground">{f.label}</h3>
                      <p className="text-sm text-muted-foreground">{f.desc}</p>
                    </div>
                    <ChevronDown className={cn("w-5 h-5 text-muted-foreground transition-transform duration-300 shrink-0", isOpen && "rotate-180")} />
                  </button>

                  <div className={cn("transition-all duration-500 ease-in-out", isOpen ? "max-h-[800px] opacity-100" : "max-h-0 opacity-0")} style={{ overflow: "hidden" }}>
                    <div className="px-5 pb-5">
                      <div className="rounded-xl border border-border bg-muted/30 p-1 max-w-xl mx-auto">
                        <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border/50">
                          <div className="w-2.5 h-2.5 rounded-full bg-red-500/60" />
                          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/60" />
                          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/60" />
                          <span className="text-[9px] text-muted-foreground ml-2">My Trading Mate — {f.label}</span>
                        </div>
                        <f.Preview />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-16 px-4" id="pricing">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            Simple & <span className="text-primary">Transparent Pricing</span>
          </h2>
          <p className="text-center text-muted-foreground mb-4">All Prices Are In USD. NO Lock In Contracts & Cancel At Anytime.</p>

          {/* Billing cycle toggle */}
          <div className="flex items-center justify-center gap-2 mb-10">
            {(["monthly", "quarterly", "yearly"] as const).map((cycle) => (
              <button
                key={cycle}
                onClick={() => setBillingCycle(cycle)}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize",
                  billingCycle === cycle
                    ? "bg-primary text-primary-foreground shadow-md"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                )}
              >
                {cycle}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {tiers.map((t, i) => {
              const price = TIER_PRICING[t.key][billingCycle];
              const monthlyEquiv = billingCycle === "monthly" ? price : billingCycle === "quarterly" ? +(price / 3).toFixed(2) : +(price / 12).toFixed(2);
              const bonusMonths = t.key === "gold" && billingCycle === "yearly" ? 1 : t.key === "platinum" && billingCycle === "yearly" ? 2 : 0;
              const rebillMonths = t.key === "gold" ? 13 : t.key === "platinum" ? 14 : 12;

              return (
                <div
                  key={t.key}
                  className={cn(
                    "relative rounded-2xl border overflow-hidden transition-all hover:scale-[1.02] hover:shadow-xl animate-fade-in flex flex-col",
                    t.popular ? "border-yellow-500/50 shadow-lg shadow-yellow-500/10 ring-2 ring-yellow-500/20" : t.key === "platinum" ? "border-violet-400/50 shadow-lg shadow-violet-500/10" : "border-border"
                  )}
                  style={{ animationDelay: `${i * 0.1}s` }}
                >
                  {t.popular && (
                    <div className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-yellow-500 text-[10px] font-bold text-black">POPULAR</div>
                  )}
                  {t.key === "platinum" && (
                    <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-500 to-purple-600" />
                  )}
                  {bonusMonths > 0 && (
                    <div className="absolute top-3 left-3 z-10 px-2.5 py-0.5 rounded-full bg-emerald-500 text-[10px] font-bold text-white animate-pulse">
                      🎁 {bonusMonths} MONTH{bonusMonths > 1 ? "S" : ""} FREE
                    </div>
                  )}
                  <div className={cn("p-6 bg-gradient-to-br", t.gradient, "text-white")}>
                    <div className="text-2xl mb-1">{t.icon}</div>
                    <h3 className="text-xl font-bold capitalize">{t.key}</h3>
                    <div className="mt-3">
                      <span className="text-3xl font-extrabold">${price.toFixed(2)}</span>
                      <span className="text-sm opacity-80">/{billingCycle === "monthly" ? "mo" : billingCycle === "quarterly" ? "qtr" : "yr"}</span>
                    </div>
                    {billingCycle !== "monthly" && (
                      <div className="mt-1 text-xs opacity-80">
                        ≈ ${monthlyEquiv.toFixed(2)}/mo
                      </div>
                    )}
                    {billingCycle === "yearly" && (t.key === "gold" || t.key === "platinum") && (
                      <div className="mt-1.5 text-xs font-semibold opacity-90">
                        Rebilled in {rebillMonths} months
                      </div>
                    )}
                  </div>
                  <div className="p-5 bg-card flex-1">
                    <ul className="space-y-2.5">
                      {TIER_FEATURES[t.key].map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-sm text-foreground">
                          <CheckCircle className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-5 pt-0 bg-card">
                    <button
                      onClick={() => {
                        trackFunnelEvent("subscription_started", { tier: t.key, billing_cycle: billingCycle, source: "website" });
                        if (user) {
                          navigate("/?subscribe=" + t.key);
                        } else {
                          setShowSignIn(true);
                        }
                      }}
                      className={cn(
                        "w-full py-3 rounded-xl text-sm font-bold transition-all hover:scale-[1.02] hover:shadow-lg flex items-center justify-center gap-2",
                        t.popular
                          ? "bg-yellow-500 text-black hover:shadow-yellow-500/25"
                          : t.key === "platinum"
                          ? "bg-gradient-to-r from-violet-500 to-purple-600 text-white hover:shadow-violet-500/25"
                          : "bg-gradient-to-r from-primary to-primary/80 text-primary-foreground hover:shadow-primary/25"
                      )}
                    >
                      <Zap className="w-4 h-4" /> Subscribe Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Social Proof */}
      {(pc.social_proof_text || pc.social_proof_author) && (
      <section className="py-12 px-4 bg-card/50">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex items-center justify-center gap-1 mb-4">
            {[...Array(5)].map((_, i) => <Star key={i} className="w-6 h-6 text-yellow-500 fill-yellow-500" />)}
          </div>
          {pc.social_proof_text && <p className="text-lg text-foreground font-medium italic">"{pc.social_proof_text}"</p>}
          {pc.social_proof_author && <p className="text-sm text-muted-foreground mt-2">— {pc.social_proof_author}</p>}
        </div>
      </section>
      )}

      {/* Newsletter Signup */}
      <section id="newsletter" className="py-20 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-t from-primary/5 via-transparent to-transparent" />
        <div className="max-w-lg mx-auto relative z-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-bold mb-4">
              <Zap className="w-4 h-4" /> {pc.bottom_cta_title}
            </div>
            <h2 className="text-3xl font-bold text-foreground mb-2">Subscribe to Our <span className="text-primary">Newsletter</span></h2>
            <p className="text-muted-foreground">{pc.bottom_cta_subtitle}</p>
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 shadow-xl shadow-primary/5">
            {nlSuccess ? (
              <div className="text-center py-8 animate-fade-in">
                <div className="text-5xl mb-4">🎉</div>
                <h3 className="text-xl font-bold text-foreground mb-2">You're Subscribed!</h3>
                <p className="text-muted-foreground">Thanks for joining. We'll keep you posted on the latest from My Trading Mate.</p>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSignup} className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> First Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={nlName}
                    onChange={(e) => setNlName(e.target.value)}
                    placeholder="John"
                    maxLength={50}
                    className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" /> Email Address <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={nlEmail}
                    onChange={(e) => setNlEmail(e.target.value)}
                    placeholder="you@example.com"
                    maxLength={255}
                    className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                </div>
                {nlError && <p className="text-sm text-destructive">{nlError}</p>}
                <button
                  type="submit"
                  disabled={nlLoading}
                  className="w-full py-3 bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-xl text-sm font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {nlLoading ? "Subscribing..." : <><Send className="w-4 h-4" /> {pc.bottom_cta_button || "Subscribe to Newsletter"}</>}
                </button>
                <p className="text-xs text-muted-foreground text-center">
                  Already have an account? <button type="button" onClick={() => navigate("/auth")} className="text-primary hover:underline font-medium">Sign In</button>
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

export default WebsitePage;
