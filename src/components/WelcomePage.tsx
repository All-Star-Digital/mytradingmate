import { useState } from "react";
import { UserCircle, Briefcase, ChevronRight, Rocket, X, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";

interface WelcomePageProps {
  onGoToAccountManagement: () => void;
  onSkip: () => void;
  hasProfile: boolean;
  hasAccounts: boolean;
}

const WelcomePage = ({ onGoToAccountManagement, onSkip, hasProfile, hasAccounts }: WelcomePageProps) => {
  const steps = [
    {
      number: 1,
      title: "Create Your Profile",
      description: "Head to Account Management and set up your profile — your name, preferred currency, and settings.",
      icon: UserCircle,
      completed: hasProfile,
    },
    {
      number: 2,
      title: "Set Up Your First Account",
      description: "Create your first trading account. We recommend starting with a Demo or Paper Trading account to explore risk-free!",
      icon: Briefcase,
      completed: hasAccounts,
      tip: "💡 Tip: A Demo account lets you practise without risking real capital.",
    },
  ];

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Rocket className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">
            Welcome to My Trading Mate
          </h1>
          <p className="text-muted-foreground text-base max-w-md mx-auto">
            Let's get you set up in two quick steps so you can start tracking your trades.
          </p>
        </div>

        {/* Steps */}
        <div className="space-y-4">
          {steps.map((step) => (
            <div
              key={step.number}
              className={`relative rounded-xl border p-5 transition-all ${
                step.completed
                  ? "border-primary/40 bg-primary/5"
                  : "border-border bg-card hover:border-primary/30"
              }`}
            >
              <div className="flex gap-4">
                <div
                  className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold ${
                    step.completed
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {step.completed ? "✓" : step.number}
                </div>
                <div className="flex-1 space-y-1.5">
                  <h3 className="font-semibold text-foreground text-lg">{step.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>
                  {step.tip && (
                    <div className="flex items-start gap-2 mt-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
                      <Lightbulb className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      <p className="text-xs text-amber-600 dark:text-amber-400">{step.tip}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="space-y-3">
          <Button
            onClick={onGoToAccountManagement}
            className="w-full h-12 text-base font-semibold gap-2"
            size="lg"
          >
            Go to Account Management
            <ChevronRight className="w-5 h-5" />
          </Button>
          <button
            onClick={onSkip}
            className="w-full text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
          >
            Skip for now — I'll set up later
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomePage;
