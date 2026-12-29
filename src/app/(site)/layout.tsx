import Link from "next/link";
import ChatWidget from "@/components/ChatWidget";
import Tracker from "@/components/Tracker";
import { CallLink, DirectionsLink, ReserveLink } from "@/components/Actions";
import { RESTAURANT, fullAddress, hoursSummary } from "@/lib/restaurant";
import { ldJson, restaurantJsonLd } from "@/lib/schema";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(restaurantJsonLd()) }} />
      <Tracker />

      <div className="bg-ink px-4 py-1.5 text-center text-xs text-stone-300">
        Portfolio demo of an AI restaurant host. {RESTAURANT.name} is fictional and bookings aren&apos;t real.
      </div>

      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-cream/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link href="/" className="font-display text-2xl font-semibold tracking-tight text-olive-900">
            Olive <span className="text-ember-500">&amp;</span> Ember
          </Link>
          <nav className="flex items-center gap-1 text-sm font-medium sm:gap-2">
            <Link href="/menu" className="rounded-full px-3 py-2 hover:bg-sand">Menu</Link>
            <Link href="/#visit" className="hidden rounded-full px-3 py-2 hover:bg-sand sm:block">Visit</Link>
            <Link href="/#faq" className="hidden rounded-full px-3 py-2 hover:bg-sand sm:block">FAQ</Link>
            <ReserveLink className="rounded-full bg-olive-800 px-4 py-2 text-white hover:bg-olive-900">Reserve</ReserveLink>
          </nav>
        </div>
      </header>

      <main>{children}</main>

      <footer className="mt-24 bg-olive-900 text-olive-100">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-3">
          <div>
            <p className="font-display text-2xl text-white">Olive &amp; Ember</p>
            <p className="mt-2 text-sm text-olive-100/80">{RESTAURANT.tagline}.</p>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Visit</p>
            <p className="mt-2">{fullAddress()}</p>
            <DirectionsLink query={`${RESTAURANT.name} ${fullAddress()}`} className="mt-1 inline-block underline underline-offset-4">Get directions</DirectionsLink>
            <p className="mt-3">
              <CallLink phone={RESTAURANT.phone} e164={RESTAURANT.phoneE164} className="underline underline-offset-4" />
            </p>
          </div>
          <div className="text-sm">
            <p className="font-semibold text-white">Hours</p>
            <ul className="mt-2 space-y-1">
              {hoursSummary().map((h) => (
                <li key={h.day} className="flex gap-3">
                  <span className="w-24 shrink-0 text-olive-100/70">{h.day}</span>
                  <span>{h.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-4 text-center text-xs text-olive-100/60">
          Built by Ram Kumar S. · Next.js, Gemini and MongoDB on free tiers ·{" "}
          <Link href="/admin" className="underline underline-offset-2">Owner dashboard</Link>
        </div>
      </footer>

      <ChatWidget />
    </>
  );
}
