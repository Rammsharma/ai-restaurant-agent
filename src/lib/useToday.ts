"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/** Today's date at the restaurant (YYYY-MM-DD), or null while prerendering on the server. */
export const useToday = () => useSyncExternalStore(noop, today, () => null);
