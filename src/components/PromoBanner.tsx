"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { PublicOffer } from "@/lib/offersPublic";
import { toast } from "@/lib/popup";
import { useOffers } from "@/lib/useOffers";
import OfferImage, { THEME_STYLE } from "./OfferImage";
import { PriceText } from "./Price";

/** One promo banner: photo, theme colour, headline and the code to copy. */
export function PromoCard({ offer, compact = false }: { offer: PublicOffer; compact?: boolean }) {
  const t = THEME_STYLE[offer.theme] ?? THEME_STYLE.gold;
  const code = offer.coupon?.code;

  async function copy() {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      void toast("success", `${code} copied`);
    } catch {
      void toast("info", `Your code: ${code}`);
    }
  }

  return (
    <article className={`group relative isolate overflow-hidden rounded-[28px] text-white ${compact ? "min-h-[260px]" : "min-h-[340px] sm:min-h-[380px]"}`}>
      <OfferImage src={offer.image} sizes="(min-width: 1280px) 1200px, 100vw" className="-z-20 object-cover transition duration-[1.6s] group-hover:scale-105" />
      <div className={`absolute inset-0 -z-10 bg-gradient-to-r ${t.shade}`} />
      <div className={`flex h-full flex-col justify-center ${compact ? "p-6" : "p-7 sm:p-12"} max-w-2xl`}>
        {offer.badge && (
          <span className={`w-fit rounded-full border ${t.ring} bg-black/25 px-3 py-1 text-[11px] font-semibold tracking-[0.22em] uppercase backdrop-blur ${t.accent}`}>{offer.badge}</span>
        )}
        <h3 className={`mt-4 font-display font-medium leading-[1.05] ${compact ? "text-3xl" : "text-4xl sm:text-6xl"}`}><PriceText text={offer.title} /></h3>
        <p className={`mt-2 text-sm tracking-wide ${t.accent}`}><PriceText text={offer.when} /></p>
        <p className={`mt-3 max-w-lg leading-relaxed text-white/85 ${compact ? "text-sm" : "text-[15px]"}`}><PriceText text={offer.detail} /></p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {code && (
            <button
              type="button"
              onClick={copy}
              title="Copy code"
              className={`flex items-center gap-3 rounded-full border-2 border-dashed ${t.ring} bg-black/30 text-white py-2 pr-4 pl-5 backdrop-blur transition hover:bg-black/45`}
            >
              <span className="font-mono text-lg font-semibold tracking-[0.18em]">{code}</span>
              <span className="text-[10px] font-semibold tracking-[0.18em] text-white/70 uppercase">Copy</span>
            </button>
          )}
          <Link
            href={code ? `/reserve?promo=${encodeURIComponent(code)}` : "/reserve"}
            className={`rounded-full px-6 py-3 text-xs font-semibold tracking-[0.18em] uppercase transition hover:opacity-90 ${t.chip}`}
          >
            {code ? `Book with ${code}` : "Reserve now"}
          </Link>
        </div>
        {offer.coupon && (
          <p className="mt-3 text-xs text-white/60">
            <PriceText text={offer.coupon.label} />
            {offer.coupon.newCustomersOnly ? " · first booking only" : ""} · one use per guest
            {offer.coupon.minGuests ? ` · ${offer.coupon.minGuests}+ guests` : ""}
          </p>
        )}
      </div>
    </article>
  );
}

/** The home page promo banners (offers marked "show on home"); rotates when there are several. */
export default function PromoBanner() {
  const offers = useOffers()?.filter((o) => o.showOnHome) ?? [];
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = offers.length;

  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, paused]);

  if (n === 0) return null;
  const current = offers[i % n];

  return (
    <section aria-label="Current promotions" className="mx-auto max-w-7xl px-5 pt-16 lg:px-8" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <PromoCard key={current.id} offer={current} />
      {n > 1 && (
        <div className="mt-4 flex justify-center gap-2">
          {offers.map((o, k) => (
            <button
              key={o.id}
              onClick={() => setI(k)}
              aria-label={`Show offer: ${o.title}`}
              aria-current={k === i % n}
              className={`h-2 rounded-full transition-all ${k === i % n ? "w-8 bg-gold" : "w-2 bg-line hover:bg-muted"}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
