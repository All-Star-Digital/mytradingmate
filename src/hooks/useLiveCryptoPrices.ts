import { useState, useEffect, useCallback, useRef } from "react";

// Common crypto symbol -> CoinGecko ID mapping
const SYMBOL_TO_COINGECKO: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  BNB: "binancecoin",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  DOT: "polkadot",
  MATIC: "matic-network",
  POL: "matic-network",
  AVAX: "avalanche-2",
  LINK: "chainlink",
  UNI: "uniswap",
  ATOM: "cosmos",
  LTC: "litecoin",
  NEAR: "near",
  APT: "aptos",
  ARB: "arbitrum",
  OP: "optimism",
  SUI: "sui",
  SEI: "sei-network",
  INJ: "injective-protocol",
  TIA: "celestia",
  FET: "fetch-ai",
  RENDER: "render-token",
  PEPE: "pepe",
  SHIB: "shiba-inu",
  FIL: "filecoin",
  HBAR: "hedera-hashgraph",
  VET: "vechain",
  ALGO: "algorand",
  FTM: "fantom",
  SAND: "the-sandbox",
  MANA: "decentraland",
  AAVE: "aave",
  CRV: "curve-dao-token",
  MKR: "maker",
  SNX: "havven",
  COMP: "compound-governance-token",
  GRT: "the-graph",
  IMX: "immutable-x",
  RUNE: "thorchain",
  STX: "blockstack",
  WLD: "worldcoin-wld",
  JUP: "jupiter-exchange-solana",
  BONK: "bonk",
  WIF: "dogwifcoin",
  // Stablecoins (price is ~1, but include for completeness)
  USDT: "tether",
  USDC: "usd-coin",
  DAI: "dai",
  BUSD: "binance-usd",
  FDUSD: "first-digital-usd",
};

export interface LivePrice {
  usd: number;
  usd_24h_change?: number;
}

export type LivePrices = Record<string, LivePrice>;

export const useLiveCryptoPrices = (symbols: string[], enabled = true) => {
  const [prices, setPrices] = useState<LivePrices>({});
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchPrices = useCallback(async () => {
    if (!enabled || symbols.length === 0) return;

    // Map symbols to CoinGecko IDs, skip unknowns
    const idMap: Record<string, string> = {};
    symbols.forEach(s => {
      const upper = s.toUpperCase();
      const cgId = SYMBOL_TO_COINGECKO[upper];
      if (cgId) idMap[upper] = cgId;
    });

    const uniqueIds = [...new Set(Object.values(idMap))];
    if (uniqueIds.length === 0) return;

    setLoading(true);
    try {
      const res = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${uniqueIds.join(",")}&vs_currencies=usd&include_24hr_change=true`
      );
      if (!res.ok) throw new Error("CoinGecko API error");
      const data = await res.json();

      const newPrices: LivePrices = {};
      Object.entries(idMap).forEach(([symbol, cgId]) => {
        if (data[cgId]) {
          newPrices[symbol] = {
            usd: data[cgId].usd,
            usd_24h_change: data[cgId].usd_24h_change,
          };
        }
      });

      setPrices(newPrices);
      setLastUpdated(new Date());
    } catch (err) {
      console.error("Failed to fetch live prices:", err);
    } finally {
      setLoading(false);
    }
  }, [symbols.join(","), enabled]);

  useEffect(() => {
    fetchPrices();

    // Refresh every 60 seconds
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
