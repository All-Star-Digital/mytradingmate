// Currency conversion utility using Frankfurter API with in-memory caching

interface RateCache {
  rates: Record<string, number>;
  timestamp: number;
}

const cache: Record<string, RateCache> = {};
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch the exchange rate from one currency to another using Frankfurter API.
 * Returns the converted amount.
 */
export async function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string
): Promise<number> {
  if (fromCurrency === toCurrency || !fromCurrency || !toCurrency) return amount;

  const cacheKey = `${fromCurrency}_${toCurrency}`;
  const now = Date.now();

  // Check cache
  if (cache[cacheKey] && now - cache[cacheKey].timestamp < CACHE_TTL) {
    const rate = cache[cacheKey].rates[toCurrency];
    if (rate) return +(amount * rate).toFixed(2);
  }

  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?base=${fromCurrency}&symbols=${toCurrency}`
    );
    if (!res.ok) throw new Error(`Frankfurter API error: ${res.status}`);
    const data = await res.json();
    const rate = data.rates?.[toCurrency];
    if (!rate) throw new Error(`No rate found for ${fromCurrency} → ${toCurrency}`);

    // Cache the result
    cache[cacheKey] = { rates: { [toCurrency]: rate }, timestamp: now };

    return +(amount * rate).toFixed(2);
  } catch (err) {
    console.error('Currency conversion failed:', err);
    // Fallback: return original amount
    return amount;
  }
}

/**
 * Get the exchange rate between two currencies.
 * Returns the rate (1 fromCurrency = X toCurrency).
 */
export async function getExchangeRate(
  fromCurrency: string,
  toCurrency: string
): Promise<number> {
  if (fromCurrency === toCurrency) return 1;

  const cacheKey = `${fromCurrency}_${toCurrency}`;
  const now = Date.now();

  if (cache[cacheKey] && now - cache[cacheKey].timestamp < CACHE_TTL) {
    const rate = cache[cacheKey].rates[toCurrency];
    if (rate) return rate;
  }

  try {
    const res = await fetch(
      `https://api.frankfurter.dev/v1/latest?base=${fromCurrency}&symbols=${toCurrency}`
    );
    if (!res.ok) throw new Error(`Frankfurter API error: ${res.status}`);
    const data = await res.json();
    const rate = data.rates?.[toCurrency];
    if (!rate) throw new Error(`No rate found for ${fromCurrency} → ${toCurrency}`);

    cache[cacheKey] = { rates: { [toCurrency]: rate }, timestamp: now };
    return rate;
  } catch (err) {
    console.error('Exchange rate fetch failed:', err);
    return 1;
  }
}
