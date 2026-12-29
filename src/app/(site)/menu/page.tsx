import type { Metadata } from "next";
import { AskOliveButton } from "@/components/Actions";
import { MENU, POLICIES, type MenuItem } from "@/lib/restaurant";

export const metadata: Metadata = {
  title: "Menu",
  description: "Mezze, wood-fired flatbreads, grilled fish, slow-braised lamb and desserts, with vegan and gluten-free options and allergens listed for every dish.",
};

const CATEGORIES: MenuItem["category"][] = ["Starters", "Wood-fired flatbreads", "Mains", "Desserts", "Drinks"];
const LABEL: Record<string, string> = { vegan: "VG", vegetarian: "V", "gluten-free": "GF", "dairy-free": "DF" };

export default function MenuPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-ember-600">Menu</p>
      <h1 className="mt-2 font-display text-5xl font-semibold text-olive-900">What&apos;s cooking</h1>
      <p className="mt-4 max-w-2xl text-stone-600">
        VG vegan · V vegetarian · GF gluten-free · DF dairy-free. Allergens are listed under each dish. {POLICIES.allergies}
      </p>
      <AskOliveButton prefill="Which dishes are nut-free and vegetarian?" className="mt-5 rounded-full bg-olive-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-olive-900">
        Not sure what to order? Ask Olive
      </AskOliveButton>

      {CATEGORIES.map((cat) => (
        <section key={cat} className="mt-14">
          <h2 className="border-b border-stone-300 pb-2 font-display text-3xl font-semibold text-olive-900">{cat}</h2>
          <ul className="mt-2 divide-y divide-stone-200">
            {MENU.filter((m) => m.category === cat).map((m) => (
              <li key={m.id} className="flex gap-6 py-5">
                <div className="flex-1">
                  <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                    {m.name}
                    {m.popular && <span className="rounded-full bg-ember-500/10 px-2 py-0.5 text-xs font-semibold text-ember-600">Favorite</span>}
                    {m.spicy && <span className="text-xs text-ember-600" title="Spicy">🌶</span>}
                    {m.dietary.map((d) => (
                      <span key={d} title={d} className="rounded-md bg-olive-100 px-1.5 py-0.5 text-[11px] font-bold text-olive-800">{LABEL[d]}</span>
                    ))}
                  </h3>
                  <p className="mt-1 text-stone-600">{m.description}</p>
                  {m.allergens.length > 0 && <p className="mt-1 text-xs text-stone-500">Contains: {m.allergens.join(", ")}</p>}
                </div>
                <p className="font-semibold text-olive-700">${m.price}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
