import { useState, useEffect, useRef } from "react";
import { Crown, Sparkles, Shield, Zap, TrendingUp, Target, Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const PAYPAL_CLIENT_ID = "ARGEvhs7TEMDbR81RJ0RhHwA4zAiFnKhIH_daaQ4e9APbcncmxkcmZEnX31NK5hy-o19XGNmiXy4vv7e";

const features = [
  { icon: TrendingUp, label: "Advanced Trade Journal & Analytics" },
  { icon: Target, label: "Fire Me Up Goals & Health Goals" },
  { icon: Zap, label: "DCA Calculator & All Calculators" },
  { icon: Shield, label: "Budget Tools & Debt Snowball" },
  { icon: Sparkles, label: "Custom Strategies & Full Access" },
];

interface PremiumUpgradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lockedLabel?: string;
}

const PremiumUpgradeDialog = ({ open, onOpenChange, lockedLabel }: PremiumUpgradeDialogProps) => {
  const [showPaypal, setShowPaypal] = useState(false);
  const [loading, setLoading] = useState(false);
  const paypalContainerRef = useRef<HTMLDivElement>(null);
  const paypalRendered = useRef(false);

  useEffect(() => {
    if (!showPaypal) {
      paypalRendered.current = false;
      return;
    }

    // Load PayPal SDK
    const existingScript = document.querySelector(`script[src*="paypal.com/sdk/js"]`);
    
    const renderButtons = () => {
      if (paypalRendered.current || !paypalContainerRef.current) return;
      paypalRendered.current = true;
      
      const paypal = (window as any).paypal;
      if (!paypal) return;

      paypalContainerRef.current.innerHTML = "";

      paypal.Buttons({
        style: {
          layout: "vertical",
          color: "gold",
          shape: "rect",
          label: "pay",
          height: 45,
        },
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
                body: JSON.stringify({ action: "create" }),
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
                body: JSON.stringify({ action: "capture", orderId: data.orderID }),
              }
            );
            const result = await res.json();
            if (result.success) {
              toast.success("🎉 Welcome to Premium! Refreshing...");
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
  }, [showPaypal]);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setShowPaypal(false);
      setLoading(false);
      paypalRendered.current = false;
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border-none bg-gradient-to-br from-background via-background to-accent/30 shadow-2xl">
        <DialogHeader className="items-center text-center space-y-3 pt-2">
          <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-yellow-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/25">
            <Crown className="w-8 h-8 text-white" />
          </div>
          <DialogTitle className="text-2xl font-bold tracking-tight">
            Unlock Premium
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm max-w-xs mx-auto">
            {lockedLabel
              ? <><span className="font-semibold text-foreground">{lockedLabel}</span> is a premium feature.</>
              : "Upgrade to access all features."}
            {" "}Get the full power of MyTradingMate.
          </DialogDescription>
        </DialogHeader>

        {!showPaypal ? (
          <>
            <div className="space-y-2 py-4">
              {features.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-3 rounded-lg px-3 py-2.5 bg-muted/50">
                  <div className="w-8 h-8 rounded-md bg-gradient-to-br from-yellow-400/20 to-amber-600/20 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-amber-500" />
                  </div>
                  <span className="text-sm font-medium text-foreground">{label}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pb-2">
              <div className="text-center mb-2">
                <span className="text-2xl font-bold text-foreground">$9.99</span>
                <span className="text-muted-foreground text-sm"> / one-time</span>
              </div>
              <Button
                className="w-full h-12 text-base font-semibold bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-white shadow-lg shadow-amber-500/25 border-0"
                onClick={() => setShowPaypal(true)}
              >
                <Crown className="w-5 h-5 mr-2" />
                Upgrade to Premium
              </Button>
              <Button
                variant="ghost"
                className="w-full text-muted-foreground text-sm"
                onClick={() => onOpenChange(false)}
              >
                Maybe later
              </Button>
            </div>
          </>
        ) : (
          <div className="py-4 space-y-4">
            <p className="text-sm text-center text-muted-foreground">
              Complete your payment securely with PayPal
            </p>
            {loading && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
                <span className="ml-2 text-sm text-muted-foreground">Processing...</span>
              </div>
            )}
            <div ref={paypalContainerRef} className="min-h-[150px]" />
            <Button
              variant="ghost"
              className="w-full text-muted-foreground text-sm"
              onClick={() => setShowPaypal(false)}
            >
              ← Back
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PremiumUpgradeDialog;
