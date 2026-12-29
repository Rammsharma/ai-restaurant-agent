import type { Metadata } from "next";
import Image from "next/image";
import { AskOliveButton } from "@/components/Actions";
import { Price, PriceText } from "@/components/Price";
import { DietScope, DietToggle } from "@/components/DietFilter";
import { VegMark } from "@/components/VegMark";
import { MENU, POLICIES, isVeg, menuImage, type MenuItem } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Menu",
  description: "Mediterranean, Indian, South Indian, Indo-Chinese and American dishes, desserts and cocktails, with vegan and gluten-free options and allergens listed for every dish.",
};

// Food is grouped by cuisine; desserts and drinks get their own sections.
const COURSE_ORDER: MenuItem["category"][] = ["Starters", "Wood-fired flatbreads", "Mains", "Sides"];
const NOTES: Record<string, string> = {
  Mediterranean: "Mezze, flatbreads and the wood grill",
  Indian: "From the tandoor and the slow pot",
  "South Indian": "Dosas, idli and vada from the tawa",
  "Indo-Chinese": "Fired in a roaring wok",
  American: "Smoked, smashed and loaded",
};
const SECTIONS: { title: string; note: string; items: MenuItem[] }[] = [
  ...(["Mediterranean", "Indian", "South Indian", "Indo-Chinese", "American"] as const).map((cuisine) => ({
    title: cuisine,
    note: NOTES[cuisine],
    items: MENU.filter((m) => m.cuisine === cuisine && m.category !== "Desserts" && m.category !== "Drinks").sort(
      (a, b) => COURSE_ORDER.indexOf(a.category) - COURSE_ORDER.indexOf(b.category),
    ),
  })),
  { title: "Desserts", note: "Something sweet from every kitchen", items: MENU.filter((m) => m.category === "Desserts") },
  { title: "Drinks", note: "Chai, lassi, coffee, cocktails and wine", items: MENU.filter((m) => m.category === "Drinks") },
];
const COUNTS = { all: MENU.length, veg: MENU.filter(isVeg).length, nonveg: MENU.filter((m) => !isVeg(m)).length };
const flags = (items: MenuItem[]) => ({ "data-has-veg": String(items.some(isVeg)), "data-has-nonveg": String(items.some((m) => !isVeg(m))) });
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
          <p className="mt-4 text-sm tracking-[0.2em] text-gold-300 uppercase">Mediterranean · Indian · South Indian · Indo-Chinese · American</p>
          <p className="mt-5 max-w-2xl text-white/80">
            <span className="inline-flex items-center gap-1.5 align-middle"><VegMark veg size={13} /> vegetarian</span> ·{" "}
            <span className="inline-flex items-center gap-1.5 align-middle"><VegMark veg={false} size={13} /> non-vegetarian</span> · VG vegan · GF gluten-free · DF dairy-free. Allergens are listed under every dish.
          </p>
          <AskOliveButton prefill="Which dishes are nut-free and vegetarian?" className="mt-8 rounded-full bg-gold-400 px-7 py-3.5 text-xs font-semibold tracking-[0.2em] text-[#14120e] uppercase transition hover:bg-gold-300">
            Not sure? Ask Olive
          </AskOliveButton>
        </div>
      </section>

      <DietScope>
      <nav aria-label="Menu sections" className="sticky top-[107px] z-30 lg:top-[69px] border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3 lg:px-8">
          <DietToggle counts={COUNTS} />
          <span className="h-6 w-px shrink-0 bg-line" />
          <div className="flex min-w-0 gap-2 overflow-x-auto">
          {SECTIONS.map(({ title: c, items }) => (
            <a key={c} {...flags(items)} href={`#${anchor(c)}`} className="shrink-0 rounded-full border border-line px-4 py-2 text-xs font-semibold tracking-[0.14em] text-muted uppercase transition hover:border-gold hover:text-fg">
              {c}
            </a>
          ))}
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        {SECTIONS.map(({ title: cat, note, items }) => (
          <section key={cat} id={anchor(cat)} {...flags(items)} className="scroll-mt-44 pt-20 lg:scroll-mt-36">
            <div className="flex items-end gap-6">
              <div>
                <h2 className="font-display text-5xl font-medium">{cat}</h2>
                <p className="mt-1 text-sm text-muted">{note}</p>
              </div>
              <span className="mb-3 h-px flex-1 bg-line" />
            </div>
            <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((m) => (
                <article key={m.id} data-veg={String(isVeg(m))} className="group">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-[22px] bg-surface-2">
                    <Image src={menuImage(m.id)} alt={m.name} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition duration-[1.2s] group-hover:scale-[1.06]" />
                    <span className="absolute right-4 bottom-4 rounded-full bg-black/45 px-3 py-1 text-[10px] font-medium tracking-[0.18em] text-white uppercase backdrop-blur">{m.category === "Drinks" || m.category === "Desserts" ? m.cuisine : m.category}</span>
                    {m.popular && (
                      <span className="absolute top-4 left-4 rounded-full bg-gold-400 px-3 py-1 text-[10px] font-bold tracking-[0.2em] text-[#14120e] uppercase">Chef&apos;s pick</span>
                    )}
                  </div>
                  <div className="mt-5 flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-[26px] leading-tight font-medium">
                      <VegMark veg={isVeg(m)} size={14} className="mr-2 -translate-y-0.5 align-middle" />
                      {m.name}
                      {m.spicy && <span className="ml-2 align-middle text-sm" title="Spicy">🌶</span>}
                    </h3>
                    <Price usd={m.price} className="shrink-0 font-display text-2xl text-gold" />
                  </div>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted"><PriceText text={m.description} /></p>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {m.dietary.filter((d) => d !== "vegetarian").map((d) => (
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
      </DietScope>
    </>
  );
}
