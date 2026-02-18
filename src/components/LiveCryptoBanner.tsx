import { useMemo } from "react";
import { Loader2, RefreshCw, TrendingUp, TrendingDown, Zap } from "lucide-react";
import { useLiveCryptoPrices, type LivePrices } from "@/hooks/useLiveCryptoPrices";
import type { Trade } from "@/pages/Index";

interface LiveCryptoBannerProps {
  trades: Trade[];
  currencySymbol: string;
}

const STABLECOINS = ["USDT", "USDC", "BUSD", "DAI", "FDUSD"];

const LiveCryptoBanner = ({ trades, currencySymbol }: LiveCryptoBannerProps) => {
  // Find open crypto positions (not stablecoins, not staking)
  const openCryptoTrades = useMemo(
    () =>
      trades.filter(
        (t) =>
          t.category === "Crypto" &&
          t.tradeStatus === "Open" &&
          !STABLECOINS.includes(t.pair) &&
          !t.isStaking &&
          !t.pair.includes("→") // exclude swaps
      ),
    [trades]
  );

  // Unique symbols to fetch
  const symbols = useMemo(
    () => [...new Set(openCryptoTrades.map((t) => t.pair.toUpperCase()))],
    [openCryptoTrades]
  );

  const { prices, loading, lastUpdated, refetch } = useLiveCryptoPrices(
    symbols,
    symbols.length > 0
  );

  if (openCryptoTrades.length === 0) return null;

  // Calculate unrealized P&L per position
  const positions = openCryptoTrades.map((trade) => {
    const symbol = trade.pair.toUpperCase();
    const livePrice = prices[symbol];
    const entryPrice = parseFloat(trade.entry) || 0;
    const quantity = entryPrice > 0 && trade.exit
      ? parseFloat(trade.exit) / entryPrice // if exit was used as cost
      : 1;

    // For crypto open positions:
    // entry = entry price, the quantity would need to be derived
    // Since we don't have a quantity field, we show the price change %
    const priceChange = livePrice
      ? ((livePrice.usd - entryPrice) / entryPrice) * 100
      : null;

    return {
      trade,
      symbol,
      entryPrice,
      livePrice: livePrice?.usd ?? null,
      change24h: livePrice?.usd_24h_change ?? null,
      priceChange,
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
            {openCryptoTrades.length} open
          </span>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="text-[10px] text-muted-foreground">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            onClick={refetch}
            disabled={loading}
            className="p-1.5 rounded-md hover:bg-accent transition-colors text-muted-foreground hover:text-foreground disabled:opacity-50"
            title="Refresh prices"
          >
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-4">
        {positions.map((pos) => (
          <div
            key={pos.trade.id}
            className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-muted/50 border border-border"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold font-mono text-foreground">
                  {pos.symbol}
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    pos.trade.direction === "Long"
                      ? "bg-profit/10 text-profit"
                      : "bg-loss/10 text-loss"
                  }`}
                >
                  {pos.trade.direction}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                Entry: {currencySymbol}{pos.entryPrice.toLocaleString(undefined, { maximumFractionDigits: 8 })}
              </p>
            </div>

            <div className="text-right shrink-0">
              {pos.livePrice !== null ? (
                <>
                  <p className="text-sm font-bold font-mono text-foreground">
                    {currencySymbol}{pos.livePrice.toLocaleString(undefined, { maximumFractionDigits: 8 })}
                  </p>
                  {pos.priceChange !== null && (
                    <div className="flex items-center justify-end gap-0.5">
                      {pos.priceChange >= 0 ? (
                        <TrendingUp className="w-3 h-3 text-profit" />
                      ) : (
                        <TrendingDown className="w-3 h-3 text-loss" />
                      )}
                      <span
                        className={`text-[10px] font-mono font-medium ${
                          pos.priceChange >= 0 ? "text-profit" : "text-loss"
                        }`}
                      >
                        {pos.priceChange >= 0 ? "+" : ""}
                        {pos.priceChange.toFixed(2)}%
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
          </div>
        ))}
      </div>

      {!hasAnyPrices && !loading && (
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
