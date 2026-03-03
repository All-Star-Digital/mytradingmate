import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { initFunnelTracking, trackFunnelEvent } from "@/lib/funnelTracking";
import {
  TrendingUp, CheckCircle, Star, Zap, Shield, Clock, ArrowRight,
  Rocket, BarChart3, Calculator, Target, Wallet, Crown, ChevronDown,
  Phone, Mail, User, Globe, BookOpen, X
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

/* ─── Mock Feature Previews ─── */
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
    <div className="grid grid-cols-2 gap-2">
      <div className="bg-card border border-border rounded-lg p-3">
        <div className="text-[10px] text-muted-foreground">Today's P&L</div>
        <div className="font-bold text-emerald-400">+$340.50</div>
      </div>
      <div className="bg-card border border-border rounded-lg p-3">
        <div className="text-[10px] text-muted-foreground">Open Positions</div>
        <div className="font-bold text-primary">3 Active</div>
      </div>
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
    <div className="bg-card border border-border rounded-lg p-3">
      <div className="text-[10px] text-muted-foreground mb-1">Debt Snowball</div>
      <div className="text-[11px] text-foreground">💳 Credit Card: <span className="text-emerald-400 font-bold">$2,100 remaining</span> <span className="text-muted-foreground">of $5,000</span></div>
    </div>
  </div>
);

const JournalPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-3 text-xs">
    <div className="flex items-center gap-2 mb-2"><BookOpen className="w-4 h-4 text-primary" /><span className="font-bold text-foreground">Trade Journal</span></div>
    {[
      { pair: "BTC/USD", dir: "Long", entry: "$67,340", exit: "$69,800", pnl: "+$2,460", emotion: "😊 Confident", status: "Closed", win: true, date: "28 Feb 2026" },
      { pair: "EUR/USD", dir: "Short", entry: "1.0845", exit: "1.0790", pnl: "+$275", emotion: "😐 Neutral", status: "Closed", win: true, date: "27 Feb 2026" },
      { pair: "AAPL", dir: "Long", entry: "$189.50", exit: "$185.20", pnl: "-$430", emotion: "😰 Anxious", status: "Closed", win: false, date: "26 Feb 2026" },
      { pair: "SOL/USD", dir: "Long", entry: "$142.00", exit: "—", pnl: "+$890", emotion: "🔥 Excited", status: "Open", win: true, date: "25 Feb 2026" },
    ].map((t, i) => (
      <div key={i} className={cn("bg-card border rounded-lg p-3", t.win ? "border-emerald-500/20" : "border-red-500/20")}>
        <div className="flex justify-between items-center mb-1">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground">{t.pair}</span>
            <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold", t.dir === "Long" ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400")}>{t.dir}</span>
            {t.status === "Open" && <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-bold">OPEN</span>}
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

/* ─── TradingView Integration Preview ─── */
/* We integrate with TradingView via Apify's maxcopell/tradingview-scraper actor
   to stream real-time price data for crypto, forex, and stocks directly into
   the user's dashboard. Prices auto-refresh every 60 seconds. */
const LiveMarketDataPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-4 text-xs">
    {/* TradingView integration banner */}
    <div className="flex items-center gap-2 mb-1">
      <TrendingUp className="w-4 h-4 text-primary" />
      <span className="font-bold text-foreground">Live Market Data</span>
      <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">Powered by TradingView</span>
    </div>
    <p className="text-[10px] text-muted-foreground -mt-2">
      Real-time prices streamed from TradingView — crypto, forex & stocks updated every 60s.
    </p>

    {/* Mock TradingView-style chart screenshot */}
    <div className="rounded-lg border border-border overflow-hidden bg-card">
      <div className="flex items-center gap-2 px-3 py-1.5 bg-muted/50 border-b border-border">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-[9px] text-muted-foreground font-mono">TradingView • Live Feed</span>
      </div>
      {/* Simulated TradingView chart area */}
      <div className="p-3 space-y-2">
        <div className="flex items-end gap-[2px] h-20 px-1">
          {[30, 35, 28, 42, 38, 55, 48, 62, 58, 70, 65, 72, 60, 78, 74, 82, 68, 85, 80, 88, 75, 90, 86, 92, 84, 95, 88, 92, 85, 97].map((h, i) => (
            <div
              key={i}
              className={cn(
                "flex-1 rounded-t-sm transition-all",
                i >= 25 ? "bg-emerald-500/80" : i >= 15 ? "bg-emerald-500/50" : "bg-emerald-500/30"
              )}
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[8px] text-muted-foreground font-mono px-1">
          <span>09:00</span><span>12:00</span><span>15:00</span><span>18:00</span><span>Now</span>
        </div>
      </div>
    </div>

    {/* Live price ticker cards — mirrors actual dashboard banners */}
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
            <span className={cn("text-[8px] px-1 py-0.5 rounded font-medium",
              t.tag === "Crypto" ? "bg-yellow-500/10 text-yellow-500" :
              t.tag === "Forex" ? "bg-emerald-500/10 text-emerald-400" :
              "bg-blue-500/10 text-blue-400"
            )}>{t.tag}</span>
          </div>
          <div className="font-bold font-mono text-foreground text-sm">{t.price}</div>
          <div className={cn("text-[10px] font-mono font-medium", t.up ? "text-emerald-400" : "text-red-400")}>
            {t.change}
          </div>
        </div>
      ))}
    </div>

    <div className="text-[9px] text-muted-foreground text-center">
      ✦ Data sourced from TradingView via our real-time integration
    </div>
  </div>
);

const FEATURE_SHOWCASES = [
  { key: "dashboard", icon: BarChart3, label: "Trading Dashboard", desc: "Track your P&L, win rate, performance stats, capital flow, and open positions — all in real-time.", Preview: DashboardPreview },
  /* Live Market Data — powered by TradingView integration (Apify maxcopell/tradingview-scraper) */
  { key: "market-data", icon: TrendingUp, label: "Live Market Data — TradingView Integration", desc: "Real-time crypto, forex & stock prices streamed from TradingView directly into your dashboard. Auto-refreshes every 60 seconds.", Preview: LiveMarketDataPreview },
  { key: "journal", icon: BookOpen, label: "Trade Journal", desc: "Log every trade with entry/exit, P&L, emotions, self-reflection, take profits, and options strategies.", Preview: JournalPreview },
  { key: "calculators", icon: Calculator, label: "Smart Calculators", desc: "Profit & Risk, Position Sizing, DCA, Staking, Asset Value, and Currency Converter — all built in.", Preview: CalculatorsPreview },
  { key: "goals", icon: Target, label: "Goal Planning", desc: "Set trading & life goals with visual progress tracking, reminders, and milestone celebrations.", Preview: GoalPlanningPreview },
  { key: "budget", icon: Wallet, label: "Budget Manager", desc: "Full budgeting suite — income tracking, category budgets, recurring payments, savings goals & debt snowball.", Preview: BudgetPreview },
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
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);

  // Newsletter subscribe state
  const [subName, setSubName] = useState("");
  const [subEmail, setSubEmail] = useState("");
  const [subLoading, setSubLoading] = useState(false);
  const [subSuccess, setSubSuccess] = useState(false);
  const [subError, setSubError] = useState("");

  const [trialEnd, setTrialEnd] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  // Funnel tracking: page view + UTM persistence
  const trackedRef = useRef(false);
  useEffect(() => {
    if (!trackedRef.current) {
      initFunnelTracking();
      trackedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    const fetchTrial = async () => {
      const { data } = await supabase.from("trial_signups").select("trial_end").eq("user_id", user.id).maybeSingle();
      if (data?.trial_end) setTrialEnd(new Date(data.trial_end));
    };
    fetchTrial();
  }, [user]);

  useEffect(() => {
    if (!trialEnd) return;
    const tick = () => {
      const now = new Date();
      const diff = trialEnd.getTime() - now.getTime();
      if (diff <= 0) { setCountdown({ days: 0, hours: 0, mins: 0, secs: 0 }); return; }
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
    setLoading(true); setError(""); setSuccess("");
    if (fullName.trim().length < 2) { setError("Please enter your full name."); setLoading(false); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); setLoading(false); return; }
    const { data: authData, error: authErr } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
    if (authErr) { setError(authErr.message); setLoading(false); return; }
    if (authData.user) {
      await supabase.from("profiles").update({ display_name: fullName.trim() }).eq("user_id", authData.user.id);
      await supabase.from("trial_signups").insert({ user_id: authData.user.id, full_name: fullName.trim(), email: email.trim(), phone: phone.trim(), country_code: countryCode } as any);
      trackFunnelEvent("trial_signup_complete", { user_id: authData.user.id });
    }
    setSuccess("🎉 Check your email to verify your account and start your 7-day free trial!");
    setLoading(false);
  };

  const tiers: { key: PaidTier; color: string; gradient: string; icon: string; popular?: boolean }[] = [
    { key: "bronze", color: "text-amber-600", gradient: "from-amber-600 to-amber-800", icon: "🥉" },
    { key: "silver", color: "text-slate-400", gradient: "from-slate-400 to-slate-600", icon: "🥈" },
    { key: "gold", color: "text-yellow-500", gradient: "from-yellow-400 to-amber-600", icon: "🥇", popular: true },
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
              {[{ val: countdown.days, label: "Days" }, { val: countdown.hours, label: "Hrs" }, { val: countdown.mins, label: "Min" }, { val: countdown.secs, label: "Sec" }].map((t) => (
                <div key={t.label} className="bg-background/20 backdrop-blur-sm rounded-lg px-3 py-1 text-center min-w-[50px]">
                  <span className="text-lg font-bold font-mono">{String(t.val).padStart(2, "0")}</span>
                  <span className="text-[10px] block opacity-80">{t.label}</span>
                </div>
              ))}
            </div>
            <button onClick={() => navigate("/")} className="px-4 py-1.5 bg-background/20 hover:bg-background/30 rounded-lg text-sm font-medium transition-colors">Go to App →</button>
          </div>
        </div>
      )}

      {/* Hero */}
      <section className="relative py-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10" />
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/20 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-accent/20 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: "1s" }} />
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6 animate-fade-in">
            <Rocket className="w-4 h-4" /> 7-Day Free Trial — No Credit Card Required
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold text-foreground mb-6 animate-fade-in leading-tight">
            Your Complete <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Trading Toolkit</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            Track trades, manage risk, plan goals, and grow your portfolio — all in one powerful, beautifully designed app.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
            <a href="#trial-signup" onClick={() => trackFunnelEvent("hero_cta_click")} className="px-8 py-3.5 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl text-lg font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-105 flex items-center gap-2">
              Start Free Trial <ArrowRight className="w-5 h-5" />
            </a>
            <a href="#pricing" className="px-8 py-3.5 border border-border bg-card text-foreground rounded-xl text-lg font-medium hover:bg-muted transition-colors flex items-center gap-2">
              View Pricing <ChevronDown className="w-5 h-5" />
            </a>
          </div>
        </div>
      </section>

      {/* Feature Showcase with Mock Previews */}
      <section className="py-16 px-4 bg-card/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            Everything You Need to <span className="text-primary">Trade Smarter</span>
          </h2>
          <p className="text-center text-muted-foreground mb-12">Click any feature to see a preview 👇</p>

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

      {/* Pricing Table — Always Visible */}
      <section className="py-16 px-4" id="pricing">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            Simple, <span className="text-primary">Transparent Pricing</span>
          </h2>
          <p className="text-center text-muted-foreground mb-10">All prices in USD. Start with a 7-day free trial. Cancel anytime.</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {tiers.map((t, i) => (
              <div
                key={t.key}
                className={cn(
                  "relative rounded-2xl border overflow-hidden transition-all hover:scale-[1.02] hover:shadow-xl animate-fade-in",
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
      <section className="py-12 px-4 bg-card/50">
        <div className="max-w-4xl mx-auto text-center">
          <div className="flex items-center justify-center gap-1 mb-4">
            {[...Array(5)].map((_, i) => <Star key={i} className="w-6 h-6 text-yellow-500 fill-yellow-500" />)}
          </div>
          <p className="text-lg text-foreground font-medium italic">"The most comprehensive trading toolkit I've ever used. The journal and risk calculators alone are worth it."</p>
          <p className="text-sm text-muted-foreground mt-2">— Active Trader</p>
        </div>
      </section>

      {/* Trial Signup Form */}
      <section id="trial-signup" className="py-20 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-t from-primary/5 via-transparent to-transparent" />
        <div className="max-w-lg mx-auto relative z-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 border border-accent/20 text-accent text-sm font-bold mb-4">
              <Zap className="w-4 h-4" /> No Credit Card Required
            </div>
            <h2 className="text-3xl font-bold text-foreground mb-2">Start Your <span className="text-primary">7-Day Free Trial</span></h2>
            <p className="text-muted-foreground">Full access to explore features. No strings attached.</p>
            <p className="text-xs text-muted-foreground/70 mt-2 flex items-center justify-center gap-1.5">
              <Shield className="w-3.5 h-3.5" /> Note: Account sharing is not available during the free trial period.
            </p>
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 shadow-xl shadow-primary/5">
            {success ? (
              <div className="text-center py-8 animate-fade-in">
                <div className="text-5xl mb-4">🎉</div>
                <h3 className="text-xl font-bold text-foreground mb-2">You're Almost There!</h3>
                <p className="text-muted-foreground">{success}</p>
                <button onClick={() => navigate("/auth")} className="mt-6 px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-medium hover:opacity-90 transition-opacity">Go to Sign In</button>
              </div>
            ) : (
              <form onSubmit={handleTrialSignup} className="space-y-4" onFocusCapture={(e) => { if (!e.currentTarget.dataset.tracked) { e.currentTarget.dataset.tracked = "1"; trackFunnelEvent("trial_form_start"); } }}>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> Full Name <span className="text-destructive">*</span></label>
                  <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="John Doe" maxLength={100} className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Email <span className="text-destructive">*</span></label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" maxLength={255} className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Password <span className="text-destructive">*</span></label>
                  <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 characters" minLength={6} className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> Phone <span className="text-xs opacity-60">(optional)</span></label>
                  <div className="flex gap-2">
                    <select value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className="bg-muted border border-border rounded-xl px-2 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 w-[100px]">
                      <option value="">Code</option>
                      {COUNTRY_CODES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                    </select>
                    <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ""))} placeholder="Phone number" maxLength={15} className="flex-1 bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
                  </div>
                </div>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <button type="submit" disabled={loading} className="w-full py-3 bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-xl text-sm font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-[1.01] disabled:opacity-50 flex items-center justify-center gap-2">
                  {loading ? "Creating your account..." : <><Rocket className="w-4 h-4" /> Start My Free 7-Day Trial</>}
                </button>
                <p className="text-xs text-muted-foreground text-center">
                  Already have an account? <button type="button" onClick={() => navigate("/auth")} className="text-primary hover:underline font-medium">Sign In</button>
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Subscribe for Updates */}
      <section className="py-16 px-4 bg-card/50">
        <div className="max-w-lg mx-auto text-center">
          <h3 className="text-2xl font-bold text-foreground mb-2">
            Simple, Transparent Pricing
          </h3>
          <p className="text-muted-foreground mb-2">
            All prices in USD. Start with a 7-day free trial. No Lock In Contracts &amp; Cancel at anytime.
          </p>
          <p className="text-muted-foreground mb-6">
            Subscribe for updates, tips, and feature announcements — no commitment needed. 📬
          </p>

          {subSuccess ? (
            <div className="bg-accent/10 border border-accent/20 rounded-2xl p-6 animate-fade-in">
              <div className="text-4xl mb-3">📬</div>
              <h4 className="text-lg font-bold text-foreground mb-1">You're subscribed!</h4>
              <p className="text-sm text-muted-foreground">We'll keep you in the loop with the latest updates.</p>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSubLoading(true);
                setSubError("");
                const emailVal = subEmail.trim().toLowerCase();
                if (!emailVal) { setSubError("Please enter your email."); setSubLoading(false); return; }
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) { setSubError("Please enter a valid email."); setSubLoading(false); return; }
                if (emailVal.length > 255) { setSubError("Email is too long."); setSubLoading(false); return; }
                if (subName.trim().length > 100) { setSubError("Name is too long."); setSubLoading(false); return; }
                const lastSub = sessionStorage.getItem("newsletter_last_sub");
                if (lastSub && Date.now() - parseInt(lastSub) < 60000) { setSubError("Please wait before trying again."); setSubLoading(false); return; }
                const { error: insertErr } = await supabase.from("newsletter_subscribers" as any).insert({
                  email: emailVal,
                  full_name: subName.trim().slice(0, 100),
                } as any);
                sessionStorage.setItem("newsletter_last_sub", Date.now().toString());
                setSubLoading(false);
                if (insertErr) {
                  if (insertErr.message?.includes("duplicate") || insertErr.code === "23505") {
                    setSubSuccess(true);
                  } else {
                    setSubError("Something went wrong. Please try again.");
                  }
                } else {
                  setSubSuccess(true);
                  trackFunnelEvent("newsletter_signup");
                }
              }}
              className="bg-card border border-border rounded-2xl p-6 space-y-4 text-left shadow-lg shadow-primary/5"
            >
              <div>
                <label className="text-sm text-muted-foreground mb-1.5 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Name <span className="text-xs opacity-60">(optional)</span>
                </label>
                <input
                  type="text"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="Your name"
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
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="you@example.com"
                  maxLength={255}
                  className="w-full bg-muted border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
              {subError && <p className="text-sm text-destructive">{subError}</p>}
              <button
                type="submit"
                disabled={subLoading}
                className="w-full py-3 bg-primary/10 border border-primary/30 text-primary rounded-xl text-sm font-bold hover:bg-primary/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {subLoading ? "Subscribing..." : <><Mail className="w-4 h-4" /> Subscribe for Updates</>}
              </button>
              <p className="text-[11px] text-muted-foreground text-center">No spam. Unsubscribe anytime.</p>
            </form>
          )}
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

