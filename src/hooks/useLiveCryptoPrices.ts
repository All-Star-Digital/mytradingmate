import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

// Common crypto symbol -> CoinGecko ID mapping (fallback)
const SYMBOL_TO_COINGECKO: Record<string, string> = {
  BTC: "bitcoin", ETH: "ethereum", SOL: "solana", BNB: "binancecoin",
  XRP: "ripple", ADA: "cardano", DOGE: "dogecoin", DOT: "polkadot",
  MATIC: "matic-network", POL: "matic-network", AVAX: "avalanche-2",
  LINK: "chainlink", UNI: "uniswap", ATOM: "cosmos", LTC: "litecoin",
  NEAR: "near", APT: "aptos", ARB: "arbitrum", OP: "optimism",
  SUI: "sui", SEI: "sei-network", INJ: "injective-protocol",
  TIA: "celestia", FET: "fetch-ai", RENDER: "render-token",
  PEPE: "pepe", SHIB: "shiba-inu", FIL: "filecoin",
  HBAR: "hedera-hashgraph", VET: "vechain", ALGO: "algorand",
  FTM: "fantom", SAND: "the-sandbox", MANA: "decentraland",
  AAVE: "aave", CRV: "curve-dao-token", MKR: "maker",
  SNX: "havven", COMP: "compound-governance-token", GRT: "the-graph",
  IMX: "immutable-x", RUNE: "thorchain", STX: "blockstack",
  WLD: "worldcoin-wld", JUP: "jupiter-exchange-solana",
  BONK: "bonk", WIF: "dogwifcoin",
  USDT: "tether", USDC: "usd-coin", DAI: "dai",
  BUSD: "binance-usd", FDUSD: "first-digital-usd",
};

export interface LivePrice {
  usd: number;
  usd_24h_change?: number;
}

export type LivePrices = Record<string, LivePrice>;

async function fetchFromApify(symbols: string[]): Promise<LivePrices | null> {
  try {
    const { data, error } = await supabase.functions.invoke("get-apify-prices", {
      body: { symbols, type: "crypto" },
    });
    if (error || !data) return null;

    const prices: LivePrices = {};
    Object.entries(data).forEach(([symbol, val]: [string, any]) => {
      if (val?.price > 0) {
        prices[symbol] = {
          usd: val.price,
          usd_24h_change: val.changePercent || 0,
        };
      }
    });
    return Object.keys(prices).length > 0 ? prices : null;
  } catch {
    return null;
  }
}

async function fetchFromCoinGecko(symbols: string[]): Promise<LivePrices> {
  const idMap: Record<string, string> = {};
  symbols.forEach(s => {
    const upper = s.toUpperCase();
    const cgId = SYMBOL_TO_COINGECKO[upper];
    if (cgId) idMap[upper] = cgId;
  });

  const uniqueIds = [...new Set(Object.values(idMap))];
  if (uniqueIds.length === 0) return {};

  const res = await fetch(
    `https://api.coingecko.com/api/v3/simple/price?ids=${uniqueIds.join(",")}&vs_currencies=usd&include_24hr_change=true`
  );
  if (!res.ok) throw new Error("CoinGecko API error");
  const data = await res.json();

  const prices: LivePrices = {};
  Object.entries(idMap).forEach(([symbol, cgId]) => {
    if (data[cgId]) {
      prices[symbol] = {
        usd: data[cgId].usd,
        usd_24h_change: data[cgId].usd_24h_change,
      };
    }
  });
  return prices;
}

export const useLiveCryptoPrices = (symbols: string[], enabled = true) => {
  const [prices, setPrices] = useState<LivePrices>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPrices = useCallback(async () => {
    if (!enabled || symbols.length === 0) return;

    setLoading(true);
    try {
      // Try Apify first, fallback to CoinGecko
      const apifyResult = await fetchFromApify(symbols);
      if (apifyResult) {
        setPrices(apifyResult);
      } else {
        const cgResult = await fetchFromCoinGecko(symbols);
        setPrices(cgResult);
      }
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Failed to fetch live prices:", err);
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

export const getCoingeckoId = (symbol: string): string | undefined => {
  return SYMBOL_TO_COINGECKO[symbol.toUpperCase()];
};
