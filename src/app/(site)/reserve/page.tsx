import type { Metadata } from "next";
import { Suspense } from "react";
import ReservationForm from "@/components/ReservationForm";
import { AskOliveButton } from "@/components/Actions";
import { POLICIES, RESERVATION_RULES, RESTAURANT } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Reserve a table",
  description: `Book a table at ${RESTAURANT.name} online for up to ${RESERVATION_RULES.maxPartyOnline} guests.`,
};

export default function ReservePage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-ember-600">Reservations</p>
        <h1 className="mt-2 font-display text-5xl font-semibold text-olive-900">Book a table</h1>
        <p className="mt-4 text-stone-600">{POLICIES.reservations}</p>
        <ul className="mt-6 space-y-2 text-sm text-stone-600">
          <li>· {POLICIES.latePolicy}</li>
          <li>· {POLICIES.cancellation}</li>
          <li>· {POLICIES.walkIns}</li>
        </ul>
        <div className="mt-8 rounded-2xl bg-sand p-5">
          <p className="font-semibold text-olive-900">Prefer to chat?</p>
          <p className="mt-1 text-sm text-stone-600">Tell Olive what you&apos;re after (&quot;patio for 3 Friday around 8&quot;) and she&apos;ll find the closest free time.</p>
          <AskOliveButton prefill="Patio table for 3 this Friday around 8pm" className="mt-3 rounded-full bg-olive-800 px-5 py-2 text-sm font-semibold text-white hover:bg-olive-900">
            Book with Olive
          </AskOliveButton>
        </div>
      </div>
      <Suspense fallback={<div className="min-h-[520px] animate-pulse rounded-3xl bg-white/60 ring-1 ring-stone-200" />}>
        <ReservationForm maxParty={RESERVATION_RULES.maxPartyOnline} phone={RESTAURANT.phone} />
      </Suspense>
    </div>
  );
}
