"use client";

import { classify, type Attribution } from "./attribution";

// Browser-side helpers: anonymous session id, first-touch attribution and event tracking.

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const SESSION_KEY = "oe_session";
const ATTR_KEY = "oe_attribution";

export function sessionId(): string {
  let id = localStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

/** First-touch attribution: where this visitor originally came from (kept for 30 days). */
export function attribution(): Attribution {
  try {
    const saved = JSON.parse(localStorage.getItem(ATTR_KEY) ?? "null") as (Attribution & { at: number }) | null;
    if (saved && Date.now() - saved.at < 30 * 86_400_000) return saved;
  } catch {
    /* ignore */
  }
  const url = new URL(window.location.href);
  const a = classify({
    referrer: document.referrer,
    utmSource: url.searchParams.get("utm_source") ?? undefined,
    utmMedium: url.searchParams.get("utm_medium") ?? undefined,
    utmCampaign: url.searchParams.get("utm_campaign") ?? undefined,
    landingPath: url.pathname,
    ownHost: window.location.hostname,
  });
  localStorage.setItem(ATTR_KEY, JSON.stringify({ ...a, at: Date.now() }));
  return a;
}

export function context() {
  const a = attribution();
  return { sessionId: sessionId(), source: a.source, medium: a.medium };
}

type TrackType = "page_view" | "chat_opened" | "reserve_click" | "call_click" | "directions_click" | "menu_view" | "currency_change" | "gallery_view" | "event_inquiry_click" | "diet_filter";

/** Sends an event to our own analytics and, when configured, to GA4. */
export function track(type: TrackType, extra: Record<string, unknown> = {}) {
  const ctx = context();
  const payload = { type, ...ctx, path: window.location.pathname };
  try {
    const sent = navigator.sendBeacon?.("/api/track", new Blob([JSON.stringify(payload)], { type: "application/json" }));
    if (!sent) void fetch("/api/track", { method: "POST", body: JSON.stringify(payload), keepalive: true });
  } catch {
    /* analytics must never break the page */
  }
  if (type !== "page_view") gaEvent(type, extra);
}

/** GA4 event with the visitor's original source, so GA can report bookings from AI search. */
export function gaEvent(name: string, params: Record<string, unknown> = {}) {
  const a = attribution();
  window.gtag?.("event", name, { traffic_source: a.source, traffic_medium: a.medium, ...params });
}

export function openChat(prefill?: string) {
  window.dispatchEvent(new CustomEvent("open-chat", { detail: { prefill } }));
}
