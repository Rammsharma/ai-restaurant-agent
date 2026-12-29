"use client";

import { AskOliveButton, ReserveLink } from "@/components/Actions";
import { PriceText } from "@/components/Price";
import { useOffers } from "@/lib/useOffers";
import OfferImage from "./OfferImage";

// Offer cards from the dashboard; offers past their end date drop off automatically.
export default function OfferCards() {
  const loaded = useOffers();
  if (!loaded) return <div className="mt-12 h-[460px] animate-pulse rounded-[28px] bg-surface-2" />;
  // Promo-code offers have their own banner on the home page.
  const offers = loaded.filter((o) => !o.showOnHome);
  const [lead, ...rest] = offers;

  return (
    <div className="mt-12 grid gap-5 lg:grid-cols-2">
      {lead && (
        <article className="group relative min-h-[460px] overflow-hidden rounded-[28px] lg:row-span-3">
          <OfferImage src={lead.image} sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover transition duration-[1.6s] group-hover:scale-105" />
          <div className="card-shade absolute inset-0" />
          <div className="absolute inset-x-0 bottom-0 p-8 text-white sm:p-10">
            <span className="inline-block rounded-full border border-gold-300/50 bg-black/30 px-3 py-1 text-[11px] font-semibold tracking-[0.22em] text-gold-300 uppercase backdrop-blur">
              {lead.badge ?? (lead.endsOn ? "Limited time" : "Featured")}
            </span>
            <h3 className="mt-4 font-display text-4xl leading-tight font-medium sm:text-5xl"><PriceText text={lead.title} /></h3>
            <p className="mt-2 text-sm tracking-wide text-gold-300"><PriceText text={lead.when} /></p>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-white/85"><PriceText text={lead.detail} /></p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ReserveLink className="rounded-full bg-gold-400 px-6 py-3 text-xs font-semibold tracking-[0.18em] text-[#14120e] uppercase transition hover:bg-gold-300">Reserve now</ReserveLink>
              <AskOliveButton prefill={`Tell me about the ${lead.title} offer`} className="rounded-full border border-white/40 px-6 py-3 text-xs font-semibold tracking-[0.18em] uppercase transition hover:bg-white/10">
                Ask Olive
              </AskOliveButton>
            </div>
          </div>
        </article>
      )}
      {rest.map((o) => (
        <article key={o.id} className="group grid overflow-hidden rounded-[28px] border border-line bg-surface sm:grid-cols-[200px_1fr]">
          <div className="relative min-h-[180px]">
            <OfferImage src={o.image} sizes="(min-width: 640px) 200px, 100vw" className="object-cover transition duration-[1.2s] group-hover:scale-105" />
          </div>
          <div className="flex flex-col justify-center p-6">
            <p className="text-[11px] font-semibold tracking-[0.22em] text-gold uppercase"><PriceText text={o.when} /></p>
            <h3 className="mt-2 font-display text-[28px] leading-tight font-medium"><PriceText text={o.title} /></h3>
            <p className="mt-2 text-sm leading-relaxed text-muted"><PriceText text={o.detail} /></p>
          </div>
        </article>
      ))}
    </div>
  );
}
