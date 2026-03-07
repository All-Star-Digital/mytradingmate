import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { initFunnelTracking, trackFunnelEvent } from "@/lib/funnelTracking";
import { usePageContent } from "@/hooks/usePageContent";
import {
  TrendingUp, CheckCircle, Star, Zap, Shield, Clock, ArrowRight,
  Rocket, BarChart3, Calculator, Target, Wallet, Crown, ChevronDown,
  Phone, Mail, User, Globe, BookOpen, X, Send, Building2, Briefcase, MessageSquare
} from "lucide-react";
import { TIER_PRICING, TIER_FEATURES, type PaidTier } from "@/lib/tierConfig";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";

/* ─── Mock Feature Previews (same as Sales Page) ─── */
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

const LiveMarketDataPreview = () => (
  <div className="bg-background rounded-xl p-4 space-y-4 text-xs">
    <div className="flex items-center gap-2 mb-1">
      <TrendingUp className="w-4 h-4 text-primary" />
      <span className="font-bold text-foreground">Live Market Data</span>
      <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">Powered by TradingView</span>
    </div>
    <p className="text-[10px] text-muted-foreground -mt-2">
      Real-time prices streamed from TradingView — crypto, forex & stocks updated every 60s.
    </p>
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
            <span className={cn("text-[8px] px-1 py-0.5 rounded font-medium",
              t.tag === "Crypto" ? "bg-yellow-500/10 text-yellow-500" :
              t.tag === "Forex" ? "bg-emerald-500/10 text-emerald-400" :
              "bg-blue-500/10 text-blue-400"
            )}>{t.tag}</span>
          </div>
          <div className="font-bold font-mono text-foreground text-sm">{t.price}</div>
          <div className={cn("text-[10px] font-mono font-medium", t.up ? "text-emerald-400" : "text-red-400")}>{t.change}</div>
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
  { key: "market-data", icon: TrendingUp, label: "Live Market Data — TradingView Integration", desc: "Real-time crypto, forex & stock prices streamed from TradingView directly into your dashboard. Auto-refreshes every 60 seconds.", Preview: LiveMarketDataPreview },
  { key: "journal", icon: BookOpen, label: "Trade Journal", desc: "Log every trade with entry/exit, P&L, emotions, self-reflection, take profits, and options strategies.", Preview: JournalPreview },
  { key: "calculators", icon: Calculator, label: "Smart Calculators", desc: "Profit & Risk, Position Sizing, DCA, Staking, Asset Value, and Currency Converter — all built in.", Preview: CalculatorsPreview },
  { key: "goals", icon: Target, label: "Goal Planning", desc: "Set trading & life goals with visual progress tracking, reminders, and milestone celebrations.", Preview: GoalPlanningPreview },
  { key: "budget", icon: Wallet, label: "Budget Manager", desc: "Full budgeting suite — income tracking, category budgets, recurring payments, savings goals & debt snowball.", Preview: BudgetPreview },
];

