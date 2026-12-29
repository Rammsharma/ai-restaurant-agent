"use client";

import Link from "next/link";
import { activeOffers } from "@/lib/restaurant";
import { useToday } from "@/lib/useToday";
import { convertText } from "@/lib/currency";
import { useCurrency } from "@/lib/useCurrency";

// Scrolling announcement bar with the current offers. Hover pauses it.
export default function OfferBar() {
  const offers = activeOffers(useToday());
  const currency = useCurrency();
  const items = [...offers, ...offers]; // doubled so the loop is seamless

  return (
    <div className="relative overflow-hidden border-b border-white/10 bg-[#0e0d0b] text-[13px] text-[#e9dfcc]">
      <span className="absolute inset-y-0 left-0 z-10 flex items-center border-r border-white/10 bg-[#0e0d0b] pr-4 pl-4 shadow-[12px_0_16px_#0e0d0b] text-[10px] font-semibold tracking-[0.25em] text-[#8a8174] uppercase">
        Demo site
      </span>
      <div className="marquee flex w-max gap-12 py-2.5 pl-40">
        {items.map((o, i) => (
          <Link key={`${o.id}-${i}`} href={`/#offers`} className="flex items-center gap-3 whitespace-nowrap hover:text-gold-300" aria-hidden={i >= offers.length}>
            <span className="text-gold-400">✦</span>
            {convertText(o.banner, currency)}
          </Link>
        ))}
      </div>
    </div>
  );
}
