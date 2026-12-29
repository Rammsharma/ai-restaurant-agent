"use client";

import Link from "next/link";
import { openChat, track } from "@/lib/client";

// Small client-side buttons that track clicks, so the dashboard and GA4 can
// see which actions visitors take.

export function AskOliveButton({ prefill, className, children }: { prefill?: string; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={() => openChat(prefill)} className={className}>
      {children}
    </button>
  );
}

export function ReserveLink({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <Link href="/reserve" onClick={() => track("reserve_click")} className={className}>
      {children}
    </Link>
  );
}

export function CallLink({ phone, e164, className }: { phone: string; e164: string; className?: string }) {
  return (
    <a href={`tel:${e164}`} onClick={() => track("call_click")} className={className}>
      {phone}
    </a>
  );
}

export function DirectionsLink({ query, className, children }: { query: string; className?: string; children: React.ReactNode }) {
  return (
    <a
      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`}
      target="_blank"
      rel="noreferrer"
      onClick={() => track("directions_click")}
      className={className}
    >
      {children}
    </a>
  );
}
