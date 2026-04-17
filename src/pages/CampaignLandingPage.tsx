import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { initFunnelTracking, trackFunnelEvent } from "@/lib/funnelTracking";
import { Loader2, Rocket, User, Mail, Sparkles, CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import FunnelSignupForm from "@/components/FunnelSignupForm";
import { TIER_PRICING, TIER_FEATURES, type PaidTier } from "@/lib/tierConfig";

interface PageContent {
  headline: string;
  subheadline: string;
  body: string;
  cta_text: string;
  cta_url: string;
  hero_color: string;
  features: { icon: string; title: string; desc: string }[];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
}

const CampaignLandingPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [page, setPage] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadCaptured, setLeadCaptured] = useState(false);

  const isTestMode = new URLSearchParams(window.location.search).has("test");
  const canLaunch = leadName.trim().length > 0 && leadEmail.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim());

  const handleLeadSubmit = () => {
    if (!canLaunch) return;
    const trimmedName = leadName.trim();
    const trimmedEmail = leadEmail.trim().toLowerCase();
    // Fire analytics + mailing list insert in background
    if (!isTestMode) {
      try {
        trackFunnelEvent("hero_cta_click", { page_slug: slug, lead_name: trimmedName, lead_email: trimmedEmail });
        // Add to mailing list (newsletter_subscribers)
        supabase.from("newsletter_subscribers" as any)
          .upsert({ full_name: trimmedName, email: trimmedEmail, source: "funnel_landing" } as any, { onConflict: "email" })
          .then(() => {});
        // Log funnel event
        supabase.from("funnel_events" as any).insert({
          event_type: "newsletter_signup",
          session_id: sessionStorage.getItem("mtm_session_id") || "",
          visitor_id: localStorage.getItem("mtm_visitor_id") || "",
          referrer: document.referrer || "",
          page_url: window.location.pathname,
          metadata: { name: trimmedName, email: trimmedEmail, source: "funnel_landing" },
        } as any).then(() => {});
      } catch (err) {
        console.error("Analytics error:", err);
      }
    }
    const params = new URLSearchParams({ name: trimmedName, email: trimmedEmail });
    // Route through Page 2 (info-pricing) before Page 3 (welcome-setup)
    navigate(`/info-pricing?${params.toString()}`);
  };

  useEffect(() => {
    const fetchPage = async () => {
      let query = supabase
        .from("funnel_pages")
        .select("*")
        .eq("slug", slug)
        .is("deleted_at", null);
      // In test/preview mode, allow viewing unpublished pages
      if (!isTestMode) {
        query = query.eq("is_published", true);
      }
      const { data, error } = await query.maybeSingle();

      if (!data || error) {
        setNotFound(true);
        setLoading(false);
      } else {
        const content = (data.page_content || {}) as Record<string, any>;
        const externalUrl = (content.external_url as string) || "";
        // If external_url is set and there's no real page content (headline/body), redirect directly
        if (externalUrl && !content.headline && !content.body) {
          const url = externalUrl.startsWith("http") ? externalUrl : (externalUrl.startsWith("/") ? externalUrl : `https://${externalUrl}`);
          if (!isTestMode) {
            try {
              trackFunnelEvent("page_view", { page_slug: slug, target: url });
            } catch (_) {}
          }
          window.location.href = url;
          return;
        }
        setPage(data);
        setLoading(false);
      }
    };
    fetchPage();
  }, [slug]);

  useEffect(() => {
    if (page) {
      if (!isTestMode) initFunnelTracking();
      // Load Google Fonts for custom typography
      const pc = page.page_content || {};
      const fonts = new Set<string>();
      if (pc.headline_font && pc.headline_font !== "Inter") fonts.add(pc.headline_font);
      if (pc.body_font && pc.body_font !== "Inter") fonts.add(pc.body_font);
      if (fonts.size > 0) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = `https://fonts.googleapis.com/css2?${[...fonts].map(f => `family=${f.replace(/ /g, "+")}:wght@400;700;800`).join("&")}&display=swap`;
        document.head.appendChild(link);
      }
    }
  }, [page]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-bold text-foreground">Page Not Found</h1>
        <p className="text-muted-foreground">This campaign page doesn't exist or isn't published yet.</p>
        <Link to="/" className="text-primary hover:underline text-sm">← Go Home</Link>
      </div>
    );
  }

  const content: PageContent = page.page_content || {};
  const template = page.template || "hero-cta";
  const accentColor = content.hero_color || "hsl(217, 91%, 60%)";

  // Typography settings
  const headlineFont = (content as any).headline_font || "Inter";
  const bodyFont = (content as any).body_font || "Inter";
  const sizeMap: Record<string, string> = { "2xl": "1.5rem", "3xl": "1.875rem", "4xl": "2.25rem", "5xl": "3rem", "6xl": "3.75rem", xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem" };
  const headlineSize = (content as any).headline_custom_size || sizeMap[(content as any).headline_size || "5xl"] || "3rem";
  const subheadlineSize = (content as any).subheadline_custom_size || sizeMap[(content as any).subheadline_size || "xl"] || "1.25rem";
  const bodySize = (content as any).body_custom_size || sizeMap[(content as any).body_size || "sm"] || "0.875rem";
  const headlineBold = (content as any).headline_bold === undefined || (content as any).headline_bold === "true" || (content as any).headline_bold === true;
  const subheadlineBold = (content as any).subheadline_bold === "true" || (content as any).subheadline_bold === true;
  const bodyBold = (content as any).body_bold === "true" || (content as any).body_bold === true;
  const hiddenSections: string[] = (content as any).hidden_sections || [];

  // Build style object for text sections with color + effects
  const buildTextStyle = (prefix: string, baseFont: string, baseSize: string, baseBold: boolean): React.CSSProperties => {
    const color = (content as any)[`${prefix}_color`] || undefined;
    const effect = (content as any)[`${prefix}_effect`] || "none";
    const style: React.CSSProperties = {
      fontFamily: prefix === "headline" ? headlineFont : baseFont,
      fontSize: baseSize,
      fontWeight: baseBold ? (prefix === "headline" ? 800 : 700) : 400,
    };
    if (color) style.color = color;
    if (effect === "italic") style.fontStyle = "italic";
    if (effect === "uppercase") style.textTransform = "uppercase";
    if (effect === "glow") style.textShadow = `0 0 20px ${color || accentColor}, 0 0 40px ${color || accentColor}60`;
    if (effect === "shadow") style.textShadow = "2px 2px 8px rgba(0,0,0,0.5)";
    if (effect === "gradient") {
      style.background = `linear-gradient(135deg, ${color || accentColor}, ${accentColor})`;
      style.WebkitBackgroundClip = "text";
      style.WebkitTextFillColor = "transparent";
    }
    if (effect === "underline") style.textDecoration = "underline";
    if (effect === "outline") {
      style.WebkitTextStroke = "1px currentColor";
      style.WebkitTextFillColor = "transparent";
    }
    return style;
  };

  const buildExtraSectionStyle = (section: any, baseFont: string, sSizeMap: Record<string, string>, accent: string): React.CSSProperties => {
    const fontSize = section.custom_size || sSizeMap[section.size || "base"] || "1rem";
    const color = section.color || undefined;
    const effect = section.effect || "none";
    const style: React.CSSProperties = {
      fontFamily: section.font || baseFont,
      fontSize,
      fontWeight: section.bold ? 700 : 400,
    };
    if (color) style.color = color;
    if (effect === "italic") style.fontStyle = "italic";
    if (effect === "uppercase") style.textTransform = "uppercase";
    if (effect === "glow") style.textShadow = `0 0 20px ${color || accent}, 0 0 40px ${color || accent}60`;
    if (effect === "shadow") style.textShadow = "2px 2px 8px rgba(0,0,0,0.5)";
    if (effect === "gradient") {
      style.background = `linear-gradient(135deg, ${color || accent}, ${accent})`;
      style.WebkitBackgroundClip = "text";
      style.WebkitTextFillColor = "transparent";
    }
    if (effect === "underline") style.textDecoration = "underline";
    if (effect === "outline") {
      style.WebkitTextStroke = "1px currentColor";
      style.WebkitTextFillColor = "transparent";
    }
    return style;
  };

  const handleCtaClick = () => {
    if (!isTestMode) trackFunnelEvent("hero_cta_click", { page_slug: slug, template });
  };

  // Build CTA URL with UTM params
  const buildCtaUrl = () => {
    const base = content.cta_url || "/auth";
    const params = new URLSearchParams(window.location.search);
    // Add page-level UTMs if not already in URL
    if (content.utm_source && !params.has("utm_source")) params.set("utm_source", content.utm_source);
    if (content.utm_medium && !params.has("utm_medium")) params.set("utm_medium", content.utm_medium);
    if (content.utm_campaign && !params.has("utm_campaign")) params.set("utm_campaign", content.utm_campaign);
    if (content.utm_content && !params.has("utm_content")) params.set("utm_content", content.utm_content);
    if (content.utm_term && !params.has("utm_term")) params.set("utm_term", content.utm_term);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };

  if (template === "minimal") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6 relative">
        {isTestMode && <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-black text-center text-xs font-bold py-1">🧪 TEST MODE — Analytics disabled</div>}
        <div className="absolute inset-0 opacity-5" style={{ background: `radial-gradient(ellipse at 50% 30%, ${accentColor}, transparent 60%)` }} />
        <div className="max-w-xl w-full text-center space-y-6 relative z-10">
          {content.headline && !hiddenSections.includes("headline") && (
            <h1 style={buildTextStyle("headline", headlineFont, headlineSize, headlineBold)} className="text-foreground leading-tight">{content.headline}</h1>
          )}
          {content.subheadline && !hiddenSections.includes("subheadline") && (
            <p style={buildTextStyle("subheadline", bodyFont, subheadlineSize, subheadlineBold)} className="text-muted-foreground">{content.subheadline}</p>
          )}
          {content.body && !hiddenSections.includes("body") && (
            <p style={buildTextStyle("body", bodyFont, bodySize, bodyBold)} className="text-muted-foreground leading-relaxed whitespace-pre-line">{content.body}</p>
          )}
          {/* Extra text sections */}
          {((content as any).extra_sections || []).map((section: any, i: number) => {
            if (hiddenSections.includes(`extra_section_${i}`)) return null;
            const sSizeMap: Record<string, string> = { xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem", "2xl": "1.5rem" };
            const style = buildExtraSectionStyle(section, bodyFont, sSizeMap, accentColor);
            return section.text ? (
              <p key={section.id || i} style={style} className="text-muted-foreground leading-relaxed whitespace-pre-line">{section.text}</p>
            ) : null;
          })}
          {/* Lead Capture */}
          {!leadCaptured && !hiddenSections.includes("cta") && (
            <div className="bg-card/60 backdrop-blur-sm border border-border rounded-2xl p-6 space-y-4 max-w-md mx-auto shadow-lg" style={{ borderColor: `${accentColor}33` }}>
              <div className="flex items-center justify-center gap-2 text-sm font-semibold" style={{ color: accentColor }}>
                <Sparkles className="w-4 h-4" />
                Get Started
              </div>
              <div className="space-y-3">
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Enter First Name"
                    value={leadName}
                    onChange={e => setLeadName(e.target.value)}
                    className="w-full h-12 rounded-xl border border-border bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 transition-all"
                    style={{ "--tw-ring-color": `${accentColor}66` } as any}
                  />
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="email"
                    placeholder="Enter Best Email"
                    value={leadEmail}
                    onChange={e => setLeadEmail(e.target.value)}
                    className="w-full h-12 rounded-xl border border-border bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 transition-all"
                    style={{ "--tw-ring-color": `${accentColor}66` } as any}
                  />
                </div>
              </div>
            </div>
          )}
          {content.cta_text && !leadCaptured && !hiddenSections.includes("cta") && (
            <button
              onClick={handleLeadSubmit}
              disabled={!canLaunch}
              className={cn(
                "inline-flex items-center gap-2 px-8 py-3.5 rounded-xl text-white font-bold text-lg shadow-lg transition-all hover:scale-105 hover:shadow-xl",
                !canLaunch ? "opacity-50 cursor-not-allowed" : ""
              )}
              style={{
                backgroundColor: accentColor,
                boxShadow: canLaunch ? `0 8px 30px -6px ${accentColor}80` : undefined,
              }}
            >
              {content.cta_text}
            </button>
          )}
        </div>
      </div>
    );
  }


  // Render a content block by type
  const renderBlock = (blockId: string, key: number) => {
    if (hiddenSections.includes(blockId)) return null;
    if (blockId === "headline" && content.headline) {
      return (
        <h1 key={key} style={buildTextStyle("headline", headlineFont, headlineSize, headlineBold)} className="text-foreground leading-tight">
          {content.headline}
        </h1>
      );
    }
    if (blockId === "subheadline" && content.subheadline) {
      return (
        <p key={key} style={buildTextStyle("subheadline", bodyFont, subheadlineSize, subheadlineBold)} className="text-muted-foreground max-w-2xl mx-auto">{content.subheadline}</p>
      );
    }
    if (blockId === "body" && content.body) {
      return (
        <p key={key} style={buildTextStyle("body", bodyFont, bodySize, bodyBold)} className="text-muted-foreground leading-relaxed max-w-xl mx-auto whitespace-pre-line">{content.body}</p>
      );
    }
    if (blockId.startsWith("extra_")) {
      const sections = (content as any).extra_sections || [];
      const sectionId = blockId.replace("extra_", "");
      const section = sections.find((s: any) => s.id === sectionId);
      const sectionIdx = sections.indexOf(section);
      if (hiddenSections.includes(`extra_section_${sectionIdx}`)) return null;
      if (section?.text) {
        const sSizeMap: Record<string, string> = { xs: "0.75rem", sm: "0.875rem", base: "1rem", lg: "1.125rem", xl: "1.25rem", "2xl": "1.5rem" };
        const style = buildExtraSectionStyle(section, bodyFont, sSizeMap, accentColor);
        return (
          <p key={key} style={style} className="text-muted-foreground leading-relaxed max-w-xl mx-auto whitespace-pre-line">{section.text}</p>
        );
      }
    }
    if (blockId === "cta" && content.cta_text && !leadCaptured) {
      const formType = (content as any).form_type;
      if (formType === "trial_signup") {
        return (
          <div key={key}>
            <FunnelSignupForm accentColor={accentColor} ctaText={content.cta_text} slug={slug} isTestMode={isTestMode} />
          </div>
        );
      }
      return (
        <div key={key}>
          {/* Lead Capture */}
          <div className="bg-card/70 backdrop-blur-sm border rounded-2xl p-6 md:p-8 space-y-5 max-w-md mx-auto shadow-2xl mb-6" style={{ borderColor: `${accentColor}40`, boxShadow: `0 20px 60px -15px ${accentColor}25` }}>
            <div className="flex items-center justify-center gap-2 font-bold text-base" style={{ color: accentColor }}>
              <Sparkles className="w-5 h-5" />
              Get Instant Access
            </div>
            <div className="space-y-3">
              <div className="relative group">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-foreground transition-colors" />
                <input type="text" placeholder="Enter First Name" value={leadName} onChange={e => setLeadName(e.target.value)} className="w-full h-12 rounded-xl border border-border bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent transition-all" style={{ "--tw-ring-color": `${accentColor}66` } as any} />
              </div>
              <div className="relative group">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-foreground transition-colors" />
                <input type="email" placeholder="Enter Best Email" value={leadEmail} onChange={e => setLeadEmail(e.target.value)} className="w-full h-12 rounded-xl border border-border bg-background pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:border-transparent transition-all" style={{ "--tw-ring-color": `${accentColor}66` } as any} />
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground">🔒 Your info is safe. No spam, ever.</p>
          </div>
          <button onClick={handleLeadSubmit} disabled={!canLaunch} className={cn("inline-flex items-center gap-2 px-10 py-4 rounded-xl text-white font-bold text-lg shadow-lg transition-all hover:scale-105 hover:shadow-xl", !canLaunch ? "opacity-50 cursor-not-allowed" : "animate-pulse-subtle")} style={{ backgroundColor: accentColor, boxShadow: canLaunch ? `0 10px 40px -8px ${accentColor}90` : undefined }}>
            {content.cta_text}
          </button>
        </div>
      );
    }
    if (blockId === "features" && content.features && content.features.length > 0) {
      return (
        <div key={key} className="w-full max-w-5xl mx-auto px-6 py-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {content.features.map((feat: any, i: number) => (
              <div key={i} className="bg-card border border-border rounded-xl p-6 hover:shadow-lg transition-all hover:-translate-y-1 group" style={{ borderColor: `${accentColor}20` }}>
                <span className="text-3xl mb-3 block group-hover:scale-110 transition-transform">{feat.icon}</span>
                <h3 className="font-bold text-foreground mb-2">{feat.title}</h3>
                <p className="text-sm text-muted-foreground">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }
    if (blockId === "pricing") {
      const tiers: { key: PaidTier; gradient: string; icon: string; popular?: boolean }[] = [
        { key: "bronze", gradient: "from-amber-600 to-amber-800", icon: "🥉" },
        { key: "silver", gradient: "from-slate-400 to-slate-600", icon: "🥈" },
        { key: "gold", gradient: "from-yellow-400 to-amber-600", icon: "🥇", popular: true },
        { key: "platinum", gradient: "from-violet-500 to-purple-700", icon: "💎" },
      ];
      return (
        <div key={key} className="w-full max-w-6xl mx-auto px-4 py-10">
          <h2 className="text-2xl font-bold text-foreground text-center mb-2">Simple & <span style={{ color: accentColor }}>Transparent Pricing</span></h2>
          <p className="text-center text-muted-foreground mb-8 text-sm">All Prices In USD. No Lock-In Contracts. Cancel Anytime.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {tiers.map((t) => (
              <div key={t.key} className={cn("relative rounded-2xl border overflow-hidden transition-all hover:scale-[1.02] hover:shadow-xl", t.popular ? "border-yellow-500/50 shadow-lg ring-2 ring-yellow-500/20" : t.key === "platinum" ? "border-violet-400/50 shadow-lg" : "border-border")}>
                {t.popular && <div className="absolute top-3 right-3 z-10 px-2.5 py-0.5 rounded-full bg-yellow-500 text-[10px] font-bold text-black">POPULAR</div>}
                {t.key === "platinum" && <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-violet-500 to-purple-600" />}
                <div className={cn("p-5 bg-gradient-to-br text-white", t.gradient)}>
                  <div className="text-2xl mb-1">{t.icon}</div>
                  <h3 className="text-lg font-bold capitalize">{t.key}</h3>
                  <div className="mt-2">
                    <span className="text-3xl font-extrabold">${TIER_PRICING[t.key].monthly}</span>
                    <span className="text-sm opacity-80">/month</span>
                  </div>
                  <div className="mt-1 text-xs opacity-80">or ${TIER_PRICING[t.key].quarterly}/qtr • ${TIER_PRICING[t.key].yearly}/yr</div>
                  {t.key === "gold" && <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-bold">1 MONTH FREE (yearly)</span>}
                  {t.key === "platinum" && <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded-full bg-white/20 text-[9px] font-bold">2 MONTHS FREE (yearly)</span>}
                </div>
                <div className="p-4 bg-card">
                  <ul className="space-y-2">
                    {TIER_FEATURES[t.key].map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-foreground">
                        <CheckCircle className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }
    return null;
  };

  // Determine block order
  const blockOrder: string[] = (content as any).block_order || (() => {
    const defaultOrder = ["headline", "subheadline", "body"];
    ((content as any).extra_sections || []).forEach((s: any) => defaultOrder.push(`extra_${s.id}`));
    defaultOrder.push("cta", "features");
    return defaultOrder;
  })();

  // hero-cta and features-grid share the same hero
  return (
    <div className="min-h-screen bg-background">
      {isTestMode && <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-500 text-black text-center text-xs font-bold py-1">🧪 TEST MODE — Analytics disabled</div>}
      {/* Hero */}
      <section className="relative px-6 py-20 md:py-32 flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 opacity-15" style={{ background: `radial-gradient(ellipse at 50% 20%, ${accentColor}, transparent 60%)` }} />
        <div className="absolute top-0 left-0 w-full h-full opacity-5" style={{ backgroundImage: `linear-gradient(${accentColor}22 1px, transparent 1px), linear-gradient(90deg, ${accentColor}22 1px, transparent 1px)`, backgroundSize: '40px 40px' }} />
        <div className="relative max-w-3xl text-center space-y-6 z-10">
          {blockOrder.filter(id => id !== "color").map((id, i) => renderBlock(id, i))}
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-8 text-center border-t border-border">
        <p className="text-xs text-muted-foreground">
          © {new Date().getFullYear()} My Trading Mate · <Link to="/" className="text-primary hover:underline">Home</Link>
        </p>
      </footer>
    </div>
  );
};

export default CampaignLandingPage;
