import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface StockPrice {
  price: number;
  change: number;
  changePercent: number;
  name: string;
}

export type StockPrices = Record<string, StockPrice>;

async function fetchFromApify(symbols: string[]): Promise<StockPrices | null> {
  try {
    const { data, error } = await supabase.functions.invoke("get-apify-prices", {
      body: { symbols, type: "stock" },
    });
    if (error || !data) return null;
    const prices: StockPrices = {};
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

async function fetchFromYahoo(symbols: string[]): Promise<StockPrices> {
  const { data, error } = await supabase.functions.invoke("get-stock-prices", {
    body: { symbols },
  });
  if (error) throw error;
  return (data as StockPrices) || {};
}

export const useLiveStockPrices = (symbols: string[], enabled = true) => {
  const [prices, setPrices] = useState<StockPrices>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPrices = useCallback(async () => {
    if (!enabled || symbols.length === 0) return;

    setLoading(true);
    try {
      // Try Apify first, fallback to Yahoo
      const apifyResult = await fetchFromApify(symbols);
      if (apifyResult) {
        setPrices(apifyResult);
      } else {
        const yahooResult = await fetchFromYahoo(symbols);
        setPrices(yahooResult);
      }
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Failed to fetch stock prices:", err);
    } finally {
      setLoading(false);
    }
  }, [symbols.join(","), enabled]);

  useEffect(() => {
    fetchPrices();
    intervalRef.current = setInterval(fetchPrices, 60_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchPrices]);

  return { prices, loading, lastUpdated, refetch: fetchPrices };
};
