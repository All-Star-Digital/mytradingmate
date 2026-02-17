import { useState } from "react";
import { Check, ChevronRight, Lock, ArrowLeft, Sun, Moon, Share2, Mail, Eye, Pencil, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useTheme } from "next-themes";

export interface AccountSetupData {
  name: string;
  initialCapital: number;
  tradingPlatform: string;
  accountPurpose: string;
  bubbleColor: string;
  currency: string;
}

interface AccountSetupWizardProps {
  onComplete: (data: AccountSetupData) => Promise<void>;
  onCancel: () => void;
  activeAccountId?: string | null;
}

const STEPS = [
  { label: "Name Account", description: "Name your account" },
  { label: "Purpose", description: "What will you use this account for?" },
  { label: "Set Capital", description: "Set your starting account balance" },
  { label: "All Set!", description: "Your account is ready to go" },
];

const EMOJI_OPTIONS = ["📈", "💰", "🪙", "💹", "📊", "💎", "🚀", "🏦", "💵", "🔥"];

const BUBBLE_COLORS = [
  { name: "Default", value: "" },
  { name: "Blue", value: "210 100% 50%" },
  { name: "Purple", value: "270 70% 55%" },
  { name: "Green", value: "142 70% 45%" },
  { name: "Orange", value: "25 95% 55%" },
  { name: "Pink", value: "330 80% 60%" },
  { name: "Red", value: "0 80% 55%" },
  { name: "Teal", value: "180 70% 45%" },
  { name: "Gold", value: "45 90% 50%" },
];

const PURPOSE_OPTIONS = [
  { label: "Buy & Hold", emoji: "🏦" },
  { label: "Actively Trade", emoji: "⚡" },
  { label: "Day Trading", emoji: "📈" },
  { label: "Swing Trading", emoji: "🔄" },
  { label: "Options", emoji: "📊" },
  { label: "Crypto", emoji: "🪙" },
  { label: "Long-Term Investing", emoji: "💎" },
  { label: "Paper Trading", emoji: "📝" },
  { label: "Retirement / Super", emoji: "🏖️" },
  { label: "Other", emoji: "🔧" },
];

const DEFAULT_CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CHF", symbol: "Fr", name: "Swiss Franc" },
  { code: "NZD", symbol: "NZ$", name: "New Zealand Dollar" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
  { code: "HKD", symbol: "HK$", name: "Hong Kong Dollar" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "BRL", symbol: "R$", name: "Brazilian Real" },
  { code: "ZAR", symbol: "R", name: "South African Rand" },
  { code: "KRW", symbol: "₩", name: "South Korean Won" },
  { code: "MXN", symbol: "Mex$", name: "Mexican Peso" },
];

