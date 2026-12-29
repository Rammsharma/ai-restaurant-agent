import type { Metadata } from "next";
import Image from "next/image";
import { AskOliveButton } from "@/components/Actions";
import EventInquiryForm from "@/components/EventInquiryForm";
import { Price } from "@/components/Price";
import { ROOFTOP_PACKAGES } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Rooftop parties & private events",
  description: "Book our rooftop with a skyline view of downtown Austin for birthdays, anniversaries, engagements and team nights. 15 to 100 guests, private bar, packages from $45 per guest.",
};

const FEATURES = [
  ["Skyline view", "Downtown Austin lights up right in front of you, best at sunset."],
  ["Private bar", "Your own bartender, signature cocktails and mocktails."],
  ["All-weather", "Retractable canopy and heaters, so it works year round."],
  ["Five kitchens", "Tandoor, wok, grill and wood oven: a menu for every guest."],
];

const PHOTOS = ["/images/rooftop.jpg", "/images/rooftop-party.jpg", "/images/rooftop-lounge.jpg", "/images/birthday-cake.jpg"];

export default function RooftopPage() {
  return (
    <>
      <section className="relative isolate flex min-h-[78svh] items-end overflow-hidden text-white">
        <Image src="/images/rooftop-night.jpg" alt="The rooftop at night with the downtown Austin skyline" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="hero-shade absolute inset-0 -z-10" />
        <div className="mx-auto w-full max-w-7xl px-5 pt-32 pb-16 lg:px-8 lg:pb-20">
          <p className="eyebrow rise !text-gold-300">The Rooftop · Private events</p>
          <h1 className="rise rise-2 mt-6 max-w-4xl font-display text-[clamp(3rem,7vw,6.5rem)] leading-[0.95] font-medium">
            Celebrate above
            <br />
            <span className="italic text-gold-300">the city lights.</span>
          </h1>
          <p className="rise rise-3 mt-6 max-w-xl text-lg text-white/80">Birthdays, anniversaries, engagements and team nights with an incredible view of downtown Austin. 15 to 100 guests.</p>
          <div className="rise rise-3 mt-10 flex flex-wrap gap-4">
            <a href="#enquire" className="rounded-full bg-gold-400 px-8 py-4 text-xs font-semibold tracking-[0.2em] text-[#14120e] uppercase transition hover:bg-gold-300">Book the Rooftop</a>
            <a href="#packages" className="rounded-full border border-white/40 px-8 py-4 text-xs font-semibold tracking-[0.2em] uppercase backdrop-blur-sm transition hover:bg-white/10">See packages</a>
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto grid max-w-7xl grid-cols-2 px-5 lg:grid-cols-4 lg:px-8">
          {[
            ["60 seated", "100 standing"],
            ["5 pm – 11 pm", "Every day we're open"],
            ["From $45", "Per guest, all-inclusive"],
            ["2 days' notice", "Book up to a year ahead"],
          ].map(([a, b], i) => (
            <div key={a} className={`py-8 ${i % 2 ? "pl-6" : "pr-6"} lg:px-8 ${i > 0 ? "lg:border-l lg:border-line" : "lg:pl-0"}`}>
              <p className="font-display text-2xl font-medium">{a.startsWith("From $") ? <>From <Price usd={45} /></> : a}</p>
              <p className="mt-1 text-sm text-muted">{b}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <div>
          <p className="eyebrow">Why the Rooftop</p>
          <h2 className="mt-4 font-display text-5xl leading-tight font-medium sm:text-6xl">An incredible view, <span className="italic text-gold">all to yourselves</span></h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            {FEATURES.map(([t, d]) => (
              <div key={t}>
                <p className="flex items-center gap-2 font-display text-2xl font-medium"><span className="text-base text-gold">✦</span>{t}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {PHOTOS.map((src, i) => (
            <div key={src} className={`relative overflow-hidden rounded-[22px] ${i === 0 ? "col-span-2 aspect-[16/9]" : "aspect-square"} ${i === 3 ? "hidden sm:block" : ""}`}>
              <Image src={src} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
            </div>
          ))}
        </div>
      </section>

      <section id="packages" className="scroll-mt-28 bg-surface-2/60 py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <p className="eyebrow">Packages</p>
          <h2 className="mt-4 font-display text-5xl leading-tight font-medium sm:text-6xl">Pick your celebration</h2>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ROOFTOP_PACKAGES.map((p) => (
              <article key={p.id} className="flex flex-col overflow-hidden rounded-[24px] border border-line bg-surface">
                <div className="relative aspect-[4/3]">
                  <Image src={p.image} alt="" fill sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-display text-[26px] leading-tight font-medium">{p.name}</h3>
                  <p className="mt-2">
                    <Price usd={p.pricePerGuest} className="font-display text-3xl text-gold" />
                    <span className="text-sm text-muted"> / guest · min {p.minGuests}</span>
                  </p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm text-muted">
                    {p.includes.map((x) => (
                      <li key={x} className="flex gap-2"><span className="text-gold">✓</span>{x}</li>
                    ))}
                  </ul>
                  <a href="#enquire" className="mt-6 rounded-full border border-fg/20 py-3 text-center text-xs font-semibold tracking-[0.18em] uppercase transition hover:border-gold hover:text-gold">Choose</a>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-6 text-sm text-muted">Prices exclude tax and a 20% service charge. Custom menus and décor on request.</p>
        </div>
      </section>

      <section id="enquire" className="mx-auto grid max-w-7xl scroll-mt-28 gap-12 px-5 py-24 lg:grid-cols-[1fr_1.2fr] lg:px-8">
        <div>
          <p className="eyebrow">Book the Rooftop</p>
          <h2 className="mt-4 font-display text-5xl leading-tight font-medium">Tell us about your party</h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">Share the date and headcount and our events team will send availability and a proposal within one business day.</p>
          <div className="mt-8 rounded-[20px] border border-line bg-surface p-6">
            <p className="font-display text-2xl font-medium">Rather ask first?</p>
            <p className="mt-1 text-sm text-muted">Olive can answer questions about the Rooftop and pass your details to the team.</p>
            <AskOliveButton prefill="I want to book the rooftop for a birthday party" className="mt-4 rounded-full bg-primary px-6 py-3 text-xs font-semibold tracking-[0.18em] text-primary-fg uppercase transition hover:opacity-90">Ask Olive</AskOliveButton>
          </div>
        </div>
        <EventInquiryForm />
      </section>
    </>
  );
}
