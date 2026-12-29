"use client";

import { useEffect, useRef, useState } from "react";
import Flag from "@/components/Flag";
import { CURRENCIES } from "@/lib/currency";
import { setCurrency, useCurrency } from "@/lib/useCurrency";
import { track } from "@/lib/client";

// Currency picker for the header. Remembers the choice; first visit guesses from location.
export default function CurrencySelect() {
  const current = useCurrency();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${current}. Change currency`}
        className="flex h-10 items-center gap-2 rounded-full border border-current/15 px-2.5 text-[12px] font-semibold tracking-wider text-fg transition hover:border-current/40 sm:px-3"
      >
        <Flag code={current} />
        <span className="hidden sm:inline">{current}</span>
        <svg viewBox="0 0 12 12" className={`hidden h-2.5 w-2.5 transition sm:block ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul role="listbox" aria-label="Currency" className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-2xl shadow-black/20">
          {CURRENCIES.map((c) => (
            <li key={c.code}>
              <button
                type="button"
                role="option"
                aria-selected={c.code === current}
                onClick={() => {
                  setCurrency(c.code);
                  track("currency_change", { currency: c.code });
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-surface-2 ${c.code === current ? "bg-surface-2" : ""}`}
              >
                <Flag code={c.code} />
                <span className="w-10 font-semibold">{c.code}</span>
                <span className="flex-1 text-muted">{c.label}</span>
                {c.code === current && <span className="text-gold">✓</span>}
              </button>
            </li>
          ))}
          <li className="px-3 pt-2 pb-1 text-[11px] leading-snug text-muted">Approximate conversions. Bills are charged in USD.</li>
        </ul>
      )}
    </div>
  );
}
