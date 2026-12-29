import type { Metadata } from "next";
import Image from "next/image";
import { AskOliveButton } from "@/components/Actions";
import { MENU, POLICIES, menuImage, type MenuItem } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Menu",
  description: "Mezze, wood-fired flatbreads, grilled fish, slow-braised lamb and desserts, with vegan and gluten-free options and allergens listed for every dish.",
};

const CATEGORIES: MenuItem["category"][] = ["Starters", "Wood-fired flatbreads", "Mains", "Desserts", "Drinks"];
const LABEL: Record<string, string> = { vegan: "VG", vegetarian: "V", "gluten-free": "GF", "dairy-free": "DF" };
const anchor = (c: string) => c.toLowerCase().replace(/[^a-z]+/g, "-");

export default function MenuPage() {
  return (
    <>
      <section className="relative isolate overflow-hidden text-white">
        <Image src="/images/menu-hero.jpg" alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="hero-shade absolute inset-0 -z-10" />
        <div className="mx-auto max-w-7xl px-5 pt-28 pb-16 lg:px-8">
          <p className="eyebrow !text-gold-300">The menu</p>
          <h1 className="mt-5 font-display text-6xl leading-none font-medium sm:text-7xl">
            What&apos;s <span className="italic text-gold-300">cooking</span>
          </h1>
          <p className="mt-5 max-w-2xl text-white/80">
            VG vegan · V vegetarian · GF gluten-free · DF dairy-free. Allergens are listed under every dish.
          </p>
          <AskOliveButton prefill="Which dishes are nut-free and vegetarian?" className="mt-8 rounded-full bg-gold-400 px-7 py-3.5 text-xs font-semibold tracking-[0.2em] text-[#14120e] uppercase transition hover:bg-gold-300">
            Not sure? Ask Olive
          </AskOliveButton>
        </div>
      </section>

      <nav aria-label="Menu sections" className="sticky top-[69px] z-30 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 py-3 lg:px-8">
          {CATEGORIES.map((c) => (
            <a key={c} href={`#${anchor(c)}`} className="shrink-0 rounded-full border border-line px-4 py-2 text-xs font-semibold tracking-[0.14em] text-muted uppercase transition hover:border-gold hover:text-fg">
              {c}
            </a>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        {CATEGORIES.map((cat) => (
          <section key={cat} id={anchor(cat)} className="scroll-mt-36 pt-20">
            <div className="flex items-center gap-6">
              <h2 className="font-display text-5xl font-medium">{cat}</h2>
              <span className="h-px flex-1 bg-line" />
            </div>
            <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {MENU.filter((m) => m.category === cat).map((m) => (
                <article key={m.id} className="group">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-surface-2">
                    <Image src={menuImage(m.id)} alt={m.name} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-[1.2s] group-hover:scale-[1.06]" />
                    {m.popular && (
                      <span className="absolute top-4 left-4 rounded-full bg-gold-400 px-3 py-1 text-[10px] font-bold tracking-[0.2em] text-[#14120e] uppercase">Chef&apos;s pick</span>
                    )}
                  </div>
                  <div className="mt-5 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-[26px] leading-tight font-medium">
                      {m.name}
                      {m.spicy && <span className="ml-2 align-middle text-sm" title="Spicy">🌶</span>}
                    </h3>
                    <p className="shrink-0 font-display text-2xl text-gold">${m.price}</p>
                  </div>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{m.description}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {m.dietary.map((d) => (
                      <span key={d} title={d} className="rounded-md border border-gold/40 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-gold">{LABEL[d]}</span>
                    ))}
                    {m.allergens.length > 0 && <span className="text-xs text-muted">Contains {m.allergens.join(", ")}</span>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
        <p className="mt-20 rounded-[20px] border border-line bg-surface p-6 text-sm leading-relaxed text-muted">{POLICIES.allergies}</p>
      </div>
    </>
  );
}
