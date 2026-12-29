"use client";

import { useEffect, useState } from "react";
import type { PublicOffer } from "./offersPublic";

// One request per page load, shared by the announcement bar, cards and banners.
let cache: Promise<PublicOffer[]> | null = null;
const load = () => (cache ??= fetch("/api/offers").then((r) => r.json()).then((d: { offers: PublicOffer[] }) => d.offers).catch(() => ((cache = null), [])));

/** Offers running today (null while loading). */
export function useOffers(): PublicOffer[] | null {
  const [offers, setOffers] = useState<PublicOffer[] | null>(null);
  useEffect(() => {
    let alive = true;
    void load().then((o) => alive && setOffers(o));
    return () => {
      alive = false;
    };
  }, []);
  return offers;
}
