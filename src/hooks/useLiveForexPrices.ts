import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface ForexPrice {
  price: number;
  change: number;
  changePercent: number;
  name: string;
}

export type ForexPrices = Record<string, ForexPrice>;

const toYahooSymbol = (pair: string) => `${pair.toUpperCase()}=X`;
const fromYahooSymbol = (symbol: string) => symbol.replace("=X", "");

async function fetchFromApify(pairs: string[]): Promise<ForexPrices | null> {
  try {
    const { data, error } = await supabase.functions.invoke("get-apify-prices", {
      body: { symbols: pairs, type: "forex" },
    });
    if (error || !data) return null;
    const prices: ForexPrices = {};
    Object.entries(data).forEach(([symbol, val]: [string, any]) => {
      if (val?.price > 0) {
        prices[symbol] = {
          price: val.price,
          change: val.change || 0,
          changePercent: val.changePercent || 0,
          name: val.name || symbol,
        };
      }
    });
    return Object.keys(prices).length > 0 ? prices : null;
  } catch {
    return null;
  }
}

async function fetchFromYahoo(pairs: string[]): Promise<ForexPrices> {
  const yahooSymbols = pairs.map(toYahooSymbol);
  const { data, error } = await supabase.functions.invoke("get-stock-prices", {
    body: { symbols: yahooSymbols },
  });
  if (error) throw error;
  const mapped: ForexPrices = {};
  Object.entries(data || {}).forEach(([key, val]) => {
    const pair = fromYahooSymbol(key);
    mapped[pair] = val as ForexPrice;
  });
  return mapped;
}

export const useLiveForexPrices = (pairs: string[], enabled = true) => {
  const [prices, setPrices] = useState<ForexPrices>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPrices = useCallback(async () => {
    if (!enabled || pairs.length === 0) return;

    setLoading(true);
    try {
      // Try Apify first, fallback to Yahoo
      const apifyResult = await fetchFromApify(pairs);
      if (apifyResult) {
        setPrices(apifyResult);
      } else {
        const yahooResult = await fetchFromYahoo(pairs);
        setPrices(yahooResult);
      }
      setLastUpdated(new Date());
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
