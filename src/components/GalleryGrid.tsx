"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { GALLERY, type GalleryCategory } from "@/lib/restaurant";

const FILTERS: ("All" | GalleryCategory)[] = ["All", "Food", "Drinks", "Restaurant", "Events", "Rooftop"];

export default function GalleryGrid() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [open, setOpen] = useState<number | null>(null);
  const items = filter === "All" ? GALLERY : GALLERY.filter((g) => g.category === filter);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % items.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length));
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, items.length]);

  const current = open === null ? null : items[open];

  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter photos">
        {FILTERS.map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`shrink-0 rounded-full border px-5 py-2.5 text-xs font-semibold tracking-[0.16em] uppercase transition ${
              filter === f ? "border-primary bg-primary text-primary-fg" : "border-line text-muted hover:border-gold hover:text-fg"
            }`}
          >
            {f} <span className="ml-1 opacity-60">{f === "All" ? GALLERY.length : GALLERY.filter((g) => g.category === f).length}</span>
          </button>
        ))}
      </div>

      <div className="mt-10 columns-1 gap-5 sm:columns-2 lg:columns-3">
        {items.map((g, i) => (
          <button
            key={g.src}
            onClick={() => setOpen(i)}
            className="group relative mb-5 block w-full break-inside-avoid overflow-hidden rounded-[22px] text-left"
            aria-label={`Open photo: ${g.alt}`}
          >
            <Image
              src={g.src}
              alt={g.alt}
              width={900}
              height={i % 3 === 0 ? 1100 : 700}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className={`w-full object-cover transition duration-[1.2s] group-hover:scale-105 ${i % 3 === 0 ? "aspect-[4/5]" : "aspect-[4/3]"}`}
            />
            <div className="card-shade absolute inset-0 opacity-0 transition group-hover:opacity-100" />
            <div className="absolute inset-x-0 bottom-0 translate-y-2 p-5 text-white opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
              <p className="text-[10px] font-semibold tracking-[0.22em] text-gold-300 uppercase">{g.category}</p>
              <p className="mt-1 font-display text-xl">{g.alt}</p>
            </div>
          </button>
        ))}
      </div>

      {current && (
        <div role="dialog" aria-modal="true" aria-label={current.alt} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm" onClick={() => setOpen(null)}>
          <figure className="relative max-h-full w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl">
              <Image src={current.src} alt={current.alt} fill sizes="100vw" className="object-contain" />
            </div>
            <figcaption className="mt-4 flex items-center justify-between text-white">
              <span>
                <span className="text-[11px] font-semibold tracking-[0.22em] text-gold-300 uppercase">{current.category}</span>
                <span className="ml-3 font-display text-2xl">{current.alt}</span>
              </span>
              <span className="text-sm text-white/60">{(open ?? 0) + 1} / {items.length}</span>
            </figcaption>
          </figure>
          <button onClick={() => setOpen(null)} className="absolute top-5 right-5 grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20" aria-label="Close">✕</button>
          <button onClick={(e) => { e.stopPropagation(); setOpen(((open ?? 0) - 1 + items.length) % items.length); }} className="absolute left-4 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20" aria-label="Previous photo">‹</button>
          <button onClick={(e) => { e.stopPropagation(); setOpen(((open ?? 0) + 1) % items.length); }} className="absolute right-4 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-2xl text-white hover:bg-white/20" aria-label="Next photo">›</button>
        </div>
      )}
    </>
  );
}
