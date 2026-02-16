import { useState, useEffect, useCallback } from "react";
import { ArrowRightLeft, RefreshCw, ArrowDown, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const POPULAR_CURRENCIES = [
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
  { code: "SEK", symbol: "kr", name: "Swedish Krona" },
  { code: "NOK", symbol: "kr", name: "Norwegian Krone" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  { code: "THB", symbol: "฿", name: "Thai Baht" },
  { code: "PHP", symbol: "₱", name: "Philippine Peso" },
];

export const fetchRate = async (from: string, to: string, date?: Date): Promise<number | null> => {
  try {
    const endpoint = date
      ? `https://api.frankfurter.app/${format(date, "yyyy-MM-dd")}?from=${from}&to=${to}`
      : `https://api.frankfurter.app/latest?from=${from}&to=${to}`;
    const res = await fetch(endpoint);
    if (!res.ok) return null;
    const data = await res.json();
    return data.rates?.[to] ?? null;
  } catch {
    return null;
  }
};

interface CurrencyConverterProps {
  defaultFrom?: string;
  defaultTo?: string;
}

const CurrencyConverter = ({ defaultFrom = "AUD", defaultTo = "USD" }: CurrencyConverterProps) => {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [amount, setAmount] = useState("1");
  const [rate, setRate] = useState<number | null>(null);
  const [manualRate, setManualRate] = useState("");
  const [useManual, setUseManual] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);

  const effectiveRate = useManual && manualRate ? parseFloat(manualRate) : rate;
  const result = effectiveRate && amount ? parseFloat(amount) * effectiveRate : null;

  const loadRate = useCallback(async () => {
    if (from === to) { setRate(1); return; }
    setLoading(true);
    const r = await fetchRate(from, to, selectedDate);
    setRate(r);
    setLastUpdated(new Date());
    setLoading(false);
  }, [from, to, selectedDate]);

  useEffect(() => { loadRate(); }, [loadRate]);

  const swap = () => {
    setFrom(to);
    setTo(from);
    setManualRate("");
  };

  const inputClass = "w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all";
  const selectClass = `${inputClass} [&>option]:bg-card [&>option]:text-foreground`;

  const fromCurrency = POPULAR_CURRENCIES.find((c) => c.code === from);
  const toCurrency = POPULAR_CURRENCIES.find((c) => c.code === to);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
          💱 Currency Converter
        </h2>
        <p className="text-sm text-muted-foreground mt-1">Convert between currencies with live or manual rates</p>
      </div>

      <div className="bg-card border border-border rounded-xl p-5 space-y-4 max-w-lg">
        {/* Amount */}
        <div>
          <label className="text-sm text-muted-foreground block mb-1.5">Amount</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="1.00"
            className={`${inputClass} font-mono text-lg`}
          />
        </div>

        {/* From */}
        <div>
          <label className="text-sm text-muted-foreground block mb-1.5">From</label>
          <select value={from} onChange={(e) => setFrom(e.target.value)} className={selectClass}>
            {POPULAR_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.symbol} {c.code} — {c.name}</option>
            ))}
          </select>
        </div>

        {/* Swap */}
        <div className="flex justify-center">
          <button onClick={swap} className="p-2 rounded-full bg-muted border border-border hover:bg-accent hover:border-primary/30 transition-all" title="Swap currencies">
            <ArrowDown className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>

        {/* To */}
        <div>
          <label className="text-sm text-muted-foreground block mb-1.5">To</label>
          <select value={to} onChange={(e) => setTo(e.target.value)} className={selectClass}>
            {POPULAR_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>{c.symbol} {c.code} — {c.name}</option>
            ))}
          </select>
        </div>

        {/* Date Picker - Historical Rate */}
        <div>
          <label className="text-sm text-muted-foreground block mb-1.5">Rate Date</label>
          <div className="flex items-center gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "flex-1 justify-start text-left font-normal",
                    !selectedDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "PPP") : "Today (latest rate)"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={setSelectedDate}
                  disabled={(date) => date > new Date() || date < new Date("1999-01-04")}
                  initialFocus
                  className={cn("p-3 pointer-events-auto")}
                />
              </PopoverContent>
            </Popover>
            {selectedDate && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedDate(undefined)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Reset
              </Button>
            )}
          </div>
          {selectedDate && (
            <p className="text-xs text-muted-foreground mt-1">
              Showing historical rate for {format(selectedDate, "dd MMM yyyy")}
            </p>
          )}
        </div>

        {/* Rate display */}
        <div className="bg-muted/50 border border-border rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Exchange Rate</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setUseManual(!useManual)}
                className={`text-xs px-2 py-0.5 rounded border transition-all ${useManual ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground"}`}
              >
                {useManual ? "Manual" : "Live"}
              </button>
              {!useManual && (
                <button onClick={loadRate} disabled={loading} className="text-muted-foreground hover:text-foreground transition-colors" title="Refresh rate">
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              )}
            </div>
          </div>

          {useManual ? (
            <input
              type="number"
              value={manualRate}
              onChange={(e) => setManualRate(e.target.value)}
              placeholder={rate ? rate.toFixed(6) : "Enter rate..."}
              className="w-full bg-background border border-border rounded-md px-3 py-1.5 text-foreground font-mono text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          ) : (
            <p className="font-mono text-sm text-foreground">
              {loading ? "Loading..." : rate !== null ? `1 ${from} = ${rate.toFixed(6)} ${to}` : "Rate unavailable"}
            </p>
          )}

          {lastUpdated && !useManual && (
            <p className="text-xs text-muted-foreground">
              Updated: {lastUpdated.toLocaleTimeString()}
            </p>
          )}
        </div>

        {/* Result */}
        {result !== null && !isNaN(result) && (
          <div className="bg-primary/5 border border-primary/20 rounded-lg p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">
              {fromCurrency?.symbol || from}{parseFloat(amount).toLocaleString()} {from}
            </p>
            <div className="flex items-center justify-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-primary" />
            </div>
            <p className="text-2xl font-bold font-mono text-foreground mt-1">
              {toCurrency?.symbol || to}{result.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}
            </p>
            <p className="text-xs text-muted-foreground">{to}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CurrencyConverter;

/** Mini inline converter for use inside forms */
export const MiniCurrencyConverter = ({ fromCurrency = "AUD", toCurrency = "USD" }: { fromCurrency?: string; toCurrency?: string }) => {
  const [from, setFrom] = useState(fromCurrency);
  const [to, setTo] = useState(toCurrency);
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => { setFrom(fromCurrency); }, [fromCurrency]);
  useEffect(() => { setTo(toCurrency); }, [toCurrency]);

  const loadRate = useCallback(async () => {
    if (from === to) { setRate(1); return; }
    setLoading(true);
    const r = await fetchRate(from, to);
    setRate(r);
    setLoading(false);
  }, [from, to]);

  useEffect(() => { if (open) loadRate(); }, [open, loadRate]);

  const result = rate && amount ? parseFloat(amount) * rate : null;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
      >
        <ArrowRightLeft className="w-3 h-3" /> Quick convert
      </button>
    );
  }

  return (
    <div className="bg-muted/50 border border-border rounded-lg p-2.5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground flex items-center gap-1">
          <ArrowRightLeft className="w-3 h-3" /> Quick Convert
        </span>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted-foreground hover:text-foreground">✕</button>
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="100"
          className="flex-1 bg-background border border-border rounded-md px-2 py-1 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
        <select value={from} onChange={(e) => setFrom(e.target.value)} className="bg-background border border-border rounded-md px-1.5 py-1 text-xs text-foreground focus:outline-none">
          {POPULAR_CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
        </select>
        <span className="text-xs text-muted-foreground">→</span>
        <select value={to} onChange={(e) => setTo(e.target.value)} className="bg-background border border-border rounded-md px-1.5 py-1 text-xs text-foreground focus:outline-none">
          {POPULAR_CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
        </select>
      </div>
      {loading && <p className="text-xs text-muted-foreground">Loading rate...</p>}
      {result !== null && !isNaN(result) && (
        <p className="text-xs font-mono text-foreground">
          = <span className="font-bold">{result.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}</span> {to}
          {rate && <span className="text-muted-foreground ml-1">(1 {from} = {rate.toFixed(4)} {to})</span>}
        </p>
      )}
    </div>
  );
};
