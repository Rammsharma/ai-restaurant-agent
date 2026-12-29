import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import GalleryGrid from "@/components/GalleryGrid";
import { ReserveLink } from "@/components/Actions";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos of our food, cocktails, dining rooms, rooftop and the birthdays, anniversaries and parties we host.",
};

export default function GalleryPage() {
  return (
    <>
      <section className="relative isolate overflow-hidden text-white">
        <Image src="/images/rooftop-sunset.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="hero-shade absolute inset-0 -z-10" />
        <div className="mx-auto max-w-7xl px-5 pt-28 pb-16 lg:px-8">
          <p className="eyebrow !text-gold-300">Gallery</p>
          <h1 className="mt-5 font-display text-6xl leading-none font-medium sm:text-7xl">
            A look <span className="italic text-gold-300">inside</span>
          </h1>
          <p className="mt-5 max-w-xl text-white/80">Plates from five kitchens, cocktails from the rooftop bar, and the birthdays, anniversaries and celebrations we&apos;ve been lucky to host.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
        <GalleryGrid />
      </section>

      <section className="mx-auto max-w-7xl px-5 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-[28px] border border-line bg-surface p-8 sm:flex-row sm:items-center sm:p-10">
          <div>
            <p className="font-display text-3xl font-medium">Planning a celebration?</p>
            <p className="mt-1 text-muted">Birthdays, anniversaries and team nights on the Rooftop, for 15 to 100 guests.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/rooftop" className="rounded-full bg-primary px-7 py-3.5 text-xs font-semibold tracking-[0.18em] text-primary-fg uppercase transition hover:opacity-90">Book the Rooftop</Link>
            <ReserveLink className="rounded-full border border-fg/20 px-7 py-3.5 text-xs font-semibold tracking-[0.18em] uppercase transition hover:border-fg/60">Reserve a table</ReserveLink>
          </div>
        </div>
      </section>
    </>
  );
}
