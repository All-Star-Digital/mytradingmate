import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface CategoryTicker {
  id: string;
  category: string;
  ticker: string;
}

export function useCategoryTickers(accountId: string | null) {
  const { user } = useAuth();
  const [tickers, setTickers] = useState<CategoryTicker[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("category_tickers")
        .select("*")
        .eq("user_id", user.id)
        .order("ticker", { ascending: true });

      if (data) {
        // Deduplicate by category+ticker (tickers may exist across multiple accounts)
        const seen = new Set<string>();
        const unique = data.filter((d) => {
          const key = `${d.category}::${d.ticker}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setTickers(unique.map((d) => ({ id: d.id, category: d.category, ticker: d.ticker })));
      } else {
        setTickers([]);
      }
      setLoading(false);
    };
    fetch();
  }, [user]);

  const addTicker = useCallback(async (category: string, ticker: string) => {
    if (!user) return;
    const trimmed = ticker.trim().toUpperCase();
    if (!trimmed) return;
    if (tickers.some((t) => t.category === category && t.ticker === trimmed)) return;

    const { data } = await supabase
      .from("category_tickers")
      .insert({ user_id: user.id, category, ticker: trimmed, account_id: accountId })
      .select()
      .single();

    if (data) {
      setTickers((prev) => [...prev, { id: data.id, category: data.category, ticker: data.ticker }]);
    }
  }, [user, accountId, tickers]);

  const removeTicker = useCallback(async (tickerId: string) => {
    if (!user) return;
    await supabase.from("category_tickers").delete().eq("id", tickerId);
    setTickers((prev) => prev.filter((t) => t.id !== tickerId));
  }, [user]);

  const getTickersForCategory = useCallback((category: string) => {
    return tickers.filter((t) => t.category === category);
  }, [tickers]);

  return { tickers, loading, addTicker, removeTicker, getTickersForCategory };
}
