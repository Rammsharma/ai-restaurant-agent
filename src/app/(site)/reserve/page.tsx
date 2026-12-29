import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { PriceText } from "@/components/Price";
import ReservationForm from "@/components/ReservationForm";
import { AskOliveButton } from "@/components/Actions";
import { POLICIES, RESERVATION_RULES, RESTAURANT, preorderMenu } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Reserve a table",
  description: `Book a table at ${RESTAURANT.name} online for up to ${RESERVATION_RULES.maxPartyOnline} guests.`,
};

export default function ReservePage() {
  return (
    <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:px-8 lg:py-20">
      <div>
        <p className="eyebrow">Reservations</p>
        <h1 className="mt-4 font-display text-6xl leading-none font-medium sm:text-7xl">
          Book a <span className="italic text-gold">table</span>
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-muted">{POLICIES.reservations}</p>

        <div className="relative mt-10 aspect-[16/10] overflow-hidden rounded-[24px]">
          <Image src="/images/dining.jpg" alt="A set table by candlelight" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
        </div>

        <ul className="mt-8 space-y-3 text-[15px] text-muted">
          {[POLICIES.latePolicy, POLICIES.cancellation, POLICIES.tokens, POLICIES.walkIns].map((p) => (
            <li key={p} className="flex gap-3">
              <span className="mt-0.5 text-gold">✦</span>
              <span><PriceText text={p} /></span>
            </li>
          ))}
        </ul>

        <div className="mt-8 rounded-[20px] border border-line bg-surface p-6">
          <p className="font-display text-2xl font-medium">Prefer to chat?</p>
          <p className="mt-1 text-sm leading-relaxed text-muted">Tell Olive what you&apos;re after (&quot;patio for 3 Friday around 8&quot;) and she&apos;ll find the closest free time.</p>
          <AskOliveButton prefill="Patio table for 3 this Friday around 8pm" className="mt-4 rounded-full bg-primary px-6 py-3 text-xs font-semibold tracking-[0.18em] text-primary-fg uppercase transition hover:opacity-90">
            Book with Olive
          </AskOliveButton>
        </div>
      </div>
      <div className="lg:sticky lg:top-28 lg:self-start">
        <Suspense fallback={<div className="min-h-[620px] animate-pulse rounded-[28px] border border-line bg-surface" />}>
          <ReservationForm maxParty={RESERVATION_RULES.maxPartyOnline} phone={RESTAURANT.phone} timezone={RESTAURANT.timezone} holdPolicy={POLICIES.latePolicy} menu={preorderMenu()} tokenNote={POLICIES.tokens} />
        </Suspense>
      </div>
    </div>
  );
}
