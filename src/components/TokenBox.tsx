"use client";

import { Price, PriceText } from "./Price";

export interface QuoteView { lines: { label: string; amountUsd: number }[]; amountUsd: number }

/** Shows the token the server says is due. */
export default function TokenBox({ quote, note }: { quote: QuoteView | null; note: string }) {
  if (!quote) return null;
  if (quote.amountUsd === 0) return <p className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">No token needed. This is free.</p>;
  return (
    <div className="rounded-xl border border-gold/40 bg-surface-2 px-4 py-3 text-sm">
      {quote.lines.map((l) => (
        <p key={l.label} className="flex justify-between gap-4 text-muted"><span><PriceText text={l.label} /></span><Price usd={l.amountUsd} /></p>
      ))}
      <p className="mt-2 flex justify-between gap-4 border-t border-line pt-2 font-semibold"><span>Token to pay now</span><Price usd={quote.amountUsd} className="text-gold" /></p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}
