import { useState, useEffect, useRef } from "react";
import { Crown, Sparkles, Shield, Zap, TrendingUp, Target, Loader2, Check } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  TIER_PRICING, TIER_FEATURES, TIER_BG_COLORS, TIER_LABELS,
  type SubscriptionTier,
} from "@/lib/tierConfig";

const PAYPAL_CLIENT_ID = "ARGEvhs7TEMDbR81RJ0RhHwA4zAiFnKhIH_daaQ4e9APbcncmZEnX31NK5hy-o19XGNmiXy4vv7e";

type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

const CYCLE_LABELS: Record<BillingCycle, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly (10% off)',
  yearly: 'Yearly (20% off)',
};

const TIER_ICONS: Record<Exclude<SubscriptionTier, 'free'>, typeof Crown> = {
  bronze: Shield,
  silver: Zap,
  gold: TrendingUp,
  platinum: Crown,
};

interface PremiumUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lockedLabel?: string;
  requiredTier?: string;
}

const PremiumUpgradeDialog = ({ open, onOpenChange, lockedLabel, requiredTier }: PremiumUpgradeDialogProps) => {
  const [selectedTier, setSelectedTier] = useState<Exclude<SubscriptionTier, 'free'> | null>(null);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [showPaypal, setShowPaypal] = useState(false);
  const [loading, setLoading] = useState(false);
  const paypalContainerRef = useRef<HTMLDivElement>(null);
  const paypalRendered = useRef(false);

  // Auto-select the required tier if provided
  useEffect(() => {
    if (requiredTier && open) {
      const tier = requiredTier.toLowerCase() as Exclude<SubscriptionTier, 'free'>;
      if (['bronze', 'silver', 'gold', 'platinum'].includes(tier)) {
        setSelectedTier(tier);
      }
    }
  }, [requiredTier, open]);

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

  useEffect(() => {
    if (!open) {
      setSelectedTier(null);
      setShowPaypal(false);
      setLoading(false);
      setBillingCycle('monthly');
      paypalRendered.current = false;
    }
  }, [open]);

  const tiers: Exclude<SubscriptionTier, 'free'>[] = ['bronze', 'silver', 'gold', 'platinum'];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto border-none bg-gradient-to-br from-background via-background to-accent/30 shadow-2xl">
        <DialogHeader className="items-center text-center space-y-2 pt-2">
          <div className="mx-auto w-14 h-14 rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25">
            <Crown className="w-7 h-7 text-white" />
          </div>
          <DialogTitle className="text-xl font-bold tracking-tight">
            Choose Your Plan
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm max-w-sm mx-auto">
            {lockedLabel
              ? <><span className="font-semibold text-foreground">{lockedLabel}</span> requires a {requiredTier || 'paid'} plan.</>
              : "Unlock powerful trading tools and features."}
          </DialogDescription>
        </DialogHeader>

        {!showPaypal ? (
          <>
            {/* Billing cycle toggle */}
            <div className="flex items-center justify-center gap-1 p-1 bg-muted/50 rounded-lg mx-auto w-fit">
              {(['monthly', 'quarterly', 'yearly'] as BillingCycle[]).map((cycle) => (
                <button
                  key={cycle}
                  onClick={() => setBillingCycle(cycle)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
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
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 py-2">
              {tiers.map((tier) => {
                const Icon = TIER_ICONS[tier];
                const price = TIER_PRICING[tier][billingCycle];
                const isSelected = selectedTier === tier;

                return (
                  <button
                    key={tier}
                    onClick={() => setSelectedTier(tier)}
                    className={cn(
                      "relative flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all text-left",
                      isSelected
                        ? "border-primary bg-primary/5 shadow-lg scale-[1.02]"
                        : "border-border/50 bg-card hover:border-primary/30 hover:bg-accent/30"
                    )}
                  >
                    <div className={cn("w-9 h-9 rounded-lg bg-gradient-to-br flex items-center justify-center", TIER_BG_COLORS[tier])}>
                      <Icon className="w-4.5 h-4.5 text-white" />
                    </div>
                    <span className="text-sm font-bold text-foreground">{TIER_LABELS[tier]}</span>
                    <div className="text-center">
                      <span className="text-lg font-bold text-foreground">${price.toFixed(2)}</span>
                      <span className="text-[10px] text-muted-foreground block">
                        /{billingCycle === 'monthly' ? 'mo' : billingCycle === 'quarterly' ? '3mo' : 'yr'}
                      </span>
                      {billingCycle === 'yearly' && tier === 'platinum' && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded-full bg-profit/15 text-profit text-[9px] font-bold">
                          2 MONTHS FREE
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <Check className="w-3 h-3 text-primary-foreground" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Features list for selected tier */}
            {selectedTier && (
              <div className="space-y-1.5 px-1">
                <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  {TIER_LABELS[selectedTier]} includes:
                </h4>
                {TIER_FEATURES[selectedTier].map((feat) => (
                  <div key={feat} className="flex items-center gap-2 text-sm">
                    <Check className="w-3.5 h-3.5 text-profit shrink-0" />
                    <span className="text-foreground">{feat}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-2 pb-1">
              <Button
                className="w-full h-11 text-sm font-semibold bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-white shadow-lg shadow-amber-500/25 border-0"
                disabled={!selectedTier}
                onClick={() => setShowPaypal(true)}
              >
                <Crown className="w-4 h-4 mr-2" />
                {selectedTier ? `Upgrade to ${TIER_LABELS[selectedTier]}` : 'Select a plan'}
              </Button>
              <Button variant="ghost" className="w-full text-muted-foreground text-xs" onClick={() => onOpenChange(false)}>
                Maybe later
              </Button>
            </div>
          </>
        ) : (
          <div className="py-4 space-y-4">
            <p className="text-sm text-center text-muted-foreground">
              Complete your <strong>{TIER_LABELS[selectedTier!]}</strong> ({CYCLE_LABELS[billingCycle]}) payment securely with PayPal
            </p>
            {loading && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                <span className="ml-2 text-sm text-muted-foreground">Processing...</span>
              </div>
            )}
            <div ref={paypalContainerRef} className="min-h-[150px]" />
            <Button variant="ghost" className="w-full text-muted-foreground text-sm" onClick={() => { setShowPaypal(false); paypalRendered.current = false; }}>
              ← Back
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PremiumUpgradeDialog;
