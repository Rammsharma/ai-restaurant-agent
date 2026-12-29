import Link from "next/link";
import { AskOliveButton, CallLink, DirectionsLink, ReserveLink } from "@/components/Actions";
import { FAQS, MENU, POLICIES, RESTAURANT, fullAddress, hoursSummary } from "@/lib/restaurant";
import { faqJsonLd, ldJson } from "@/lib/schema";

const favorites = MENU.filter((m) => m.popular).slice(0, 4);

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqJsonLd()) }} />

      {/* Hero */}
      <section className="ember-glow text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:py-28 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-ember-400">East Austin · Since 2019</p>
            <h1 className="mt-4 font-display text-5xl leading-[1.05] font-semibold sm:text-6xl">
              Mediterranean, <br className="hidden sm:block" />cooked over fire.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-stone-200">
              Mezze, wood-fired flatbreads, whole grilled fish and eight-hour lamb. A dog-friendly patio, Sunday brunch, and a table waiting for you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ReserveLink className="rounded-full bg-ember-500 px-6 py-3 font-semibold hover:bg-ember-600">Book a table</ReserveLink>
              <AskOliveButton className="rounded-full border border-white/30 px-6 py-3 font-semibold hover:bg-white/10">Ask our AI host</AskOliveButton>
            </div>
          </div>

          {/* Chat preview card */}
          <div className="rounded-3xl bg-white/95 p-5 text-ink shadow-2xl ring-1 ring-white/20">
            <p className="text-xs font-semibold uppercase tracking-wide text-olive-700">Olive · Virtual host</p>
            <div className="mt-3 space-y-2 text-[15px]">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-olive-700 px-3 py-2 text-white">Table for 4 Saturday around 7? One of us is vegan.</p>
              <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-sand px-3 py-2">7:00 pm is free for 4 on Saturday. For vegan guests I&apos;d suggest the Falafel Bowl and Ember-Roasted Cauliflower. Shall I book it?</p>
            </div>
            <AskOliveButton prefill="Table for 4 on Saturday around 7pm" className="mt-4 w-full rounded-2xl bg-olive-800 py-3 font-semibold text-white hover:bg-olive-900">
              Try it yourself
            </AskOliveButton>
            <p className="mt-2 text-center text-xs text-stone-500">Answers menu questions and books tables 24/7</p>
          </div>
        </div>
      </section>

      {/* Favorites */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-ember-600">Guest favorites</p>
            <h2 className="mt-2 font-display text-4xl font-semibold text-olive-900">From the fire</h2>
          </div>
          <Link href="/menu" className="shrink-0 font-semibold text-olive-700 underline underline-offset-4">Full menu</Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {favorites.map((m) => (
            <article key={m.id} className="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{m.category}</p>
              <h3 className="mt-2 font-display text-xl font-semibold">{m.name}</h3>
              <p className="mt-2 text-sm text-stone-600">{m.description}</p>
              <p className="mt-4 font-semibold text-olive-700">${m.price}</p>
            </article>
          ))}
        </div>
      </section>

      {/* AI host features */}
      <section className="bg-sand">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 sm:grid-cols-3">
          {[
            ["Ask anything", "Allergens, vegan options, parking, dogs, happy hour. Olive answers from our real menu and policies, and never guesses."],
            ["Book in the chat", "Checks live availability, confirms the details with you, and sends your reservation code in seconds."],
            ["Change of plans?", "Reschedule or cancel with your code, or ask for a person. Big groups go straight to our events team."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-3xl bg-cream p-6">
              <h3 className="font-display text-xl font-semibold text-olive-900">{t}</h3>
              <p className="mt-2 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Visit */}
      <section id="visit" className="mx-auto grid max-w-6xl scroll-mt-24 gap-10 px-5 py-20 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-ember-600">Visit us</p>
          <h2 className="mt-2 font-display text-4xl font-semibold text-olive-900">Hours &amp; location</h2>
          <p className="mt-4 text-lg">{fullAddress()}</p>
          <div className="mt-2 flex flex-wrap gap-4 text-sm font-semibold text-olive-700">
            <DirectionsLink query={`${RESTAURANT.name} ${fullAddress()}`} className="underline underline-offset-4">Get directions</DirectionsLink>
            <CallLink phone={RESTAURANT.phone} e164={RESTAURANT.phoneE164} className="underline underline-offset-4" />
          </div>
          <ul className="mt-6 divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">
            {hoursSummary().map((h) => (
              <li key={h.day} className="flex justify-between gap-4 px-5 py-3 text-sm">
                <span className="font-medium">{h.day}</span>
                <span className={h.text === "Closed" ? "text-stone-400" : "text-stone-700"}>{h.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-4">
          {[
            ["Parking", POLICIES.parking],
            ["Happy hour", POLICIES.happyHour],
            ["Dogs & kids", `${POLICIES.dogs} ${POLICIES.kids}`],
            ["Groups & events", POLICIES.largeParties],
          ].map(([t, d]) => (
            <div key={t} className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
              <h3 className="font-semibold text-olive-900">{t}</h3>
              <p className="mt-1 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-5">
        <h2 className="font-display text-4xl font-semibold text-olive-900">Questions</h2>
        <div className="mt-6 divide-y divide-stone-200 rounded-2xl bg-white ring-1 ring-stone-200">
          {FAQS.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {f.q}
                <span className="text-stone-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-sm text-stone-600">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-stone-600">
          Something else?{" "}
          <AskOliveButton className="font-semibold text-olive-700 underline underline-offset-4">Ask Olive</AskOliveButton>
        </p>
      </section>
    </>
  );
}
