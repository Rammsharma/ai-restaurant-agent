"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { track } from "@/lib/client";
import { VegMark } from "./VegMark";

export type Diet = "all" | "veg" | "nonveg";
const DietContext = createContext<{ diet: Diet; setDiet: (d: Diet) => void }>({ diet: "all", setDiet: () => {} });

/** Wraps the menu; CSS in globals.css hides dishes and sections that don't match data-diet. */
export function DietScope({ children }: { children: ReactNode }) {
  const [diet, setDiet] = useState<Diet>("all");
  return (
    <DietContext.Provider value={{ diet, setDiet }}>
      <div data-diet={diet}>{children}</div>
    </DietContext.Provider>
  );
}

const OPTIONS: { value: Diet; label: string }[] = [
  { value: "all", label: "All" },
  { value: "veg", label: "Pure Veg" },
  { value: "nonveg", label: "Non-Veg" },
];

export function DietToggle({ counts }: { counts: Record<Diet, number> }) {
  const { diet, setDiet } = useContext(DietContext);
  return (
    <div role="radiogroup" aria-label="Filter dishes" className="flex shrink-0 rounded-full border border-line bg-surface p-1">
      {OPTIONS.map((o) => {
        const on = diet === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              setDiet(o.value);
              track("diet_filter", { diet: o.value });
            }}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${on ? "bg-fg text-bg" : "text-muted hover:text-fg"}`}
          >
            {o.value !== "all" && <VegMark veg={o.value === "veg"} size={12} />}
            {o.label}
            <span className={on ? "opacity-60" : "opacity-50"}>{counts[o.value]}</span>
          </button>
        );
      })}
    </div>
  );
}
