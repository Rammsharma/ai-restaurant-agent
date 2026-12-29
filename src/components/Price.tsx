"use client";

import { convertText, formatPrice } from "@/lib/currency";
import { useCurrency } from "@/lib/useCurrency";

/** A USD price shown in the visitor's currency. */
export function Price({ usd, className }: { usd: number; className?: string }) {
  return <span className={className}>{formatPrice(usd, useCurrency())}</span>;
}

/** A sentence whose "$12"-style amounts are shown in the visitor's currency. */
export function PriceText({ text }: { text: string }) {
  return <>{convertText(text, useCurrency())}</>;
}
