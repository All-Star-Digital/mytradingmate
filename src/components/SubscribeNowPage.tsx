import { useState, useRef, useEffect } from "react";
import { Crown, Shield, Zap, TrendingUp, Check, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import {
  TIER_PRICING, TIER_FEATURES, TIER_BG_COLORS, TIER_LABELS,
  tierLevel,
  type SubscriptionTier, type PaidTier,
} from "@/lib/tierConfig";

const PAYPAL_CLIENT_ID = "ARGEvhs7TEMDbR81RJ0RhHwA4zAiFnKhIH_daaQ4e9APbcncmZEnX31NK5hy-o19XGNmiXy4vv7e";

type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

const TIER_ICONS: Record<string, typeof Crown> = {
  bronze: Shield,
  silver: Zap,
  gold: TrendingUp,
  platinum: Crown,
};

const TIERS: PaidTier[] = ['bronze', 'silver', 'gold', 'platinum'];

const SubscribeNowPage = () => {
  const { tier: currentTier } = useSubscriptionTier();
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [selectedTier, setSelectedTier] = useState<PaidTier | null>(null);
  const [showPaypal, setShowPaypal] = useState(false);
  const [loading, setLoading] = useState(false);
  const paypalContainerRef = useRef<HTMLDivElement>(null);
  const paypalRendered = useRef(false);

  const handleSubscribe = (tier: PaidTier) => {
    setSelectedTier(tier);
    setShowPaypal(true);
    paypalRendered.current = false;
  };

  // PayPal SDK
  useEffect(() => {
    if (!showPaypal || !selectedTier) {
      paypalRendered.current = false;
      return;
    }

    const price = TIER_PRICING[selectedTier][billingCycle];
    const existingScript = document.querySelector(`script[src*="paypal.com/sdk/js"]`);

    const renderButtons = () => {
      if (paypalRendered.current || !paypalContainerRef.current) return;
      paypalRendered.current = true;
      const paypal = (window as any).paypal;
      if (!paypal) return;
      paypalContainerRef.current.innerHTML = "";

      paypal.Buttons({
        style: { layout: "vertical", color: "gold", shape: "rect", label: "pay", height: 45 },
        createOrder: async () => {
          setLoading(true);
          try {
            const { data: { session } } = await supabase.auth.getSession();
            const res = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/paypal-checkout`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session?.access_token}`,
                  apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                },
                body: JSON.stringify({ action: "create", tier: selectedTier, billingCycle, amount: price }),
              }
            );
            const data = await res.json();
            if (!data.id) throw new Error("Failed to create order");
            return data.id;
          } catch (err: any) {
            toast.error("Failed to start checkout: " + err.message);
            throw err;
          } finally {
            setLoading(false);
          }
        },
        onApprove: async (data: any) => {
          setLoading(true);
          try {
            const { data: { session } } = await supabase.auth.getSession();
            const res = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/paypal-checkout`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session?.access_token}`,
                  apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
                },
                body: JSON.stringify({ action: "capture", orderId: data.orderID, tier: selectedTier, billingCycle }),
              }
            );
            const result = await res.json();
            if (result.success) {
              toast.success(`🎉 Welcome to ${TIER_LABELS[selectedTier]}! Refreshing...`);
              setTimeout(() => window.location.reload(), 1500);
            } else {
              toast.error("Payment was not completed. Please try again.");
            }
          } catch (err: any) {
            toast.error("Payment capture failed: " + err.message);
          } finally {
            setLoading(false);
          }
        },
        onError: (err: any) => {
          console.error("PayPal error:", err);
          toast.error("PayPal encountered an error. Please try again.");
          setLoading(false);
        },
        onCancel: () => {
          toast.info("Payment cancelled.");
          setLoading(false);
        },
      }).render(paypalContainerRef.current);
    };

    if (existingScript && (window as any).paypal) {
      renderButtons();
    } else if (!existingScript) {
      const script = document.createElement("script");
      script.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&currency=USD&buyer-country=US&components=buttons`;
      script.async = true;
      script.onload = renderButtons;
      document.body.appendChild(script);
    }
  }, [showPaypal, selectedTier, billingCycle]);

  if (showPaypal && selectedTier) {
    return (
      <div className="max-w-lg mx-auto py-10 space-y-6">
        <button
          onClick={() => { setShowPaypal(false); paypalRendered.current = false; }}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back to plans
        </button>
        <Card className="p-6 space-y-4 border-primary/20">
          <div className="text-center space-y-2">
            <div className={cn("w-14 h-14 rounded-full bg-gradient-to-br mx-auto flex items-center justify-center", TIER_BG_COLORS[selectedTier])}>
              {(() => { const Icon = TIER_ICONS[selectedTier]; return <Icon className="w-7 h-7 text-white" />; })()}
            </div>
            <h2 className="text-xl font-bold text-foreground">{TIER_LABELS[selectedTier]} Plan</h2>
            <p className="text-muted-foreground text-sm">
              Complete your <strong>${TIER_PRICING[selectedTier][billingCycle].toFixed(2)}</strong> ({CYCLE_LABELS[billingCycle]}) payment securely with PayPal
            </p>
          </div>
          {loading && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
              <span className="ml-2 text-sm text-muted-foreground">Processing...</span>
            </div>
          )}
          <div ref={paypalContainerRef} className="min-h-[150px]" />
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="mx-auto w-14 h-14 rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25">
          <Crown className="w-7 h-7 text-white" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Choose Your Plan</h1>
        <p className="text-muted-foreground text-sm max-w-md mx-auto">
          Unlock powerful trading tools and features with a plan that suits you.
        </p>
        {currentTier !== 'free' && (
          <p className="text-sm font-medium text-primary">
            You're currently on the <span className="font-bold">{TIER_LABELS[currentTier]}</span> plan
          </p>
        )}
      </div>

      {/* Billing cycle toggle */}
      <div className="flex items-center justify-center gap-1 p-1 bg-muted/50 rounded-lg mx-auto w-fit">
        {(['monthly', 'quarterly', 'yearly'] as BillingCycle[]).map((cycle) => (
          <button
            key={cycle}
            onClick={() => setBillingCycle(cycle)}
            className={cn(
              "px-4 py-2 rounded-md text-sm font-medium transition-all",
              billingCycle === cycle
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {CYCLE_LABELS[cycle]}
          </button>
        ))}
      </div>

      {/* Tier cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {TIERS.map((tier) => {
          const Icon = TIER_ICONS[tier];
          const price = TIER_PRICING[tier][billingCycle];
          const isCurrentTier = currentTier === tier;
          const isUpgrade = currentTier !== 'free' && !isCurrentTier && tierLevel(tier as SubscriptionTier) > tierLevel(currentTier);
          const isDowngrade = currentTier !== 'free' && !isCurrentTier && tierLevel(tier as SubscriptionTier) < tierLevel(currentTier);
          const isPopular = tier === 'gold';

          const buttonLabel = isCurrentTier
            ? 'Current Plan'
            : isUpgrade
              ? 'Upgrade Now'
              : isDowngrade
                ? 'Subscribe Now'
                : 'Subscribe Now';

          return (
            <Card
              key={tier}
              className={cn(
                "relative flex flex-col p-5 border-2 transition-all",
                isPopular
                  ? "border-primary shadow-lg shadow-primary/10"
                  : "border-border/50 hover:border-primary/30"
              )}
            >
              {isPopular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Most Popular
                </div>
              )}

              {/* Subscribe button top */}
              <Button
                className="w-full mb-4 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-white shadow-lg shadow-amber-500/25 border-0 font-semibold"
                disabled={isCurrentTier}
                onClick={() => handleSubscribe(tier)}
              >
                <Crown className="w-4 h-4 mr-1" />
                {isCurrentTier ? 'Current Plan' : 'Subscribe Now'}
              </Button>

              {/* Tier icon & name */}
              <div className="flex flex-col items-center gap-2 mb-3">
                <div className={cn("w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center", TIER_BG_COLORS[tier])}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-lg font-bold text-foreground">{TIER_LABELS[tier]}</h3>
              </div>

              {/* Pricing */}
              <div className="text-center mb-4">
                <span className="text-3xl font-bold text-foreground">${price.toFixed(2)}</span>
                <span className="text-sm text-muted-foreground block">
                  /{billingCycle === 'monthly' ? 'month' : billingCycle === 'quarterly' ? 'quarter' : 'year'}
                </span>
                {billingCycle === 'yearly' && tier === 'gold' && (
                  <div className="mt-1 space-y-0.5">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-profit/15 text-profit text-xs font-bold">
                      1 MONTH FREE
                    </span>
                    <p className="text-[10px] text-muted-foreground">Rebilled in 13 months</p>
                  </div>
                )}
                {billingCycle === 'yearly' && tier === 'platinum' && (
                  <div className="mt-1 space-y-0.5">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-profit/15 text-profit text-xs font-bold">
                      2 MONTHS FREE
                    </span>
                    <p className="text-[10px] text-muted-foreground">Rebilled in 14 months</p>
                  </div>
                )}
              </div>

              {/* Features */}
              <div className="flex-1 space-y-2 mb-4">
                {TIER_FEATURES[tier].map((feat) => (
                  <div key={feat} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-profit shrink-0 mt-0.5" />
                    <span className="text-foreground">{feat}</span>
                  </div>
                ))}
              </div>

              {/* Subscribe button bottom */}
              <Button
                className="w-full bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-white shadow-lg shadow-amber-500/25 border-0 font-semibold"
                disabled={isCurrentTier}
                onClick={() => handleSubscribe(tier)}
              >
                <Crown className="w-4 h-4 mr-1" />
                {isCurrentTier ? 'Current Plan' : 'Subscribe Now'}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default SubscribeNowPage;
