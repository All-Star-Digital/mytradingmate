import { Crown, Sparkles, Shield, Zap, TrendingUp, Target } from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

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

const PremiumUpgradeDialog = ({ open, onOpenChange, lockedLabel }: PremiumUpgradeDialogProps) => (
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
        <Button
          className="w-full h-12 text-base font-semibold bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-400 hover:to-amber-500 text-white shadow-lg shadow-amber-500/25 border-0"
          onClick={() => {
            // Future: integrate Stripe or redirect to upgrade flow
            window.open("mailto:support@mytradingmate.com?subject=Premium%20Upgrade%20Request", "_blank");
            onOpenChange(false);
          }}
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
    </DialogContent>
  </Dialog>
);

export default PremiumUpgradeDialog;
