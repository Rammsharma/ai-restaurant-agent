"use client";

import { useState } from "react";
import type { PreorderMenuItem } from "@/lib/restaurant";
import { Price } from "./Price";
import { VegMark } from "./VegMark";

export type Order = Record<string, number>;
export const orderLines = (o: Order) => Object.entries(o).filter(([, q]) => q > 0).map(([id, qty]) => ({ id, qty }));

const GROUPS = ["Starters", "Mains", "Wood-fired flatbreads", "Sides", "Desserts", "Drinks"] as const;

/** Add dishes to a booking. Prices and the token are worked out on the server. */
export default function PreorderPicker({ menu, value, onChange, max = 20 }: { menu: PreorderMenuItem[]; value: Order; onChange: (o: Order) => void; max?: number }) {
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("Starters");
  const [vegOnly, setVegOnly] = useState(false);
  const items = menu.filter((m) => m.category === group && (!vegOnly || m.veg));
  const count = Object.values(value).reduce((s, q) => s + q, 0);
  const total = menu.reduce((s, m) => s + (value[m.id] ?? 0) * m.priceUsd, 0);
  const set = (id: string, q: number) => onChange({ ...value, [id]: Math.max(0, Math.min(max, q)) });

  return (
    <div className="rounded-2xl border border-line bg-bg">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
          {GROUPS.map((g) => (
            <button key={g} type="button" onClick={() => setGroup(g)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${group === g ? "bg-fg text-bg" : "text-muted hover:text-fg"}`}>
              {g === "Wood-fired flatbreads" ? "Flatbreads" : g}
            </button>
          ))}
        </div>
        <label className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-muted">
          <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-[#1a9c3e]" />
          <VegMark veg size={12} /> Veg only
        </label>
      </div>
      <ul className="max-h-72 divide-y divide-line overflow-y-auto">
        {items.map((m) => {
          const q = value[m.id] ?? 0;
          return (
            <li key={m.id} className="flex items-center gap-3 px-3 py-2.5">
              <VegMark veg={m.veg} size={12} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{m.name}</p>
                <p className="text-xs text-muted">{m.cuisine} · <Price usd={m.priceUsd} /></p>
              </div>
              {q === 0 ? (
                <button type="button" onClick={() => set(m.id, 1)} className="rounded-full border border-gold/60 px-3 py-1 text-xs font-semibold text-gold transition hover:bg-gold hover:text-bg">Add</button>
              ) : (
                <div className="flex items-center gap-2">
                  <button type="button" aria-label={`One less ${m.name}`} onClick={() => set(m.id, q - 1)} className="h-7 w-7 rounded-full border border-line text-sm">−</button>
                  <span className="w-5 text-center text-sm font-semibold tabular-nums">{q}</span>
                  <button type="button" aria-label={`One more ${m.name}`} onClick={() => set(m.id, q + 1)} className="h-7 w-7 rounded-full border border-line text-sm">+</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {count > 0 && (
        <div className="flex items-center justify-between border-t border-line px-3 py-2.5 text-sm">
          <span className="text-muted">{count} {count === 1 ? "item" : "items"} · food total <Price usd={total} className="font-semibold text-fg" /></span>
          <button type="button" onClick={() => onChange({})} className="text-xs font-semibold text-muted underline">Clear</button>
        </div>
      )}
    </div>
  );
}