const AccountSetupWizard = ({ onComplete, onCancel, activeAccountId }: AccountSetupWizardProps) => {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [platformName, setPlatformName] = useState("");
  const [tradingPlatform, setTradingPlatform] = useState("");
  const [accountPurposes, setAccountPurposes] = useState<string[]>([]);
  const [bubbleColor, setBubbleColor] = useState("");
  const [capitalInput, setCapitalInput] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [customCurrencies, setCustomCurrencies] = useState<{ code: string; symbol: string; name: string }[]>([]);
  const [showAddCurrency, setShowAddCurrency] = useState(false);
  const [newCurrencyCode, setNewCurrencyCode] = useState("");
  const [newCurrencySymbol, setNewCurrencySymbol] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [capitalDate, setCapitalDate] = useState<Date>(new Date());
  const [shareEmail, setShareEmail] = useState("");
  const [sharePermission, setSharePermission] = useState<"view" | "edit">("view");
  const [shareLoading, setShareLoading] = useState(false);
  const [sharedWith, setSharedWith] = useState<string[]>([]);
  const { theme, setTheme } = useTheme();

  const allCurrencies = [...DEFAULT_CURRENCIES, ...customCurrencies];
  const selectedCurrency = allCurrencies.find((c) => c.code === currency) || DEFAULT_CURRENCIES[0];

  const progress = ((currentStep + 1) / STEPS.length) * 100;

  const handleNext = async () => {
    if (currentStep === 0) {
      if (!platformName.trim()) return;
      setCurrentStep(1);
    } else if (currentStep === 1) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      const val = parseFloat(capitalInput);
      if (isNaN(val) || val <= 0) return;
      setIsSubmitting(true);
      await onComplete({
        name: platformName.trim(),
        initialCapital: val,
        tradingPlatform: tradingPlatform.trim(),
        accountPurpose: accountPurposes.join(", "),
        bubbleColor,
        currency,
      });
      setIsSubmitting(false);
      setCurrentStep(3);
    }
  };

  const handleBack = () => {
    if (currentStep === 0) onCancel();
    else if (currentStep > 0 && currentStep < 3) setCurrentStep(currentStep - 1);
  };

  return (
    <div className="bg-card border border-primary/20 rounded-lg overflow-hidden glow-primary max-w-lg">
      {/* Progress bar */}
      <div className="px-6 pt-5 pb-3">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-semibold text-foreground text-sm">Set Up Trading Account</h3>
          <div className="flex items-center gap-3">
            {/* Theme toggle */}
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-1.5 rounded-lg bg-muted border border-border hover:bg-accent transition-colors"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5 text-muted-foreground" /> : <Moon className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
            <span className="text-xs text-muted-foreground">
              Step {currentStep + 1} of {STEPS.length}
            </span>
          </div>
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

            {/* Account Name */}
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Account Name</label>
              <input
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleNext()}
                placeholder="e.g. Nikkii's Crypto, Main Portfolio..."
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                autoFocus
              />
            </div>

            {/* Emojis */}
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

            {/* Trading Platform (optional) */}
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Trading Platform <span className="text-muted-foreground/60">(optional)</span></label>
              <input
                value={tradingPlatform}
                onChange={(e) => setTradingPlatform(e.target.value)}
                placeholder="e.g. Binance, Interactive Brokers, TD Ameritrade..."
                className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>

            {/* Bubble Colour */}
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Bubble Colour</label>
              <div className="flex flex-wrap gap-2">
                {BUBBLE_COLORS.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setBubbleColor(c.value)}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${
                      bubbleColor === c.value ? "border-foreground scale-110" : "border-border hover:border-muted-foreground"
                    }`}
                    style={{ backgroundColor: c.value ? `hsl(${c.value})` : 'hsl(var(--primary))' }}
                    title={c.name}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {currentStep === 1 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{STEPS[1].description}</p>
            <div className="grid grid-cols-2 gap-2">
              {PURPOSE_OPTIONS.map((purpose) => (
                <button
                  key={purpose.label}
                  type="button"
                  onClick={() => setAccountPurposes((prev) =>
                    prev.includes(purpose.label)
                      ? prev.filter((p) => p !== purpose.label)
                      : [...prev, purpose.label]
                  )}
                  className={`flex items-center gap-2.5 px-4 py-3 rounded-lg text-sm font-medium transition-all border text-left ${
                    accountPurposes.includes(purpose.label)
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                  }`}
                >
                  <span className="text-lg">{purpose.emoji}</span>
                  {purpose.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground text-center">Select one or more, or skip to continue</p>
          </div>
        )}

        {currentStep === 2 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{STEPS[2].description}</p>
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg border mb-1"
              style={bubbleColor ? {
                backgroundColor: `hsl(${bubbleColor} / 0.1)`,
                borderColor: `hsl(${bubbleColor} / 0.3)`,
              } : undefined}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: bubbleColor ? `hsl(${bubbleColor})` : 'hsl(var(--primary))' }}
              />
              <span className="text-sm font-medium text-foreground">{platformName}</span>
              {tradingPlatform && <span className="text-xs text-muted-foreground ml-auto">{tradingPlatform}</span>}
            </div>

            {/* Currency Selector */}
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Account Currency</label>
              <div className="flex flex-wrap gap-2">
                {allCurrencies.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCurrency(c.code)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                      currency === c.code
                        ? "bg-primary/10 border-primary/30 text-primary"
                        : "bg-muted border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                    }`}
                  >
                    {c.symbol} {c.code}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowAddCurrency(!showAddCurrency)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all border border-dashed border-border text-muted-foreground hover:text-foreground hover:border-primary/20"
                >
                  + Add
                </button>
              </div>
              {showAddCurrency && (
                <div className="flex items-center gap-2 mt-2">
                  <input
                    value={newCurrencyCode}
                    onChange={(e) => setNewCurrencyCode(e.target.value.toUpperCase())}
                    placeholder="Code (e.g. THB)"
                    maxLength={5}
                    className="w-28 bg-muted border border-border rounded-lg px-3 py-1.5 text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                  <input
                    value={newCurrencySymbol}
                    onChange={(e) => setNewCurrencySymbol(e.target.value)}
                    placeholder="Symbol (e.g. ฿)"
                    maxLength={4}
                    className="w-24 bg-muted border border-border rounded-lg px-3 py-1.5 text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newCurrencyCode.trim() && !allCurrencies.find((c) => c.code === newCurrencyCode.trim())) {
                        const newC = { code: newCurrencyCode.trim(), symbol: newCurrencySymbol.trim() || newCurrencyCode.trim(), name: newCurrencyCode.trim() };
                        setCustomCurrencies((prev) => [...prev, newC]);
                        setCurrency(newC.code);
                        setNewCurrencyCode("");
                        setNewCurrencySymbol("");
                        setShowAddCurrency(false);
                      }
                    }}
                    disabled={!newCurrencyCode.trim()}
                    className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs text-muted-foreground block mb-1">Starting Balance ({selectedCurrency.symbol})</label>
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

            {/* Capital Date */}
            <div>
              <label className="text-xs text-muted-foreground block mb-1">Date of Capital Added</label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal bg-muted border-border",
                      !capitalDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {capitalDate ? format(capitalDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={capitalDate}
                    onSelect={(date) => date && setCapitalDate(date)}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        )}

        {currentStep === 3 && (
          <div className="space-y-4 py-4">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-profit/10 border border-profit/20 flex items-center justify-center mx-auto">
                <Check className="w-6 h-6 text-profit" />
              </div>
              <p className="text-foreground font-semibold">Account Created!</p>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{platformName}</span> is ready with{" "}
                <span className="font-mono text-foreground">
                  {selectedCurrency.symbol}{parseFloat(capitalInput).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span> ({currency})
              </p>
            </div>

            {/* Share section */}
            <div className="border border-border rounded-lg p-3 space-y-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-primary" />
                <span className="text-xs font-medium text-foreground">Share this account (optional)</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={shareEmail}
                  onChange={e => setShareEmail(e.target.value)}
                  placeholder="trader@example.com"
                  className="flex-1 bg-muted border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSharePermission("view")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    sharePermission === "view"
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-muted border-border text-muted-foreground"
                  }`}
                >
                  <Eye className="w-3 h-3" /> View
                </button>
                <button
                  type="button"
                  onClick={() => setSharePermission("edit")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    sharePermission === "edit"
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-muted border-border text-muted-foreground"
                  }`}
                >
                  <Pencil className="w-3 h-3" /> Editor
                </button>
                <button
                  type="button"
                  disabled={shareLoading || !shareEmail.trim() || !activeAccountId}
                  onClick={async () => {
                    if (!user || !activeAccountId || !shareEmail.trim()) return;
                    const trimmed = shareEmail.trim().toLowerCase();
                    if (trimmed === user.email?.toLowerCase()) {
                      toast.error("You can't share with yourself");
                      return;
                    }
                    setShareLoading(true);
                    const { error } = await supabase.from("account_shares").insert({
                      account_id: activeAccountId,
                      owner_id: user.id,
                      shared_with_email: trimmed,
                      permission: sharePermission,
                      status: "pending",
                      account_name: platformName,
                    } as never);
                    if (error) {
                      toast.error("Failed to share");
                    } else {
                      toast.success(`Shared with ${trimmed}`);
                      setSharedWith(prev => [...prev, trimmed]);
                      setShareEmail("");
                    }
                    setShareLoading(false);
                  }}
                  className="ml-auto px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1"
                >
                  <Mail className="w-3 h-3" />
                  {shareLoading ? "..." : "Invite"}
                </button>
              </div>
              {sharedWith.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {sharedWith.map(email => (
                    <span key={email} className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                      ✓ {email}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground text-center">
              You can manage capital deposits & withdrawals in the Capital Management section.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2 mt-4">
          {currentStep < 3 && (
            <button
              onClick={handleBack}
              className="flex items-center gap-1.5 px-4 py-2 bg-muted text-muted-foreground rounded-lg text-sm font-medium hover:text-foreground transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {currentStep === 0 ? "Cancel" : "Back"}
            </button>
          )}
          {currentStep < 3 ? (
            <button
              onClick={handleNext}
              disabled={
                isSubmitting ||
                (currentStep === 0 && !platformName.trim()) ||
                (currentStep === 2 && (!capitalInput || parseFloat(capitalInput) <= 0))
              }
              className="flex-1 flex items-center justify-center gap-1.5 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                "Creating..."
              ) : currentStep === 2 ? (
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
                setTradingPlatform("");
                setAccountPurposes([]);
                setBubbleColor("");
                setCurrency("USD");
                setCustomCurrencies([]);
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
