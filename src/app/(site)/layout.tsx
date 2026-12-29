import Link from "next/link";
import AuthNav from "@/components/AuthNav";
import ChatWidget from "@/components/ChatWidget";
import CurrencySelect from "@/components/CurrencySelect";
import OfferBar from "@/components/OfferBar";
import ThemeToggle from "@/components/ThemeToggle";
import Tracker from "@/components/Tracker";
import { CallLink, DirectionsLink, ReserveLink } from "@/components/Actions";
import { RESTAURANT, fullAddress, hoursSummary } from "@/lib/restaurant";
import { ldJson, restaurantJsonLd } from "@/lib/schema";
import { SITE_ID, THEME_INIT } from "@/lib/theme";

const NAV = [
  { href: "/menu", label: "Menu" },
  { href: "/gallery", label: "Gallery" },
  { href: "/rooftop", label: "Rooftop" },
  { href: "/#offers", label: "Offers" },
  { href: "/#visit", label: "Visit" },
];

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div id={SITE_ID} className="site min-h-screen font-sans" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(restaurantJsonLd()) }} />
      <Tracker />

      <OfferBar />

      <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5 lg:px-8">
          <Link href="/" className="group flex shrink-0 items-baseline gap-1 font-display text-[23px] leading-none font-semibold tracking-tight sm:text-[28px]">
            Olive <span className="font-normal italic text-gold">&amp;</span> Ember
          </Link>
          <nav className="hidden items-center gap-6 text-[13px] xl:gap-7 font-medium tracking-[0.14em] uppercase lg:flex">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-muted transition hover:text-fg">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/manage"
              aria-label="My booking"
              title="Find, track or change your booking"
              className="hidden h-10 items-center gap-2 rounded-full border border-line px-3 text-[12px] font-semibold tracking-[0.12em] text-fg uppercase transition hover:border-gold lg:flex"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
                <path d="M9 6v12" strokeDasharray="2 2" />
              </svg>
              <span className="hidden whitespace-nowrap xl:inline">My booking</span>
            </Link>
            <AuthNav />
            <CurrencySelect />
            <ThemeToggle className="text-fg" />
            <ReserveLink className="rounded-full bg-primary px-4 py-2.5 text-[12px] font-semibold tracking-[0.12em] text-primary-fg uppercase transition hover:opacity-90 sm:px-5 sm:text-[13px]">
              Reserve
            </ReserveLink>
          </div>
        </div>
        <nav aria-label="Sections" className="flex gap-1 overflow-x-auto border-t border-line/70 px-3 py-1.5 text-[12px] font-medium tracking-[0.12em] uppercase lg:hidden">
          <Link href="/manage" className="shrink-0 rounded-full border border-gold/50 px-3 py-1.5 text-gold transition hover:text-fg">
            My booking
          </Link>
          <AuthNav variant="row" />
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 rounded-full px-3 py-1.5 text-muted transition hover:text-fg">
              {n.label}
            </Link>
          ))}
        </nav>
      </header>

      <main>{children}</main>

      <footer className="mt-28 bg-[#0e0d0b] text-[#d9cfbe]">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1.4fr] lg:px-8">
          <div>
            <p className="font-display text-4xl text-white">
              Olive <span className="italic text-gold-400">&amp;</span> Ember
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#a69d8e]">{RESTAURANT.tagline}. Cooking over oak and olive wood since 2019.</p>
            <ReserveLink className="mt-6 inline-block rounded-full border border-gold-400/60 px-6 py-2.5 text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase transition hover:bg-gold-400 hover:text-[#14120e]">
              Book a table
            </ReserveLink>
            <Link href="/manage" className="mt-3 block text-sm text-[#a69d8e] underline decoration-white/30 underline-offset-4 hover:text-gold-300">Manage a booking</Link>
          </div>
          <div className="text-sm">
            <p className="text-xs font-semibold tracking-[0.25em] text-gold-400 uppercase">Visit</p>
            <p className="mt-4 leading-relaxed">{fullAddress()}</p>
            <DirectionsLink query={`${RESTAURANT.name} ${fullAddress()}`} className="mt-2 inline-block underline decoration-white/30 underline-offset-4 hover:decoration-gold-400">
              Get directions
            </DirectionsLink>
            <p className="mt-3">
              <CallLink phone={RESTAURANT.phone} e164={RESTAURANT.phoneE164} className="underline decoration-white/30 underline-offset-4 hover:decoration-gold-400" />
            </p>
            <p className="mt-1 text-[#a69d8e]">{RESTAURANT.email}</p>
          </div>
          <div className="text-sm">
            <p className="text-xs font-semibold tracking-[0.25em] text-gold-400 uppercase">Hours</p>
            <ul className="mt-4 space-y-1.5">
              {hoursSummary().map((h) => (
                <li key={h.day} className="grid grid-cols-[6.5rem_1fr] gap-3">
                  <span className="text-[#a69d8e]">{h.day}</span>
                  <span className={h.text === "Closed" ? "text-[#a69d8e]" : ""}>{h.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 px-5 py-5 text-center text-xs leading-relaxed text-[#8a8174]">
          Portfolio demo of an AI restaurant host. {RESTAURANT.name} is fictional and bookings aren&apos;t real. Photos from Unsplash.
          <br />
          Built by Ram Kumar S. · Next.js, Gemini and Supabase on free tiers ·{" "}
          <Link href="/admin" className="underline underline-offset-2 hover:text-gold-300">Owner dashboard</Link>
        </div>
      </footer>

      <ChatWidget />
    </div>
  );
}
