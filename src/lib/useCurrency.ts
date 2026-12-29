"use client";

import { useSyncExternalStore } from "react";
import { guessCurrency, isCurrency, type CurrencyCode } from "./currency";

const KEY = "currency";
const EVENT = "currency-change";

function read(): CurrencyCode {
  try {
    const saved = localStorage.getItem(KEY);
    if (isCurrency(saved)) return saved;
  } catch {}
  return guessCurrency(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.languages ?? [navigator.language]);
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The visitor's display currency: saved choice, else a guess from their location. USD while prerendering. */
export const useCurrency = () => useSyncExternalStore(subscribe, read, () => "USD" as CurrencyCode);

export function setCurrency(code: CurrencyCode) {
  try {
    localStorage.setItem(KEY, code);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
