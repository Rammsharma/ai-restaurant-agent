import Image from "next/image";
import Link from "next/link";
import { AskOliveButton, CallLink, DirectionsLink, ReserveLink } from "@/components/Actions";
import OfferCards from "@/components/OfferCards";
import PromoBanner from "@/components/PromoBanner";
import { ItemVegMark } from "@/components/VegMark";
import { Price, PriceText } from "@/components/Price";
import { FAQS, MENU, POLICIES, RESTAURANT, fullAddress, hoursSummary, menuImage } from "@/lib/restaurant";
import { faqJsonLd, ldJson } from "@/lib/schema";

const SIGNATURE_IDS = ["butter-chicken", "masala-dosa", "chilli-chicken", "smash-burger", "lamb-shoulder", "chicken-biryani"];
const signature = SIGNATURE_IDS.map((id) => MENU.find((m) => m.id === id)!).filter(Boolean);

const SPACES = [
  { image: "/images/interior.jpg", title: "The Dining Room", text: "Velvet banquettes, low amber light and a view of the open hearth." },
  { image: "/images/lounge.jpg", title: "The Olive Room", text: "Private dining for up to 30, for birthdays, rehearsal dinners and team nights." },
  { image: "/images/rooftop.jpg", title: "The Rooftop", text: "Skyline views for private parties of 15 to 100, with its own bar." },
  { image: "/images/bar.jpg", title: "The Bar", text: "Smoked cocktails, Greek wines and Golden Hour from 5 pm." },
];

