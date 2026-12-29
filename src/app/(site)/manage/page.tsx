import type { Metadata } from "next";
import { Suspense } from "react";
import ManageBooking from "@/components/ManageBooking";
import { PriceText } from "@/components/Price";
import { POLICIES, RESERVATION_RULES, RESTAURANT, preorderMenu } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Manage your booking",
  description: `Change, add food to, or cancel a booking at ${RESTAURANT.name}.`,
  robots: { index: false },
};

export default function ManagePage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16 lg:py-20">
      <p className="eyebrow">Your booking</p>
      <h1 className="mt-4 font-display text-5xl leading-none font-medium sm:text-6xl">Manage your <span className="italic text-gold">booking</span></h1>
      <p className="mt-5 max-w-2xl text-muted"><PriceText text={POLICIES.tokens} /></p>
      <Suspense fallback={<div className="mt-10 h-64 animate-pulse rounded-[28px] border border-line bg-surface" />}>
        <ManageBooking menu={preorderMenu()} maxParty={RESERVATION_RULES.maxPartyOnline} tokenNote="Credited to your bill." />
      </Suspense>
    </div>
  );
}
