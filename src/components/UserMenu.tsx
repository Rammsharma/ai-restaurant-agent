"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Flag from "@/components/Flag";
import { CURRENCIES } from "@/lib/currency";
import { track } from "@/lib/client";
import { browserSupabase } from "@/lib/supabase/client";
import { accountsEnabled } from "@/lib/supabase/config";
import { setCurrency, useCurrency } from "@/lib/useCurrency";

interface Who { name: string; email: string; code?: string }

const UserIcon = () => (
  <svg viewBox="0 0 24 24" className="h-[19px] w-[19px]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

const Ico = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const ICON = {
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
  ticket: "M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4zM9 6v12",
  book: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  logout: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3",
};

const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-surface-2";

/**
 * The account button at the right end of the header: a user icon before login, the
 * customer's initial after. Its menu holds the account, bookings and currency.
 */
export default function UserMenu() {
  const [who, setWho] = useState<Who | null>(null);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const currency = useCurrency();

  useEffect(() => {
    const supabase = browserSupabase();
    if (!supabase) return;
    let cancelled = false;
    const load = (signedIn: boolean) => {
      if (!signedIn) {
        setWho(null);
        setChecked(true);
        return;
      }
      fetch("/api/account/me", { cache: "no-store" })
        .then((r) => r.json())
        .then((d: { user: { email?: string } | null; profile?: { full_name: string; email: string; customerCode: string } | null }) => {
          if (cancelled) return;
          setWho(d.user ? { name: d.profile?.full_name ?? d.user.email ?? "", email: d.profile?.email ?? d.user.email ?? "", code: d.profile?.customerCode } : null);
          setChecked(true);
        })
        .catch(() => setChecked(true));
    };
    void supabase.auth.getSession().then(({ data }) => load(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") load(!!session);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function logout() {
    await browserSupabase()?.auth.signOut();
    // A full load so pages kept from while logged in don't show stale data.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  const accounts = accountsEnabled();
  const initial = who?.name.trim().charAt(0).toUpperCase();
  const close = () => setOpen(false);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={who ? `Account menu for ${who.name}` : "Account and booking menu"}
        className={`grid h-10 w-10 place-items-center rounded-full border transition ${
          who ? "border-gold/60 bg-surface-2 font-display text-lg font-semibold text-gold hover:border-gold" : "border-current/15 text-fg hover:border-current/40"
        }`}
      >
        {who ? initial || "•" : <UserIcon />}
      </button>

      {open && (
        <div role="menu" aria-label="Account" className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-2xl shadow-black/20">
          {who ? (
            <div className="flex items-center gap-3 px-3 pt-2.5 pb-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-gold/60 bg-surface-2 font-display text-lg font-semibold text-gold">{initial}</span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{who.name}</p>
                <p className="truncate text-xs text-muted">{who.email}</p>
                {who.code && <p className="font-mono text-[11px] text-gold">{who.code}</p>}
              </div>
            </div>
          ) : (
            accounts && checked && (
              <div className="px-3 pt-2.5 pb-3">
                <p className="text-sm font-semibold">Welcome to Olive &amp; Ember</p>
                <p className="mt-0.5 text-xs text-muted">Log in to see and manage all your bookings.</p>
                <div className="mt-3 flex gap-2">
                  <Link href="/login" onClick={close} role="menuitem" className="flex-1 rounded-full bg-primary py-2 text-center text-[11px] font-semibold tracking-[0.14em] text-primary-fg uppercase transition hover:opacity-90">
                    Log in
                  </Link>
                  <Link href="/register" onClick={close} role="menuitem" className="flex-1 rounded-full border border-line py-2 text-center text-[11px] font-semibold tracking-[0.14em] uppercase transition hover:border-gold">
                    Sign up
                  </Link>
                </div>
              </div>
            )
          )}

          <div className="border-t border-line/70 pt-1.5">
            {who && (
              <>
                <Link href="/account#profile" onClick={close} role="menuitem" className={item}>
                  <Ico d={ICON.profile} /> My profile
                </Link>
                <Link href="/account#bookings" onClick={close} role="menuitem" className={item}>
                  <Ico d={ICON.history} /> Booking history
                </Link>
              </>
            )}
            <Link href="/manage" onClick={close} role="menuitem" className={item}>
              <Ico d={ICON.ticket} /> {who ? "Track a booking by code" : "Track my booking"}
            </Link>
            <Link href="/reserve" onClick={close} role="menuitem" className={item}>
              <Ico d={ICON.book} /> Book a table
            </Link>
          </div>

          <div className="mt-1.5 border-t border-line/70 px-3 pt-3 pb-2">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Currency</p>
            <div role="group" aria-label="Currency" className="mt-2 grid grid-cols-5 gap-1.5">
              {CURRENCIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  aria-pressed={c.code === currency}
                  title={c.label}
                  onClick={() => {
                    setCurrency(c.code);
                    track("currency_change", { currency: c.code });
                  }}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[10px] font-semibold transition ${
                    c.code === currency ? "border-gold bg-surface-2 text-fg" : "border-line text-muted hover:border-gold/60"
                  }`}
                >
                  <Flag code={c.code} />
                  {c.code}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-snug text-muted">Approximate prices. Bills are charged in USD.</p>
          </div>

          {who && (
            <div className="mt-1 border-t border-line/70 pt-1.5">
              <button type="button" onClick={logout} role="menuitem" className={`${item} text-red-600 dark:text-red-300`}>
                <Ico d={ICON.logout} /> Log out
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