const FACTS = [
  ["Since 2019", "East Austin"],
  ["5 cuisines", "Tandoor, wok, grill & wood oven"],
  ["Rooftop", "Private parties up to 100"],
  ["6 days a week", "Brunch, lunch & dinner"],
];

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqJsonLd()) }} />

      {/* Hero */}
      <section className="relative isolate -mt-px flex min-h-[calc(100svh-7rem)] items-end overflow-hidden text-white">
        <Image src="/images/hero.jpg" alt="The candlelit dining room at Olive & Ember" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="hero-shade absolute inset-0 -z-10" />
        <div className="mx-auto w-full max-w-7xl px-5 pt-32 pb-16 lg:px-8 lg:pb-24">
          <p className="eyebrow rise !text-gold-300">East Austin · Est. 2019</p>
          <h1 className="rise rise-2 mt-6 max-w-4xl font-display text-[clamp(3.2rem,8vw,7.5rem)] leading-[0.95] font-medium tracking-tight">
            Global flavours,
            <br />
            <span className="italic text-gold-300">cooked over fire.</span>
          </h1>
          <p className="rise rise-3 mt-6 max-w-xl text-lg leading-relaxed text-white/80">
            Butter chicken from the tandoor, dosas off the tawa, wok-fired noodles, smash burgers and Mediterranean mezze, served by candlelight in East Austin.
          </p>
          <div className="rise rise-3 mt-10 flex flex-wrap items-center gap-4">
            <ReserveLink className="rounded-full bg-gold-400 px-8 py-4 text-xs font-semibold tracking-[0.2em] text-[#14120e] uppercase transition hover:bg-gold-300">
              Reserve a table
            </ReserveLink>
            <Link href="/menu" className="rounded-full border border-white/40 px-8 py-4 text-xs font-semibold tracking-[0.2em] uppercase backdrop-blur-sm transition hover:bg-white/10">
              View the menu
            </Link>
            <AskOliveButton className="group flex items-center gap-3 px-2 py-2 text-sm text-white/85 hover:text-white">
              <span className="relative grid h-10 w-10 place-items-center rounded-full bg-white/10 ring-1 ring-white/30 backdrop-blur">
                <span className="absolute inset-0 animate-ping rounded-full ring-1 ring-gold-300/40" />
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" strokeLinejoin="round" /></svg>
              </span>
              Ask Olive, our AI host
            </AskOliveButton>
          </div>
        </div>
      </section>

      {/* Facts strip */}
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-7xl grid-cols-2 px-5 lg:grid-cols-4 lg:px-8">
          {FACTS.map(([a, b], i) => (
            <div key={a} className={`py-8 ${i % 2 ? "pl-6" : "pr-6"} lg:px-8 ${i > 0 ? "lg:border-l lg:border-line" : "lg:pl-0"}`}>
              <p className="font-display text-2xl font-medium">{a}</p>
              <p className="mt-1 text-sm text-muted">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Promo banners (managed in the dashboard's Offers tab) */}
      <PromoBanner />

      {/* Offers */}
      <section id="offers" className="mx-auto max-w-7xl scroll-mt-28 px-5 py-24 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Offers &amp; occasions</p>
            <h2 className="mt-4 font-display text-5xl leading-tight font-medium sm:text-6xl">This season at the hearth</h2>
          </div>
          <AskOliveButton prefill="What offers do you have this week?" className="text-sm font-medium text-gold underline decoration-gold/40 underline-offset-[6px] hover:decoration-gold">
            Ask Olive what&apos;s on this week →
          </AskOliveButton>
        </div>
        <OfferCards />
      </section>

      {/* Signature dishes */}
      <section className="bg-surface-2/60 py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Signature dishes</p>
              <h2 className="mt-4 font-display text-5xl leading-tight font-medium sm:text-6xl">From the fire</h2>
            </div>
            <Link href="/menu" className="rounded-full border border-fg/20 px-6 py-3 text-xs font-semibold tracking-[0.2em] uppercase transition hover:border-fg/60">
              Full menu
            </Link>
          </div>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {signature.map((m) => (
              <article key={m.id} className="group">
                <div className="relative aspect-[4/3] overflow-hidden rounded-[24px]">
                  <Image src={menuImage(m.id)} alt={m.name} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-[1.2s] group-hover:scale-[1.06]" />
                  <span className="absolute top-4 left-4 rounded-full bg-black/45 px-3 py-1 text-[11px] font-medium tracking-[0.18em] text-white uppercase backdrop-blur">{m.cuisine}</span>
                </div>
                <div className="mt-5 flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-[28px] leading-tight font-medium"><ItemVegMark item={m} size={15} className="mr-2 -translate-y-0.5 align-middle" />{m.name}</h3>
                  <Price usd={m.price} className="shrink-0 font-display text-2xl text-gold" />
                </div>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted"><PriceText text={m.description} /></p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-24 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] lg:aspect-[5/6]">
          <Image src="/images/chef.jpg" alt="Our cooks working the wood-fired oven" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <div>
          <p className="eyebrow">Our kitchen</p>
          <h2 className="mt-4 font-display text-5xl leading-[1.05] font-medium sm:text-6xl">
            Five kitchens.
            <br />
            <span className="italic text-gold">One fire.</span>
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-muted">
            A clay tandoor for naan and tikka, a roaring wok for Indo-Chinese, a hot tawa for dosas, an oak smoker for ribs and a wood oven for flatbreads, all burning from open to close.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            Our chefs come from Hyderabad, Chennai, Kolkata, Athens and Austin, and they cook the food they grew up with, using Texas produce.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-6 border-t border-line pt-8">
            {[
              ["900°", "Tandoor heat"],
              ["5", "Cuisines"],
              ["55+", "Dishes & drinks"],
            ].map(([n, l]) => (
              <div key={l}>
                <p className="font-display text-4xl text-gold">{n}</p>
                <p className="mt-1 text-sm text-muted">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Spaces */}
      <section id="spaces" className="scroll-mt-28 bg-[#0e0d0b] py-24 text-[#efe8dc]">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <p className="eyebrow !text-gold-400">The experience</p>
          <h2 className="mt-4 max-w-2xl font-display text-5xl leading-tight font-medium sm:text-6xl">Four rooms, one fire</h2>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {SPACES.map((s, i) => (
              <figure key={s.title} className={`group relative self-start overflow-hidden rounded-[24px] ${i % 2 ? "lg:mt-12" : ""}`}>
                <div className="relative aspect-[3/4]">
                  <Image src={s.image} alt={s.title} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-[1.4s] group-hover:scale-105" />
                  <div className="card-shade absolute inset-0" />
                </div>
                <figcaption className="absolute inset-x-0 bottom-0 p-6">
                  <p className="font-display text-2xl text-white">{s.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-white/70">{s.text}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Rooftop */}
      <section className="relative isolate overflow-hidden">
        <Image src="/images/rooftop-sunset.jpg" alt="Drinks on the rooftop at sunset over the city" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="hero-shade absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-7xl items-end gap-10 px-5 py-28 text-white lg:grid-cols-[1.3fr_1fr] lg:px-8">
          <div>
            <p className="eyebrow !text-gold-300">The Rooftop</p>
            <h2 className="mt-4 font-display text-5xl leading-[1.02] font-medium sm:text-7xl">
              Your party, <span className="italic text-gold-300">with an incredible view.</span>
            </h2>
            <p className="mt-5 max-w-xl text-lg text-white/80">Birthdays, anniversaries, engagements and team nights above the Austin skyline. 15 to 100 guests, private bar, packages from <Price usd={45} /> per guest.</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/rooftop" className="rounded-full bg-gold-400 px-8 py-4 text-xs font-semibold tracking-[0.2em] text-[#14120e] uppercase transition hover:bg-gold-300">Book the Rooftop</Link>
              <Link href="/gallery" className="rounded-full border border-white/40 px-8 py-4 text-xs font-semibold tracking-[0.2em] uppercase backdrop-blur-sm transition hover:bg-white/10">View gallery</Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {["/images/birthday.jpg", "/images/anniversary.jpg", "/images/rooftop-party.jpg", "/images/toast.jpg"].map((src) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-[18px] ring-1 ring-white/20">
                <Image src={src} alt="" fill sizes="(min-width: 1024px) 20vw, 45vw" className="object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI host */}
      <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
        <div className="grid items-center gap-12 overflow-hidden rounded-[32px] border border-line bg-surface p-8 sm:p-12 lg:grid-cols-[1.1fr_1fr] lg:p-16">
          <div>
            <p className="eyebrow">Meet Olive</p>
            <h2 className="mt-4 font-display text-5xl leading-tight font-medium">Your host, awake at 2 am</h2>
            <p className="mt-5 text-lg leading-relaxed text-muted">
              Olive is our AI host. She knows every dish and allergen, checks live tables, and books, moves or cancels reservations in seconds. Anything delicate goes straight to our team.
            </p>
            <ul className="mt-8 space-y-3 text-[15px]">
              {["Answers from our real menu and policies, never guesses", "Books, reschedules and cancels with your code", "Speaks your language, English, Español, Hindi and more"].map((t) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-1 text-gold">✦</span>
                  {t}
                </li>
              ))}
            </ul>
            <AskOliveButton prefill="Table for 2 on Friday around 8pm" className="mt-10 rounded-full bg-primary px-8 py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase transition hover:opacity-90">
              Chat with Olive
            </AskOliveButton>
          </div>
          <div className="rounded-[24px] border border-line bg-bg p-5 shadow-2xl shadow-black/10">
            <div className="flex items-center gap-3 border-b border-line pb-4">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gold-400 font-display text-xl text-[#14120e]">O</span>
              <div>
                <p className="text-sm font-semibold">Olive</p>
                <p className="flex items-center gap-1.5 text-xs text-muted"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Online now</p>
              </div>
            </div>
            <div className="space-y-3 pt-4 text-[15px] leading-relaxed">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-fg">Table for 4 Saturday around 7? One of us is vegan.</p>
              <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-surface-2 px-4 py-2.5">7:00 pm is free for 4 on Saturday. For vegan guests I&apos;d suggest the Falafel Bowl and the Ember-Roasted Cauliflower. Shall I book it?</p>
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-fg">Yes please, Priya, 512 555 0177</p>
              <div className="w-fit max-w-[90%] rounded-2xl rounded-bl-md border border-gold/40 bg-surface-2 px-4 py-3">
                <p className="text-[11px] font-semibold tracking-[0.2em] text-gold uppercase">Confirmed</p>
                <p className="mt-1">Saturday, 7:00 pm · 4 guests</p>
                <p className="font-mono text-sm text-muted">Code OE-7KQ2M</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Visit */}
      <section id="visit" className="mx-auto grid max-w-7xl scroll-mt-28 gap-12 px-5 lg:grid-cols-2 lg:px-8">
        <div>
          <p className="eyebrow">Visit us</p>
          <h2 className="mt-4 font-display text-5xl leading-tight font-medium sm:text-6xl">Hours &amp; location</h2>
          <p className="mt-6 text-lg">{fullAddress()}</p>
          <div className="mt-3 flex flex-wrap gap-6 text-sm font-medium text-gold">
            <DirectionsLink query={`${RESTAURANT.name} ${fullAddress()}`} className="underline decoration-gold/40 underline-offset-[6px] hover:decoration-gold">Get directions</DirectionsLink>
            <CallLink phone={RESTAURANT.phone} e164={RESTAURANT.phoneE164} className="underline decoration-gold/40 underline-offset-[6px] hover:decoration-gold" />
          </div>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {hoursSummary().map((h) => (
              <li key={h.day} className="flex justify-between gap-4 py-3.5 text-[15px]">
                <span className="font-medium">{h.day}</span>
                <span className={h.text === "Closed" ? "text-muted" : ""}>{h.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:mt-24">
          {[
            ["Parking", POLICIES.parking],
            ["Golden Hour", POLICIES.happyHour],
            ["Dogs & kids", `${POLICIES.dogs} ${POLICIES.kids}`],
            ["Private dining", POLICIES.largeParties],
          ].map(([t, d]) => (
            <div key={t} className="rounded-[20px] border border-line bg-surface p-6">
              <h3 className="font-display text-2xl font-medium">{t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted"><PriceText text={d} /></p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-28 px-5 pt-24">
        <p className="eyebrow justify-center">Good to know</p>
        <h2 className="mt-4 text-center font-display text-5xl font-medium">Questions</h2>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-xl font-medium">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line text-gold transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 pr-12 text-[15px] leading-relaxed text-muted"><PriceText text={f.a} /></p>
            </details>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-muted">
          Something else?{" "}
          <AskOliveButton className="font-medium text-gold underline decoration-gold/40 underline-offset-4">Ask Olive</AskOliveButton>
        </p>
      </section>
    </>
  );
}
