import { useState } from "react";
import { Check, ChevronRight, Lock, ArrowLeft } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface AccountSetupWizardProps {
  onComplete: (name: string, initialCapital: number) => Promise<void>;
  onCancel: () => void;
}

const STEPS = [
  { label: "Name Account", description: "Name your account" },
  { label: "Set Capital", description: "Set your starting account balance" },
  { label: "All Set!", description: "Your account is ready to go" },
];

const EMOJI_OPTIONS = ["📈", "💰", "🪙", "💹", "📊", "💎", "🚀", "🏦", "💵", "🔥"];

const AccountSetupWizard = ({ onComplete, onCancel }: AccountSetupWizardProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [platformName, setPlatformName] = useState("");
  const [capitalInput, setCapitalInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const progress = ((currentStep + 1) / STEPS.length) * 100;

  const handleNext = async () => {
    if (currentStep === 0) {
      if (!platformName.trim()) return;
      setCurrentStep(1);
    } else if (currentStep === 1) {
      const val = parseFloat(capitalInput);
      if (isNaN(val) || val <= 0) return;
      setIsSubmitting(true);
      await onComplete(platformName.trim(), val);
      setIsSubmitting(false);
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    if (currentStep === 1) setCurrentStep(0);
    else if (currentStep === 0) onCancel();
  };

  return (
    <div className="bg-card border border-primary/20 rounded-lg overflow-hidden glow-primary max-w-lg">
      {/* Progress bar */}
      <div className="px-6 pt-5 pb-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-foreground text-sm">Set Up Trading Account</h3>
          <span className="text-xs text-muted-foreground">
            Step {currentStep + 1} of {STEPS.length}
          </span>
        </div>
        <Progress value={progress} className="h-1.5" />
      </div>

      {/* Step indicators */}
      <div className="px-6 pb-4 flex items-center gap-2">
        {STEPS.map((step, i) => (
          <div key={i} className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                i < currentStep
                  ? "bg-profit/20 text-profit border border-profit/30"
                  : i === currentStep
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground border border-border"
              }`}
            >
              {i < currentStep ? <Check className="w-3.5 h-3.5" /> : i + 1}
            </div>
            <span
              className={`text-xs hidden sm:inline ${
                i === currentStep ? "text-foreground font-medium" : "text-muted-foreground"
              }`}
            >
              {step.label}
            </span>
            {i < STEPS.length - 1 && (
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
            )}
          </div>
        ))}
      </div>

      {/* Step content */}
      <div className="px-6 pb-6">
        {currentStep === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{STEPS[0].description}</p>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Account Name</label>
              <input
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleNext()}
                placeholder="e.g. Tasty Trade, Kraken, Interactive Brokers..."
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Add an emoji (optional)</label>
              <div className="flex flex-wrap gap-2">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      if (!platformName.includes(emoji)) {
                        setPlatformName((prev) => `${emoji} ${prev}`.trim());
                      }
                    }}
                    className="w-9 h-9 rounded-lg bg-muted border border-border hover:border-primary/50 hover:bg-accent flex items-center justify-center text-lg transition-all"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {currentStep === 1 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{STEPS[1].description}</p>
            <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-lg border border-border mb-1">
              <span className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-sm font-medium text-foreground">{platformName}</span>
            </div>
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Starting Balance ($)</label>
              <input
                type="number"
                value={capitalInput}
                onChange={(e) => setCapitalInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleNext()}
                placeholder="10000"
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground font-mono text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                autoFocus
              />
            </div>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-3 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-profit/10 border border-profit/20 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6 text-profit" />
            </div>
            <div>
              <p className="text-foreground font-semibold">Account Created!</p>
              <p className="text-sm text-muted-foreground mt-1">
                <span className="font-medium text-foreground">{platformName}</span> is ready with{" "}
                <span className="font-mono text-foreground">
                  ${parseFloat(capitalInput).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>{" "}
                starting capital.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              You can manage capital deposits & withdrawals in the Capital Management section below.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 mt-4">
          {currentStep < 2 && (
            <button
              onClick={handleBack}
              className="flex items-center gap-1.5 px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {currentStep === 0 ? "Cancel" : "Back"}
            </button>
          )}
          {currentStep < 2 ? (
            <button
              onClick={handleNext}
              disabled={
                isSubmitting ||
                (currentStep === 0 && !platformName.trim()) ||
                (currentStep === 1 && (!capitalInput || parseFloat(capitalInput) <= 0))
              }
              className="flex-1 flex items-center justify-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                "Creating..."
              ) : currentStep === 1 ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Create & Lock
                </>
              ) : (
                <>
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          ) : (
            <button
              onClick={() => {
                setPlatformName("");
                setCapitalInput("");
                setCurrentStep(0);
              }}
              className="flex-1 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AccountSetupWizard;
