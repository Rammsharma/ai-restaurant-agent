// Display currencies. Menu prices are stored in USD (the restaurant bills in USD);
// other currencies are approximate conversions for visitors from abroad.
export type CurrencyCode = "USD" | "INR" | "EUR" | "GBP" | "AED";

export const CURRENCIES: { code: CurrencyCode; label: string; rate: number; locale: string }[] = [
  { code: "USD", label: "US Dollar", rate: 1, locale: "en-US" },
  { code: "INR", label: "Indian Rupee", rate: 85, locale: "en-IN" },
  { code: "EUR", label: "Euro", rate: 0.93, locale: "en-IE" },
  { code: "GBP", label: "British Pound", rate: 0.79, locale: "en-GB" },
  { code: "AED", label: "UAE Dirham", rate: 3.67, locale: "en-AE" },
];

export const isCurrency = (v: unknown): v is CurrencyCode => CURRENCIES.some((c) => c.code === v);
export const currencyInfo = (code: CurrencyCode) => CURRENCIES.find((c) => c.code === code)!;

/** Converts a USD amount and formats it, e.g. 12 → "₹1,020" for INR. */
export function formatPrice(usd: number, code: CurrencyCode): string {
  const c = currencyInfo(code);
  let amount = usd * c.rate;
  // Round to "menu-looking" numbers: whole dollars/euros/pounds/dirhams, nearest ₹10.
  amount = code === "INR" ? Math.round(amount / 10) * 10 : code === "USD" ? amount : Math.round(amount);
  return new Intl.NumberFormat(c.locale, { style: "currency", currency: code, maximumFractionDigits: code === "USD" && !Number.isInteger(amount) ? 2 : 0 }).format(amount);
}

/** Rewrites every "$12" in a sentence into the chosen currency. */
export const convertText = (text: string, code: CurrencyCode) =>
  code === "USD" ? text : text.replace(/\$(\d+(?:\.\d+)?)/g, (_, n) => formatPrice(Number(n), code));

/** Best guess from the browser. The time zone wins (it reflects where the visitor is); the language region is a fallback. */
export function guessCurrency(timeZone: string, languages: readonly string[]): CurrencyCode {
  if (timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta") return "INR";
  if (timeZone === "Europe/London") return "GBP";
  if (timeZone === "Asia/Dubai") return "AED";
  if (timeZone.startsWith("Europe/")) return "EUR";
  if (timeZone.startsWith("America/")) return "USD";
  const region = languages.map((l) => l.split("-")[1]?.toUpperCase()).find(Boolean);
  return ({ IN: "INR", GB: "GBP", AE: "AED", DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", IE: "EUR" } as Record<string, CurrencyCode>)[region ?? ""] ?? "USD";
}