const CheckItOutPage = () => {
  const pc = usePageContent("checkitout", {
    hero_headline: "Your Complete ",
    hero_headline_highlight: "Trading Toolkit",
    hero_subtitle: "Track trades, manage risk, plan goals, and grow your portfolio — all in one powerful, beautifully designed app.",
    primary_cta_text: "Want To Know More",
    primary_cta_link: "#contact",
    secondary_cta_text: "View Pricing",
    secondary_cta_link: "#pricing",
    features_title: "Everything You Need to ",
    features_title_highlight: "Trade Smarter",
    features_subtitle: "Click any feature to see a preview 👇",
    show_pricing: true,
    show_contact_form: true,
    bottom_cta_title: "Ready to Take Your Trading to the Next Level?",
    bottom_cta_subtitle: "Get in touch and discover how My Trading Mate can transform your trading workflow.",
    bottom_cta_button: "Want To Know More",
    bottom_cta_link: "#contact",
    contact_email: "nikkii@mytradingmate.app",
    social_proof_text: "\"The most comprehensive trading tool I have ever used. No more spreadsheets for me. The trade journal and the risk calculators are worth the price alone.\"",
    social_proof_author: "— Active Trader",
  });
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);
  const [contactOpen, setContactOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formCompany, setFormCompany] = useState("");
  const [formJobTitle, setFormJobTitle] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const trackedRef = useRef(false);
  useEffect(() => {
    if (!trackedRef.current) {
      initFunnelTracking();
      trackedRef.current = true;
    }
  }, []);

  const handleSendContact = async () => {
    if (!formName.trim() || !formEmail.trim() || !formMessage.trim()) {
      toast.error("Please fill in name, email, and message.");
      return;
    }
    setSending(true);

    try {
      // Send email via edge function
      await supabase.functions.invoke("send-resend-email", {
        body: {
          to: "nikkii@mytradingmate.app",
          subject: `Check It Out Enquiry from ${formName.trim()}`,
          html: `
            <h2>New Enquiry from Check It Out Page</h2>
            <p><strong>Name:</strong> ${formName.trim()}</p>
            <p><strong>Email:</strong> ${formEmail.trim()}</p>
            <p><strong>Phone:</strong> ${formPhone.trim() || "Not provided"}</p>
            <p><strong>Company:</strong> ${formCompany.trim() || "Not provided"}</p>
            <p><strong>Job Title:</strong> ${formJobTitle.trim() || "Not provided"}</p>
            <hr />
            <p><strong>Message:</strong></p>
            <p>${formMessage.trim().replace(/\n/g, "<br />")}</p>
          `,
          sender_type: "hello",
        },
      });

      // Find admin user(s) and send in-app notification
      const { data: adminRoles } = await supabase
        .from("user_roles" as any)
        .select("user_id")
        .eq("role", "admin");

      if (adminRoles && adminRoles.length > 0) {
        const notifRows = (adminRoles as any[]).map((ar: any) => ({
          user_id: ar.user_id,
          title: `📩 New Enquiry: ${formName.trim()}`,
          message: `${formMessage.trim().slice(0, 200)}${formMessage.trim().length > 200 ? "..." : ""} — ${formEmail.trim()}`,
        }));
        await supabase.from("notifications").insert(notifRows);
      }

      setSent(true);
      toast.success("Message sent successfully!");
    } catch {
      toast.error("Failed to send message. Please try again.");
    }
    setSending(false);
  };

  const tiers: { key: PaidTier; color: string; gradient: string; icon: string; popular?: boolean }[] = [
    { key: "bronze", color: "text-amber-600", gradient: "from-amber-600 to-amber-800", icon: "🥉" },
    { key: "silver", color: "text-slate-400", gradient: "from-slate-400 to-slate-600", icon: "🥈" },
    { key: "gold", color: "text-yellow-500", gradient: "from-yellow-400 to-amber-600", icon: "🥇", popular: true },
    { key: "platinum", color: "text-violet-400", gradient: "from-violet-500 to-purple-700", icon: "💎" },
  ];

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      {/* Hero — No trial mention */}
      <section className="relative py-20 px-4 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10" />
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary/20 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-20 right-10 w-72 h-72 bg-accent/20 rounded-full blur-[100px] animate-pulse" style={{ animationDelay: "1s" }} />
        <div className="max-w-5xl mx-auto text-center relative z-10">
          {pc.hero_badge && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6 animate-fade-in">
              <Rocket className="w-4 h-4" /> {pc.hero_badge}
            </div>
          )}
          <h1 className="text-4xl sm:text-6xl font-extrabold text-foreground mb-6 animate-fade-in leading-tight">
            {pc.hero_headline?.replace(pc.hero_headline_highlight || '', '')}<span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{pc.hero_headline_highlight}</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            {pc.hero_subtitle}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
            <a href={pc.primary_cta_link} className="px-8 py-3.5 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl text-lg font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-105 flex items-center gap-2">
              {pc.primary_cta_text} <ArrowRight className="w-5 h-5" />
            </a>
            <a href={pc.secondary_cta_link} className="px-8 py-3.5 border border-border bg-card text-foreground rounded-xl text-lg font-medium hover:bg-muted transition-colors flex items-center gap-2">
              {pc.secondary_cta_text} <ChevronDown className="w-5 h-5" />
            </a>
          </div>
        </div>
      </section>

      {/* Feature Showcase with Mock Previews */}
      <section className="py-16 px-4 bg-card/50">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            {pc.features_title?.replace(pc.features_title_highlight || '', '')} <span className="text-primary">{pc.features_title_highlight}</span>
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

      {/* Pricing Table */}
      <section className="py-16 px-4" id="pricing">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-foreground text-center mb-4">
            Simple & <span className="text-primary">Transparent Pricing</span>
          </h2>
          <p className="text-center text-muted-foreground mb-10">All Prices Are In USD. NO Lock In Contracts & Cancel At Anytime.</p>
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
          <p className="text-lg text-foreground font-medium italic">{pc.social_proof_text || "\"The most comprehensive trading tool I have ever used. No more spreadsheets for me. The trade journal and the risk calculators are worth the price alone.\""}</p>
          <p className="text-sm text-muted-foreground mt-2">{pc.social_proof_author || "— Active Trader"}</p>
        </div>
      </section>

      {/* Want To Know More CTA */}
      <section id="contact" className="py-20 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-t from-primary/5 via-transparent to-transparent" />
        <div className="max-w-lg mx-auto relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-bold mb-4">
            <MessageSquare className="w-4 h-4" /> We'd Love To Hear From You
          </div>
          <h2 className="text-3xl font-bold text-foreground mb-2">
            Want To <span className="text-primary">Know More?</span>
          </h2>
          <p className="text-muted-foreground mb-8">Get in touch and we'll answer all your questions.</p>
          <button
            onClick={() => setContactOpen(true)}
            className="px-8 py-3.5 bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-xl text-lg font-bold hover:shadow-lg hover:shadow-primary/25 transition-all hover:scale-105 flex items-center gap-2 mx-auto"
          >
            <MessageSquare className="w-5 h-5" /> Want To Know More <ArrowRight className="w-5 h-5" />
          </button>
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

      {/* Contact Dialog */}
      <Dialog open={contactOpen} onOpenChange={setContactOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="w-4 h-4 text-primary" /> Send Us A Message
            </DialogTitle>
          </DialogHeader>
          {sent ? (
            <div className="text-center py-8 animate-fade-in">
              <div className="text-5xl mb-4">✉️</div>
              <h3 className="text-xl font-bold text-foreground mb-2">Message Sent!</h3>
              <p className="text-muted-foreground text-sm">Thanks for reaching out. We'll get back to you shortly.</p>
              <Button className="mt-6" onClick={() => { setContactOpen(false); setSent(false); }}>Close</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><User className="w-3 h-3" /> Name *</label>
                  <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Your name" className="h-9 text-sm" maxLength={100} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Mail className="w-3 h-3" /> Email *</label>
                  <Input type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="you@email.com" className="h-9 text-sm" maxLength={255} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Phone className="w-3 h-3" /> Phone</label>
                  <Input value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="+1 555 123 4567" className="h-9 text-sm" maxLength={20} />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Building2 className="w-3 h-3" /> Company</label>
                  <Input value={formCompany} onChange={(e) => setFormCompany(e.target.value)} placeholder="Company name" className="h-9 text-sm" maxLength={100} />
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><Briefcase className="w-3 h-3" /> Job Title</label>
                <Input value={formJobTitle} onChange={(e) => setFormJobTitle(e.target.value)} placeholder="Your role" className="h-9 text-sm" maxLength={100} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1"><MessageSquare className="w-3 h-3" /> Message *</label>
                <Textarea
                  value={formMessage}
                  onChange={(e) => setFormMessage(e.target.value)}
                  placeholder="What would you like to know?"
                  className="text-sm min-h-[100px] resize-none"
                  maxLength={2000}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" size="sm" onClick={() => setContactOpen(false)}>Cancel</Button>
                <Button
                  size="sm"
                  onClick={handleSendContact}
                  disabled={!formName.trim() || !formEmail.trim() || !formMessage.trim() || sending}
                  className="gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sending ? "Sending..." : "Send Message"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CheckItOutPage;
