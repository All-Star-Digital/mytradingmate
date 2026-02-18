import { useState, useEffect, useRef } from "react";
import { Coins, Search, Loader2, Zap } from "lucide-react";
import { INPUT_CLASS } from "./constants";
import ResultCard from "./ResultCard";
import { toast } from "sonner";

interface TokenPurchaseSectionProps {
  riskCapital: string;
  setRiskCapital: (v: string) => void;
  tokenPrice: string;
  setTokenPrice: (v: string) => void;
}

interface CoinResult {
  id: string;
  symbol: string;
  name: string;
  current_price?: number;
  thumb?: string;
}

const TokenPurchaseSection = ({
  riskCapital,
  setRiskCapital,
  tokenPrice,
  setTokenPrice,
}: TokenPurchaseSectionProps) => {
  const [priceMode, setPriceMode] = useState<"live" | "manual">("live");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<CoinResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [selectedCoin, setSelectedCoin] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchResults([]);
      setShowDropdown(false);
      return;
    }

    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(searchQuery.trim())}`
        );
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        const coins: CoinResult[] = (data.coins || []).slice(0, 8).map((c: any) => ({
          id: c.id,
          symbol: c.symbol,
          name: c.name,
          thumb: c.thumb,
        }));
        setSearchResults(coins);
        setShowDropdown(coins.length > 0);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);

    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [searchQuery]);

  const fetchPrice = async (coinId: string, coinName: string, coinSymbol: string) => {
    setFetchingPrice(true);
    setShowDropdown(false);
    setSelectedCoin(`${coinName} (${coinSymbol.toUpperCase()})`);
    setSearchQuery("");
    try {
      const res = await fetch(
        `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`
      );
      if (!res.ok) throw new Error("Price fetch failed");
      const data = await res.json();
      const price = data[coinId]?.usd;
      if (price !== undefined) {
        setTokenPrice(String(price));
        toast.success(`${coinSymbol.toUpperCase()} price loaded: $${price.toLocaleString()}`);
      } else {
        toast.error("Price not available for this coin");
      }
    } catch {
      toast.error("Failed to fetch price. Try again.");
    } finally {
      setFetchingPrice(false);
    }
  };

  const tokenCount = parseFloat(tokenPrice) > 0
    ? (parseFloat(riskCapital || "0") / parseFloat(tokenPrice))
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-card border border-border rounded-lg p-6 space-y-5">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <Coins className="w-4 h-4 text-primary" />
          Token / Share Purchase Setup
        </h3>

        {/* Price Mode Toggle */}
        <div>
          <label className="text-sm text-muted-foreground block mb-2">Price Source</label>
          <div className="flex gap-2">
            <button
              onClick={() => setPriceMode("live")}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                priceMode === "live"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Live Price
            </button>
            <button
              onClick={() => setPriceMode("manual")}
              className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                priceMode === "manual"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              ✏️ Manual Entry
            </button>
          </div>
        </div>

        {priceMode === "live" ? (
          <>
            {/* Live Price Lookup */}
            <div ref={dropdownRef} className="relative">
              <label className="text-sm text-muted-foreground block mb-1.5 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                Live Crypto Price Lookup
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search BTC, ETH, SOL..."
                  className={`${INPUT_CLASS} pl-9`}
                />
                {(searching || fetchingPrice) && (
                  <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary animate-spin" />
                )}
              </div>
              {selectedCoin && (
                <p className="text-xs text-primary mt-1 font-medium">
                  ⚡ {selectedCoin} — price loaded
                </p>
              )}

              {/* Search Dropdown */}
              {showDropdown && searchResults.length > 0 && (
                <div className="absolute z-50 mt-1 w-full bg-card border border-border rounded-lg shadow-lg max-h-64 overflow-y-auto">
                  {searchResults.map((coin) => (
                    <button
                      key={coin.id}
                      onClick={() => fetchPrice(coin.id, coin.name, coin.symbol)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-accent/50 transition-colors text-left"
                    >
                      {coin.thumb && (
                        <img src={coin.thumb} alt="" className="w-6 h-6 rounded-full" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{coin.name}</p>
                        <p className="text-xs text-muted-foreground uppercase">{coin.symbol}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Show fetched price (read-only) */}
            <div>
              <label className="text-sm text-muted-foreground block mb-1.5">Token / Share Price ($)</label>
              <input
                type="number"
                value={tokenPrice}
                readOnly
                placeholder="Search above to load price"
                className={`${INPUT_CLASS} opacity-70`}
              />
            </div>
          </>
        ) : (
          /* Manual Price Entry */
          <div>
            <label className="text-sm text-muted-foreground block mb-1.5">Token / Share Price ($)</label>
            <input
              type="number"
              value={tokenPrice}
              onChange={(e) => setTokenPrice(e.target.value)}
              placeholder="0.50"
              className={INPUT_CLASS}
            />
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="bg-card border border-primary/20 rounded-lg p-6 glow-primary">
          <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Tokens / Shares You Can Buy</p>
          <p className="text-4xl font-bold font-mono text-primary">
            {tokenCount > 0 ? tokenCount.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—"}
          </p>
          <p className="text-sm text-muted-foreground mt-1">tokens / shares</p>
        </div>

        <ResultCard
          label="Cost Per Token / Share"
          value={parseFloat(tokenPrice) > 0 ? `$${parseFloat(tokenPrice).toFixed(6)}` : "—"}
        />

        <ResultCard
          label="Total Investment"
          value={`$${parseFloat(riskCapital || "0").toFixed(2)}`}
        />
      </div>
    </div>
  );
};

export default TokenPurchaseSection;
