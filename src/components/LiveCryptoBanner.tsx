import { useState, useMemo } from "react";
import { Loader2, RefreshCw, TrendingUp, TrendingDown, Zap, Plus, X } from "lucide-react";
import { useLiveCryptoPrices, type LivePrices } from "@/hooks/useLiveCryptoPrices";
import { Input } from "@/components/ui/input";
import type { Trade } from "@/pages/Index";

interface LiveCryptoBannerProps {
  trades: Trade[];
  currencySymbol: string;
  extraSymbols?: string[];
  onAddSymbol?: (symbol: string) => void;
  onRemoveSymbol?: (symbol: string) => void;
}

const STABLECOINS = ["USDT", "USDC", "BUSD", "DAI", "FDUSD"];

const LiveCryptoBanner = ({ trades, currencySymbol, extraSymbols = [], onAddSymbol, onRemoveSymbol }: LiveCryptoBannerProps) => {
  const [newTicker, setNewTicker] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  // Find open crypto positions (not stablecoins, not staking)
  const openCryptoTrades = useMemo(
    () =>
      trades.filter(
        (t) =>
          t.category === "Crypto" &&
          t.tradeStatus === "Open" &&
          !STABLECOINS.includes(t.pair) &&
          !t.isStaking &&
          !t.pair.includes("→")
      ),
    [trades]
  );

  // Merge trade symbols + extra symbols (from category tickers + user-added)
  const allSymbols = useMemo(() => {
    const fromTrades = openCryptoTrades.map(t => t.pair.toUpperCase());
    const merged = [...new Set([...fromTrades, ...extraSymbols.map(s => s.toUpperCase())])];
    return merged;
  }, [openCryptoTrades, extraSymbols]);

  const { prices, loading, lastUpdated, refetch } = useLiveCryptoPrices(allSymbols, allSymbols.length > 0);

  const tradeSymbols = new Set(openCryptoTrades.map(t => t.pair.toUpperCase()));

  if (allSymbols.length === 0 && !showAdd) return null;

  const handleAdd = () => {
    const ticker = newTicker.trim().toUpperCase();
    if (ticker && onAddSymbol) {
      onAddSymbol(ticker);
      setNewTicker("");
    }
  };

  // Build display positions
  const positions = allSymbols.map(symbol => {
    const trade = openCryptoTrades.find(t => t.pair.toUpperCase() === symbol);
    const livePrice = prices[symbol];
    const entryPrice = trade ? parseFloat(trade.entry) || 0 : 0;
    const priceChange = livePrice && entryPrice > 0
      ? ((livePrice.usd - entryPrice) / entryPrice) * 100
      : null;

    return {
      symbol,
      trade,
      entryPrice,
      livePrice: livePrice?.usd ?? null,
      change24h: livePrice?.usd_24h_change ?? null,
      priceChange,
      isExtra: !tradeSymbols.has(symbol),
    };
  });

  const hasAnyPrices = Object.keys(prices).length > 0;

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">
            ⚡ Live Crypto Prices
          </h3>
          <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {allSymbols.length} tracked
          </span>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[10px] text-muted-foreground">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={() => setShowAdd(!showAdd)}
            className="p-1.5 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
            title="Add ticker"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={refetch}
            disabled={loading}
            className="p-1.5 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
            title="Refresh prices"
          >
            {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="px-4 py-2 border-b border-border flex items-center gap-2">
          <Input
            placeholder="Add ticker (e.g. BTC, ETH, SOL)..."
            value={newTicker}
            onChange={e => setNewTicker(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleAdd()}
            className="h-8 text-sm bg-muted border-border"
          />
          <button
            onClick={handleAdd}
            disabled={!newTicker.trim()}
            className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-4">
        {positions.map((pos) => (
          <div
            key={pos.symbol}
            className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-muted/50 border border-border"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold font-mono text-foreground">
                  {pos.symbol}
                </span>
                {pos.trade && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                      pos.trade.direction === "Long"
                        ? "bg-profit/10 text-profit"
                        : "bg-loss/10 text-loss"
                    }`}
                  >
                    {pos.trade.direction}
                  </span>
                )}
                {pos.isExtra && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-amber-500/10 text-amber-400">
                    Watchlist
                  </span>
                )}
              </div>
              {pos.trade && (
                <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                  Entry: {currencySymbol}{pos.entryPrice.toLocaleString(undefined, { maximumFractionDigits: 8 })}
                </p>
              )}
            </div>

            <div className="text-right shrink-0 flex items-center gap-2">
              <div>
                {pos.livePrice !== null ? (
                  <>
                    <p className="text-sm font-bold font-mono text-foreground">
                      {currencySymbol}{pos.livePrice.toLocaleString(undefined, { maximumFractionDigits: 8 })}
                    </p>
                    {pos.change24h != null && (
                      <div className="flex items-center justify-end gap-0.5">
                        {pos.change24h >= 0 ? (
                          <TrendingUp className="w-3 h-3 text-profit" />
                        ) : (
                          <TrendingDown className="w-3 h-3 text-loss" />
                        )}
                        <span
                          className={`text-[10px] font-mono font-medium ${
                            pos.change24h >= 0 ? "text-profit" : "text-loss"
                          }`}
                        >
                          {pos.change24h >= 0 ? "+" : ""}
                          {pos.change24h.toFixed(2)}%
                        </span>
                      </div>
                    )}
                  </>
                ) : loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </div>
              {pos.isExtra && onRemoveSymbol && (
                <button
                  onClick={() => onRemoveSymbol(pos.symbol)}
                  className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors"
                  title="Remove"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {!hasAnyPrices && !loading && allSymbols.length > 0 && (
        <div className="px-4 pb-4">
          <p className="text-xs text-muted-foreground text-center">
            No matching prices found. Ensure symbols match common crypto tickers (BTC, ETH, SOL...).
          </p>
        </div>
      )}
    </div>
  );
};

export default LiveCryptoBanner;
