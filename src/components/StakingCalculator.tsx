import { useState, useMemo } from "react";
import { ChevronDown, ChevronRight, Percent } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import calcStakingImg from "@/assets/calc-staking.jpg";

const TIME_PERIODS = [
  { value: "days", label: "Days" },
  { value: "weeks", label: "Weeks" },
  { value: "months", label: "Months" },
  { value: "years", label: "Years" },
];

const COMPOUND_OPTIONS = [
  { value: "none", label: "No Compounding" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

const toDays = (amount: number, unit: string): number => {
  switch (unit) {
    case "weeks": return amount * 7;
    case "months": return amount * 30.44;
    case "years": return amount * 365.25;
    default: return amount;
  }
};

const StakingCalculator = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [amountStaked, setAmountStaked] = useState("");
  const [apr, setApr] = useState("5");
  const [timePeriod, setTimePeriod] = useState("12");
  const [timeUnit, setTimeUnit] = useState("months");
  const [compounding, setCompounding] = useState("none");

  const results = useMemo(() => {
    const principal = parseFloat(amountStaked) || 0;
    const annualRate = (parseFloat(apr) || 0) / 100;
    const periodVal = parseFloat(timePeriod) || 0;
    if (principal <= 0 || annualRate <= 0 || periodVal <= 0) return null;

    const totalDays = toDays(periodVal, timeUnit);
    const years = totalDays / 365.25;

    let finalValue: number;
    if (compounding === "none") {
      finalValue = principal * (1 + annualRate * years);
    } else {
      let n: number;
      switch (compounding) {
        case "daily": n = 365; break;
        case "weekly": n = 52; break;
        case "monthly": n = 12; break;
        default: n = 1;
      }
      finalValue = principal * Math.pow(1 + annualRate / n, n * years);
    }

    const totalReturns = finalValue - principal;
    const dailyReturns = totalReturns / totalDays;
    const monthlyReturns = totalReturns / (totalDays / 30.44);

    return { finalValue, totalReturns, dailyReturns, monthlyReturns, totalDays };
  }, [amountStaked, apr, timePeriod, timeUnit, compounding]);

  return (
    <div className="space-y-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-card border border-border rounded-lg px-5 py-4 hover:border-primary/40 transition-colors group overflow-hidden"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <img src={calcStakingImg} alt="" className="w-12 h-12 rounded-lg object-cover shrink-0" />
          <div className="text-left">
            <h3 className="font-semibold text-foreground">🥩 Staking Calculator</h3>
            <p className="text-muted-foreground text-xs mt-0.5">Estimate future returns based on APR, amount, and time period</p>
          </div>
        </div>
        {isOpen ? <ChevronDown className="w-5 h-5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-5 h-5 text-muted-foreground shrink-0" />}
      </button>

      {isOpen && (
        <div className="bg-card border border-border rounded-lg p-5 space-y-5">
          {/* Amount Staked */}
          <div className="space-y-2">
            <Label>Amount Staked ($)</Label>
            <Input
              type="number"
              value={amountStaked}
              onChange={(e) => setAmountStaked(e.target.value)}
              placeholder="1000"
            />
          </div>

          {/* APR with slider */}
          <div className="space-y-2">
            <Label>Annual Percentage Rate (APR %)</Label>
            <div className="flex items-center gap-3">
              <Input
                type="number"
                value={apr}
                onChange={(e) => setApr(e.target.value)}
                placeholder="5"
                className="w-24"
              />
              <Slider
                value={[parseFloat(apr) || 0]}
                onValueChange={(v) => setApr(v[0].toString())}
                min={0}
                max={100}
                step={0.5}
                className="flex-1"
              />
            </div>
          </div>

          {/* Time Period */}
          <div className="space-y-2">
            <Label>Staking Duration</Label>
            <div className="flex gap-2">
              <Input
                type="number"
                value={timePeriod}
                onChange={(e) => setTimePeriod(e.target.value)}
                placeholder="12"
                className="w-24"
              />
              <Select value={timeUnit} onValueChange={setTimeUnit}>
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_PERIODS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Compounding */}
          <div className="space-y-2">
            <Label>Compounding Frequency</Label>
            <Select value={compounding} onValueChange={setCompounding}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COMPOUND_OPTIONS.map((c) => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Results */}
          {results && (
            <div className="border-t border-border pt-4 space-y-3">
              <h4 className="font-semibold text-foreground text-sm">📊 Estimated Returns</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Total Value</p>
                  <p className="text-xl font-bold font-mono text-foreground">
                    ${results.finalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Total Returns</p>
                  <p className="text-xl font-bold font-mono text-profit">
                    +${results.totalReturns.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Daily Earnings</p>
                  <p className="text-lg font-bold font-mono text-foreground">
                    ${results.dailyReturns.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-xs text-muted-foreground mb-1">Monthly Earnings</p>
                  <p className="text-lg font-bold font-mono text-foreground">
                    ${results.monthlyReturns.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
              <div className="bg-muted/30 rounded-lg p-3 text-xs text-muted-foreground">
                Based on {parseFloat(apr)}% APR over {timePeriod} {timeUnit}
                {compounding !== "none" && ` with ${compounding} compounding`}
                {" "}({Math.round(results.totalDays)} days)
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StakingCalculator;
