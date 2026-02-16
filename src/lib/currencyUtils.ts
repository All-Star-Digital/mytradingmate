export const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  USD: "$", EUR: "€", GBP: "£", AUD: "A$", CAD: "C$", JPY: "¥",
  CHF: "Fr", NZD: "NZ$", SGD: "S$", HKD: "HK$", INR: "₹",
  BRL: "R$", ZAR: "R", KRW: "₩", MXN: "Mex$",
  SEK: "kr", NOK: "kr", CNY: "¥", THB: "฿", PHP: "₱",
};

export const getCurrencySymbol = (currencyCode?: string): string => {
  if (!currencyCode) return "$";
  return CURRENCY_SYMBOL_MAP[currencyCode] || currencyCode;
};
