import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Apify TradingView price fetcher.
 * Uses the maxcopell/tradingview-scraper actor to get live prices.
 *
 * Body: { symbols: string[], type?: "crypto" | "stock" | "forex" }
 *
 * TradingView symbol format:
 *   Crypto  → "BINANCE:BTCUSDT" or "COINBASE:ETHUSD"
 *   Stocks  → "NASDAQ:AAPL" or "NYSE:MSFT"
 *   Forex   → "FX:EURUSD"
 */

// Map user symbols to TradingView identifiers
function toTradingViewSymbol(symbol: string, type: string): string {
  const s = symbol.toUpperCase().replace("=X", ""); // strip Yahoo forex suffix

  if (type === "crypto") {
    // If already has exchange prefix, use as-is
    if (s.includes(":")) return s;
    // Default: use CRYPTO exchange for simple symbols like BTC, ETH
    return `CRYPTO:${s}USDT`;
  }

  if (type === "forex") {
    if (s.includes(":")) return s;
    return `FX:${s}`;
  }

  // Stocks — if no exchange prefix, try common ones
  if (s.includes(":")) return s;
  return s; // Actor can resolve without prefix for major symbols
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Auth check
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !userData?.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Admin role check — Apify is a paid API, restrict to admins
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );
    const { data: roleData } = await adminClient
      .from("user_roles").select("role")
      .eq("user_id", userData.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleData) {
      return new Response(
        JSON.stringify({ error: "Forbidden: admin only" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const apifyToken = Deno.env.get("APIFY_API_TOKEN");
    if (!apifyToken) {
      return new Response(
        JSON.stringify({ error: "APIFY_API_TOKEN not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { symbols, type = "stock" } = await req.json();
    if (!symbols || !Array.isArray(symbols) || symbols.length === 0) {
      return new Response(
        JSON.stringify({ error: "No symbols provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Limit to 30 symbols per request
    const limitedSymbols = symbols.slice(0, 30);
    const tvSymbols = limitedSymbols.map((s: string) => toTradingViewSymbol(s, type));

    // Run Apify actor synchronously (waits for result)
    const actorId = "mscraper~tradingview-stock-scraper";
    const runUrl = `https://api.apify.com/v2/acts/${actorId}/run-sync-get-dataset-items?token=${apifyToken}`;

    const apifyRes = await fetch(runUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        symbols: tvSymbols,
      }),
    });

    if (!apifyRes.ok) {
      const errText = await apifyRes.text();
      console.error("Apify API error:", apifyRes.status, errText);
      // Return empty results instead of 502 so client can fallback gracefully
      return new Response(
        JSON.stringify({}),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const items = await apifyRes.json();

    // Normalize results back to our standard format
    const results: Record<string, {
      price: number;
      change: number;
      changePercent: number;
      name: string;
    }> = {};

    if (Array.isArray(items)) {
      for (const item of items) {
        // The actor returns fields like: symbol, price, change, changePercent, description/name
        const rawSymbol = item.symbol || item.ticker || "";
        // Extract the short symbol (after the colon if present)
        const shortSymbol = rawSymbol.includes(":")
          ? rawSymbol.split(":")[1]
          : rawSymbol;

        // Clean up for matching back to user's input
        let matchKey = shortSymbol.toUpperCase();

        // For crypto, strip USDT suffix to match user's "BTC" input
        if (type === "crypto" && matchKey.endsWith("USDT")) {
          matchKey = matchKey.replace("USDT", "");
        }

        const price = parseFloat(item.price || item.last || item.close || "0");
        const change = parseFloat(item.change || "0");
        const changePercent = parseFloat(item.changePercent || item.change_percent || item.percentChange || "0");
        const name = item.description || item.name || item.shortName || matchKey;

        if (price > 0) {
          results[matchKey] = { price, change, changePercent, name };
        }
      }
    }

    return new Response(
      JSON.stringify(results),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("get-apify-prices error:", msg);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
