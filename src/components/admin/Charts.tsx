"use client";

import { useState } from "react";

// Small, dependency-free charts for the owner dashboard. One measure per chart (no
// dual axis), one hue, thin bars with a 4px rounded top on a shared baseline, 2px
// gaps, light gridlines, a hover/focus tooltip, and a data table for screen readers.

export interface Bar {
  key: string;
  label: string; // axis label (short)
  title: string; // tooltip heading (long)
  value: number;
}

/** The smallest "round" top for a 4-step axis that still fits the tallest bar. */
function niceMax(max: number) {
  if (max <= 4) return 4;
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((st) => st >= raw) ?? pow * 10;
  return step * 4;
}

export function BarChart({
  bars,
  format = (n) => String(n),
  height = 180,
  labelEvery = 1,
  emptyText = "No data in this period yet.",
  ariaLabel,
}: {
  bars: Bar[];
  format?: (n: number) => string;
  height?: number;
  /** Show every Nth x-axis label (long ranges get crowded). */
  labelEvery?: number;
  emptyText?: string;
  ariaLabel: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const empty = bars.every((b) => b.value === 0);

  return (
    <figure className="relative pt-2" aria-label={ariaLabel}>
      <div className="flex gap-2">
        {/* y-axis */}
        <div className="relative w-10 shrink-0 text-right text-[11px] tabular-nums text-stone-500" style={{ height }} aria-hidden>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>
              {format(t)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          {/* gridlines */}
          <div className="pointer-events-none absolute inset-0" style={{ height }} aria-hidden>
            {ticks.map((t) => (
              <div key={t} className={`absolute inset-x-0 border-t ${t === 0 ? "border-stone-300" : "border-stone-100"}`} style={{ bottom: `${(t / max) * 100}%` }} />
            ))}
          </div>
          {empty && (
            <p className="absolute inset-x-0 z-10 -translate-y-1/2 text-center text-sm text-stone-400" style={{ top: height / 2 }}>
              {emptyText}
            </p>
          )}
          {/* bars: the whole column is the hit target */}
          <div className="relative flex items-end gap-[2px]" style={{ height }}>
            {bars.map((b, i) => (
              <div
                key={b.key}
                tabIndex={0}
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${b.title}: ${format(b.value)}`}
                className="group relative flex h-full flex-1 cursor-default items-end justify-center outline-none"
              >
                <div
                  className={`w-full max-w-[28px] rounded-t-[4px] transition-colors ${hover === i ? "bg-olive-800" : "bg-olive-600"}`}
                  style={{ height: `${(b.value / max) * 100}%`, minHeight: b.value ? 3 : 0 }}
                />
                {hover === i && (
                  <div className="pointer-events-none absolute bottom-full z-20 mb-2 whitespace-nowrap rounded-xl bg-ink px-3 py-2 text-xs text-white shadow-lg">
                    <p className="text-stone-300">{b.title}</p>
                    <p className="text-sm font-semibold tabular-nums">{format(b.value)}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
          {/* x-axis */}
          <div className="relative mt-1.5 h-4 text-[11px] text-stone-500" aria-hidden>
            {bars.map((b, i) =>
              i % labelEvery === 0 ? (
                <span key={b.key} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 0.5) / bars.length) * 100}%` }}>
                  {b.label}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <tbody>
          {bars.map((b) => (
            <tr key={b.key}>
              <th scope="row">{b.title}</th>
              <td>{format(b.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Horizontal bars with the value written at the end, for ranked categories. */
export function RankBars({ rows, format = (n) => String(n), emptyText = "Nothing yet." }: { rows: { label: string; value: number; note?: string }[]; format?: (n: number) => string; emptyText?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.every((r) => r.value === 0)) return <p className="py-6 text-center text-sm text-stone-400">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-stone-700">{r.label}</span>
            <span className="shrink-0 tabular-nums font-medium text-ink">
              {format(r.value)}
              {r.note && <span className="ml-1.5 font-normal text-stone-500">{r.note}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-stone-100">
            <div className="h-2 rounded-full bg-olive-600" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
