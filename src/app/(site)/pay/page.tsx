import type { Metadata } from "next";
import { Suspense } from "react";
import PayClient from "@/components/PayClient";

export const metadata: Metadata = { title: "Pay booking token", robots: { index: false } };

export default function PayPage() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16 lg:py-24">
      <p className="eyebrow">Booking token</p>
      <h1 className="mt-4 font-display text-5xl leading-none font-medium sm:text-6xl">Secure your <span className="italic text-gold">table</span></h1>
      <Suspense fallback={<div className="mt-10 h-80 animate-pulse rounded-[28px] border border-line bg-surface" />}>
        <PayClient />
      </Suspense>
    </div>
  );
}
