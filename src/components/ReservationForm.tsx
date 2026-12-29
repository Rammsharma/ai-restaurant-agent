"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { context, gaEvent } from "@/lib/client";
import { saveBooking } from "@/lib/myBookings";
import type { PreorderMenuItem } from "@/lib/restaurant";
import PreorderPicker, { orderLines, type Order } from "./PreorderPicker";
import { PriceText } from "./Price";
import TokenBox, { type QuoteView } from "./TokenBox";

// Slots, labels ("Only 2 left") and the assigned table all come from the server.
interface Slot { time: string; label: string; service: string; tablesLeft: number; status: "available" | "few" | "full"; note: string }
interface Confirmed { code: string; dateLabel: string; timeLabel: string; partySize: number; name: string; table?: string; tableRoom?: string; coupon?: { code: string; label: string } }

function todayIn(tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// What the guest picked before being sent to log in, restored when they come back.
const PENDING_KEY = "oe-pending-booking";
interface Account { enabled: boolean; user: { id: string } | null; profile?: { full_name: string; mobile_number: string; email: string; customerCode: string } | null }

const input = "w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-fg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20";

export default function ReservationForm({
  maxParty,
  phone,
  timezone,
  holdPolicy,
  menu,
  tokenNote,
}: {
  maxParty: number;
  phone: string;
  timezone: string;
  holdPolicy: string;
  menu: PreorderMenuItem[];
  tokenNote: string;
}) {
  const [date, setDate] = useState(() => todayIn(timezone));
  const [party, setParty] = useState(2);
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[]; reason: string | null } | null>(null);
  const [picked, setPicked] = useState("");
  const key = `${date}|${party}`;
  const loadingSlots = loaded?.key !== key;
  const slots = loadingSlots ? [] : loaded!.slots;
  const reason = loadingSlots ? null : loaded!.reason;
  // A picked time only counts if it's still offered for the current date and party size.
  const time = slots.some((s) => s.time === picked && s.tablesLeft > 0) ? picked : "";
  const setTime = setPicked;
  const [form, setForm] = useState({ name: "", phone: "", email: "", occasion: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Confirmed | null>(null);
  const [order, setOrder] = useState<Order>({});
  const [showFood, setShowFood] = useState(false);
  const [quoted, setQuoted] = useState<{ key: string; quote: QuoteView | null; error: string | null } | null>(null);
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  // Promo code: checked on the server when applied, and again when booking.
  const [promoInput, setPromoInput] = useState("");
  const [promo, setPromo] = useState<{ code: string; label: string; title: string } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const needsLogin = !!account?.enabled && !account.user;
  const lines = orderLines(order);
  const phoneOk = form.phone.replace(/\D/g, "").length >= 10;
  // Ask the server what token (if any) is due once it knows the time and phone.
  const quoteKey = time && phoneOk ? JSON.stringify([date, time, party, form.phone, lines, promo?.code]) : "";
  const quote = quoted?.key === quoteKey ? quoted.quote : null;
  const quoteError = quoted?.key === quoteKey ? quoted.error : null;

  useEffect(() => {
    if (!quoteKey) return;
    let cancelled = false;
    const t = setTimeout(() => {
      fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview: true, name: form.name.trim().length >= 2 ? form.name : "Guest", phone: form.phone, date, time, partySize: party, preorder: lines, promoCode: promo?.code }),
      })
        .then((r) => r.json())
        .then((d: { ok: boolean; data?: { quote?: QuoteView }; error?: string }) => {
          if (!cancelled) setQuoted({ key: quoteKey, quote: d.ok ? (d.data?.quote ?? null) : null, error: d.ok ? null : (d.error ?? null) });
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // quoteKey already captures every input that changes the quote.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    const k = `${date}|${party}`;
    fetch(`/api/availability?date=${date}&party=${party}`)
      .then((r) => r.json())
      .then((d: { slots: Slot[]; allSlots?: Slot[]; reason?: string }) => {
        // Show full times too (disabled) when at least one time is still open.
        const shown = d.slots?.length ? (d.allSlots ?? d.slots) : [];
        if (!cancelled) setLoaded({ key: k, slots: shown, reason: d.reason ?? null });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: k, slots: [], reason: "Couldn't load times. Please try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [date, party]);

  // Who is booking: pre-fill from the customer's profile, and bring back a selection
  // saved before a login/register detour.
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null") as { date: string; time: string; party: number; occasion?: string; notes?: string; order?: Order; promo?: string } | null;
        if (saved && saved.date >= todayIn(timezone)) {
          setDate(saved.date);
          setParty(saved.party);
          setPicked(saved.time);
          setOrder(saved.order ?? {});
          if (saved.order && Object.keys(saved.order).length) setShowFood(true);
          setForm((f) => ({ ...f, occasion: saved.occasion ?? "", notes: saved.notes ?? "" }));
          if (saved.promo) setPromoInput(saved.promo);
        }
        // A "Book with NEW10" link from a promo banner.
        const fromLink = new URLSearchParams(window.location.search).get("promo");
        if (fromLink) setPromoInput(fromLink.toUpperCase().slice(0, 30));
      } catch {}
      fetch("/api/account/me", { cache: "no-store" })
        .then((r) => r.json())
        .then((a: Account) => {
          if (cancelled) return;
          setAccount(a);
          if (a.user) sessionStorage.removeItem(PENDING_KEY);
          const p = a.profile;
          if (p) setForm((f) => ({ ...f, name: f.name || p.full_name, phone: f.phone || p.mobile_number, email: f.email || p.email }));
        })
        .catch(() => undefined);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // Runs once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      const res = await fetch("/api/promo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, phone: form.phone || undefined, partySize: party }) });
      const d = (await res.json()) as { ok: boolean; code?: string; label?: string; title?: string; error?: string };
      if (d.ok && d.code) {
        setPromo({ code: d.code, label: d.label ?? "", title: d.title ?? "" });
        setPromoInput(d.code);
      } else {
        setPromo(null);
        setPromoError(d.error ?? "That code didn't work.");
      }
    } catch {
      setPromoError("Couldn't check the code. Please try again.");
    } finally {
      setPromoBusy(false);
    }
  }

  function goLogin(to: "login" | "register" = "login") {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ date, time: picked, party, occasion: form.occasion, notes: form.notes, order, promo: promo?.code ?? promoInput }));
    router.push(`/${to}?next=/reserve&reason=book`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (needsLogin) return goLogin();
    if (!time) return setError("Please pick a time.");
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, date, time, partySize: party, preorder: lines, promoCode: promo?.code, ...context() }),
      });
      const data = (await res.json()) as { ok: boolean; data?: Confirmed & { payment?: { payPath: string } }; error?: string; alternatives?: string[]; needsLogin?: boolean };
      if (data.needsLogin) return goLogin();
      if (!data.ok || !data.data) {
        setError(data.error + (data.alternatives?.length ? ` Try ${data.alternatives.join(", ")}.` : ""));
        return;
      }
      // Remember it on this device for "My booking".
      saveBooking(data.data.code, form.phone, `${data.data.dateLabel}, ${data.data.timeLabel}`);
      if (data.data.payment) {
        // The table is held while the guest pays the token.
        gaEvent("reservation_token_started", { channel: "form", party_size: party });
        window.location.href = data.data.payment.payPath;
        return;
      }
      setDone(data.data);
      gaEvent("reservation_completed", { channel: "form", party_size: party });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-[28px] border border-line bg-surface p-8 shadow-xl shadow-black/5">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">You&apos;re booked</p>
        <h2 className="mt-2 font-display text-4xl font-medium">{done.dateLabel} at {done.timeLabel}</h2>
        <p className="mt-2 text-muted">Table for {done.partySize} under {done.name}.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <div className="rounded-xl border border-gold/40 bg-surface-2 px-4 py-2">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Booking code</p>
            <p className="font-mono text-lg font-semibold text-gold">{done.code}</p>
          </div>
          {done.table && (
            <div className="rounded-xl border border-gold/40 bg-surface-2 px-4 py-2">
              <p className="text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Your table</p>
              <p className="font-mono text-lg font-semibold text-gold">{done.table}</p>
            </div>
          )}
        </div>
        {done.coupon && (
          <p className="mt-3 rounded-xl bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-300">
            <span className="font-mono font-semibold">{done.coupon.code}</span>: <PriceText text={done.coupon.label} />. Show this booking when you pay.
          </p>
        )}
        {done.tableRoom && <p className="mt-3 text-sm text-muted">{done.table?.split(" ").join(" · ")} is in the {done.tableRoom}.</p>}
        <p className="mt-4 text-sm text-muted">{account?.user ? "It's saved in your account." : "Keep this code to change or cancel with Olive."} <PriceText text={holdPolicy} /></p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
          <Link href={`/manage?code=${done.code}`} className="font-semibold text-gold underline underline-offset-4">Track, change or add food</Link>
          {account?.user && <Link href="/account" className="font-semibold text-gold underline underline-offset-4">My bookings</Link>}
          <button onClick={() => { setDone(null); setOrder({}); setPromo(null); setPromoInput(""); const p = account?.profile; setForm({ name: p?.full_name ?? "", phone: p?.mobile_number ?? "", email: p?.email ?? "", occasion: "", notes: "" }); }} className="font-semibold text-muted underline underline-offset-4">
            Make another booking
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-9">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Date
          <input type="date" required value={date} min={todayIn(timezone)} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Guests
          <select value={party} onChange={(e) => setParty(Number(e.target.value))} className={`${input} mt-1`}>
            {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "guest" : "guests"}</option>)}
            <option value={maxParty + 1}>{maxParty + 1}+ guests</option>
          </select>
        </label>
      </div>

      <fieldset className="mt-5">
        <legend className="text-sm font-medium">Time</legend>
        {loadingSlots ? (
          <p className="mt-2 text-sm text-muted">Checking tables…</p>
        ) : slots.length ? (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => {
              const full = s.tablesLeft === 0;
              return (
                <button
                  type="button"
                  key={s.time}
                  disabled={full}
                  onClick={() => setTime(s.time)}
                  aria-pressed={time === s.time}
                  aria-label={`${s.label}, ${s.note}`}
                  className={`flex flex-col items-center rounded-xl border px-2 py-2 transition ${
                    full
                      ? "cursor-not-allowed border-line/60 opacity-45"
                      : time === s.time
                        ? "border-primary bg-primary text-primary-fg"
                        : "border-line hover:border-gold"
                  }`}
                >
                  <span className={`text-sm font-medium ${full ? "line-through" : ""}`}>{s.label}</span>
                  <span
                    className={`mt-0.5 text-[10px] font-semibold tracking-wide ${
                      time === s.time && !full ? "opacity-80" : s.status === "few" ? "text-amber-600 dark:text-amber-400" : s.status === "full" ? "text-muted" : "text-emerald-700 dark:text-emerald-400"
                    }`}
                  >
                    {s.note}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-fg">
            {reason ?? "No times available."} {party > maxParty && <>Call <span className="font-semibold">{phone}</span>.</>}
          </p>
        )}
      </fieldset>

      {needsLogin ? (
        <div className="mt-5 rounded-2xl border border-gold/40 bg-surface-2 p-5">
          <p className="font-display text-2xl font-medium">Log in to book</p>
          <p className="mt-1 text-sm text-muted">Bookings are saved to your account so you can track, change or cancel them any time. Your date, time and guests stay picked.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" onClick={() => goLogin("login")} className="rounded-full bg-primary px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-primary-fg uppercase transition hover:opacity-90">Log in</button>
            <button type="button" onClick={() => goLogin("register")} className="rounded-full border border-line px-5 py-2.5 text-xs font-semibold tracking-[0.16em] uppercase transition hover:border-gold">Create account</button>
          </div>
        </div>
      ) : (
      <>
      {account?.profile && (
        <p className="mt-5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
          Booking as <span className="font-semibold text-fg">{account.profile.full_name}</span>
          <span className="rounded-full border border-gold/40 px-2 py-0.5 font-mono text-[11px] text-gold">{account.profile.customerCode}</span>
          <Link href="/account" className="underline underline-offset-4 hover:text-fg">My account</Link>
        </p>
      )}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Name
          <input required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Phone
          <input required type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Email <span className="font-normal text-muted">(optional)</span>
          <input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Occasion <span className="font-normal text-muted">(optional)</span>
          <select value={form.occasion} onChange={(e) => setForm({ ...form, occasion: e.target.value })} className={`${input} mt-1`}>
            <option value="">None</option>
            <option>Birthday</option>
            <option>Anniversary</option>
            <option>Date night</option>
            <option>Business</option>
          </select>
        </label>
      </div>
      <label className="mt-4 block text-sm font-medium">
        Notes <span className="font-normal text-muted">(allergies, high chair, patio)</span>
        <textarea rows={2} maxLength={300} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={`${input} mt-1`} />
      </label>
      </>
      )}

      <div className="mt-5">
        <button type="button" onClick={() => setShowFood(!showFood)} aria-expanded={showFood} className="flex w-full items-center justify-between rounded-xl border border-line px-4 py-3 text-left text-sm font-medium transition hover:border-gold">
          <span>Pre-order food <span className="font-normal text-muted">(optional, ready when you arrive)</span></span>
          <span className="text-muted">{lines.length ? `${lines.reduce((s, l) => s + l.qty, 0)} added` : showFood ? "−" : "+"}</span>
        </button>
        {showFood && <div className="mt-3"><PreorderPicker menu={menu} value={order} onChange={setOrder} /></div>}
      </div>

      <div className="mt-5 rounded-xl border border-dashed border-line p-4">
        <label htmlFor="promo" className="text-sm font-medium">Promo code <span className="font-normal text-muted">(optional)</span></label>
        {promo ? (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-500/10 px-4 py-3">
            <p className="text-sm text-emerald-800 dark:text-emerald-300">
              <span className="font-mono font-semibold tracking-wider">{promo.code}</span> applied: <PriceText text={promo.label} />
              <span className="block text-xs opacity-80">Your pre-order is discounted now; the rest comes off when you pay at the restaurant.</span>
            </p>
            <button type="button" onClick={() => { setPromo(null); setPromoInput(""); }} className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-fg">Remove</button>
          </div>
        ) : (
          <div className="mt-2 flex gap-2">
            <input
              id="promo"
              value={promoInput}
              onChange={(e) => { setPromoInput(e.target.value.toUpperCase()); setPromoError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void applyPromo(); } }}
              placeholder="e.g. NEW10"
              autoComplete="off"
              aria-invalid={!!promoError}
              aria-describedby={promoError ? "promo-err" : undefined}
              className={`${input} font-mono tracking-wider uppercase`}
            />
            <button type="button" onClick={applyPromo} disabled={promoBusy || !promoInput.trim()} className="shrink-0 rounded-xl border border-line px-5 text-xs font-semibold tracking-[0.16em] uppercase transition hover:border-gold disabled:opacity-40">
              {promoBusy ? "…" : "Apply"}
            </button>
          </div>
        )}
        {promoError && <p id="promo-err" role="alert" className="mt-2 text-sm text-red-600 dark:text-red-300"><PriceText text={promoError} /></p>}
      </div>

      {quoteKey && (quoteError ? (
        <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300"><PriceText text={quoteError} /></p>
      ) : (
        <div className="mt-4"><TokenBox quote={quote} note={tokenNote} /></div>
      ))}

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300"><PriceText text={error} /></p>}

      <button type="submit" disabled={submitting || (!needsLogin && !time) || party > maxParty} className="mt-6 w-full rounded-full bg-primary py-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary-fg transition hover:opacity-90 disabled:opacity-40">
        {needsLogin ? "Log in to continue" : submitting ? "Booking…" : quote && quote.amountUsd > 0 ? "Continue to pay token" : "Confirm reservation"}
      </button>
    </form>
  );
}
