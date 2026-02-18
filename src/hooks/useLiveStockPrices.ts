import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface StockPrice {
  price: number;
  change: number;
  changePercent: number;
  name: string;
}

export type StockPrices = Record<string, StockPrice>;

export const useLiveStockPrices = (symbols: string[], enabled = true) => {
  const [prices, setPrices] = useState<StockPrices>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPrices = useCallback(async () => {
    if (!enabled || symbols.length === 0) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("get-stock-prices", {
        body: { symbols },
      });

      if (error) throw error;
      if (data) {
        setPrices(data as StockPrices);
        setLastUpdated(new Date());
      }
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
