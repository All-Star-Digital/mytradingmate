import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ForexPrice {
  price: number;
  change: number;
  changePercent: number;
  name: string;
}

export type ForexPrices = Record<string, ForexPrice>;

// Convert user-friendly pair like "EURUSD" to Yahoo Finance format "EURUSD=X"
const toYahooSymbol = (pair: string) => `${pair.toUpperCase()}=X`;
const fromYahooSymbol = (symbol: string) => symbol.replace("=X", "");

export const useLiveForexPrices = (pairs: string[], enabled = true) => {
  const [prices, setPrices] = useState<ForexPrices>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPrices = useCallback(async () => {
    if (!enabled || pairs.length === 0) return;

    const yahooSymbols = pairs.map(toYahooSymbol);

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("get-stock-prices", {
        body: { symbols: yahooSymbols },
      });

      if (error) throw error;
      if (data) {
        // Map Yahoo symbols back to user-friendly pairs
        const mapped: ForexPrices = {};
        Object.entries(data).forEach(([key, val]) => {
          const pair = fromYahooSymbol(key);
          mapped[pair] = val as ForexPrice;
        });
        setPrices(mapped);
        setLastUpdated(new Date());
      }
    } catch (err) {
      console.error("Failed to fetch forex prices:", err);
    } finally {
      setLoading(false);
    }
  }, [pairs.join(","), enabled]);

  useEffect(() => {
    fetchPrices();
    intervalRef.current = setInterval(fetchPrices, 60_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchPrices]);

  return { prices, loading, lastUpdated, refetch: fetchPrices };
};
