"use client";

import { alertPopup, confirmPopup, toast } from "@/lib/popup";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { convertText } from "@/lib/currency";
import { useCurrency } from "@/lib/useCurrency";
import { forgetBooking, saveBooking, savedBookings, type SavedBooking } from "@/lib/myBookings";
import type { PreorderMenuItem } from "@/lib/restaurant";
import PreorderPicker, { orderLines, type Order } from "./PreorderPicker";
import { Price, PriceText } from "./Price";
import TokenBox, { type QuoteView } from "./TokenBox";

interface Booking {
  code: string; name: string; date: string; dateLabel: string; time: string; timeLabel: string; partySize: number;
  table?: string; tableRoom?: string; notes?: string; status: string; paidUsd: number; preorderTotalUsd: number;
  preorder: { id: string; name: string; qty: number; priceUsd: number }[];
}
interface PendingPayment { payPath: string; amountUsd: number; holdUntil?: string }
interface Slot { time: string; label: string; tablesLeft: number; status: string; note: string }

const input = "w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-fg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20";
const toOrder = (b: Booking): Order => Object.fromEntries(b.preorder.map((l) => [l.id, l.qty]));

export default function ManageBooking({ menu, maxParty, tokenNote }: { menu: PreorderMenuItem[]; maxParty: number; tokenNote: string }) {
  const codeParam = useSearchParams().get("code") ?? "";
  const [code, setCode] = useState(codeParam);
  const [saved, setSaved] = useState<SavedBooking[]>([]);
  const [pending, setPending] = useState<PendingPayment | null>(null);
  const [last4, setLast4] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const currency = useCurrency();

  // Edits
  const [date, setDate] = useState("");
  const [party, setParty] = useState(2);
  const [time, setTime] = useState("");
  const [order, setOrder] = useState<Order>({});
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<{ key: string; list: Slot[]; reason?: string } | null>(null);
  const [quoted, setQuoted] = useState<{ key: string; quote: QuoteView | null; error: string | null } | null>(null);

  const api = (action: string, extra: Record<string, unknown> = {}, who = { code, last4 }) =>
    fetch("/api/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: who.code, phone_last4: who.last4, action, ...extra }) }).then((r) => r.json());

  function adopt(b: Booking) {
    setBooking(b);
    setDate(b.date);
    setParty(b.partySize);
    setTime(b.time);
    setOrder(toOrder(b));
    setNotes(b.notes ?? "");
  }

  async function open(c: string, l4: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    const d = (await api("lookup", {}, { code: c, last4: l4 })) as { ok: boolean; data?: Booking; pendingPayment?: PendingPayment | null; error?: string };
    setBusy(false);
    if (!d.ok || !d.data) return setError(d.error ?? "Not found.");
    setCode(c);
    setLast4(l4);
    setPending(d.pendingPayment ?? null);
    saveBooking(d.data.code, l4, `${d.data.dateLabel}, ${d.data.timeLabel}`);
    adopt(d.data);
  }

  function lookup(e: React.FormEvent) {
    e.preventDefault();
    void open(code.trim().toUpperCase(), last4);
  }

  // Bookings made on this device; open straight away when the link names one of them.
  useEffect(() => {
    const t = setTimeout(() => {
      const list = savedBookings();
      setSaved(list);
      const match = list.find((b) => b.code === codeParam.toUpperCase());
      if (match) void open(match.code, match.last4);
    }, 0);
    return () => clearTimeout(t);
    // Runs once on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Times for the chosen date and party, not counting this booking against itself.
  const slotKey = booking ? `${date}|${party}` : "";
  useEffect(() => {
    if (!slotKey) return;
    let cancelled = false;
    void api("availability", { date, partySize: party }).then((d: { allSlots?: Slot[]; reason?: string }) => {
      if (!cancelled) setSlots({ key: slotKey, list: d.allSlots ?? [], reason: d.reason });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotKey]);
  const slotList = slots?.key === slotKey ? slots.list : null;
  const timeOk = !!slotList?.some((s) => s.time === time && s.tablesLeft > 0);

  const lines = orderLines(order);
  const change = useMemo(() => {
    if (!booking) return null;
    const c: Record<string, unknown> = {};
    if (date !== booking.date) c.date = date;
    if (time !== booking.time) c.time = time;
    if (party !== booking.partySize) c.partySize = party;
    if (JSON.stringify(lines) !== JSON.stringify(orderLines(toOrder(booking)))) c.preorder = lines;
    if (notes !== (booking.notes ?? "")) c.notes = notes;
    return Object.keys(c).length ? c : null;
  }, [booking, date, time, party, lines, notes]);
  const changeKey = change && timeOk ? JSON.stringify(change) : "";
  const quote = quoted?.key === changeKey ? quoted.quote : null;
  const quoteError = quoted?.key === changeKey ? quoted.error : null;

  useEffect(() => {
    if (!changeKey) return;
    let cancelled = false;
    const t = setTimeout(() => {
      void api("preview", { change }).then((d: { ok: boolean; data?: { quote?: QuoteView }; error?: string }) => {
        if (!cancelled) setQuoted({ key: changeKey, quote: d.ok ? (d.data?.quote ?? null) : null, error: d.ok ? null : (d.error ?? null) });
      });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changeKey]);

  async function save() {
    setBusy(true);
    setError(null);
    const d = (await api("change", { change })) as { ok: boolean; data?: Booking & { payment?: { payPath: string } }; error?: string };
    setBusy(false);
    if (!d.ok || !d.data) return setError(d.error ?? "Couldn't save.");
    if (d.data.payment) return void (window.location.href = d.data.payment.payPath);
    adopt(d.data);
    void toast("success", "Saved. Your booking is updated.");
  }

  async function cancel() {
    const sure = await confirmPopup({
      title: "Cancel this booking?",
      text: `${booking?.dateLabel ?? ""}, ${booking?.timeLabel ?? ""}. Tokens are refunded if you cancel at least 2 hours before.`,
      confirmText: "Yes, cancel it",
      danger: true,
    });
    if (!sure) return;
    setBusy(true);
    const d = (await api("cancel")) as { ok: boolean; data?: Booking & { refundUsd: number }; error?: string };
    setBusy(false);
    if (!d.ok || !d.data) return void alertPopup("error", "Couldn't cancel", convertText(d.error ?? "Please try again.", currency));
    adopt(d.data);
    void alertPopup("success", "Booking cancelled", d.data.refundUsd ? "Your token will be refunded." : undefined);
  }

  if (!booking) {
    return (
      <div className="mt-10 space-y-6">
        {saved.length > 0 && (
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase">Booked on this device</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {saved.map((b) => (
                <li key={b.code} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
                  <button onClick={() => open(b.code, b.last4)} disabled={busy} className="min-w-0 text-left">
                    <p className="font-mono text-sm font-semibold text-gold">{b.code}</p>
                    <p className="truncate text-sm text-muted">{b.label ?? "View booking"}</p>
                  </button>
                  <div className="flex shrink-0 items-center gap-3">
                    <button onClick={() => open(b.code, b.last4)} disabled={busy} className="rounded-full bg-primary px-4 py-2 text-[11px] font-semibold tracking-[0.15em] text-primary-fg uppercase">Open</button>
                    <button onClick={() => { forgetBooking(b.code); setSaved(savedBookings()); }} aria-label={`Remove ${b.code} from this device`} title="Remove from this device" className="text-lg leading-none text-muted hover:text-fg">×</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <form onSubmit={lookup} className="grid gap-4 rounded-[28px] border border-line bg-surface p-7 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <p className="text-sm text-muted sm:col-span-3">{saved.length ? "Booked somewhere else? " : ""}Enter your booking code (from your confirmation) and the last 4 digits of the phone you booked with.</p>
          <label className="text-sm font-medium">Booking code<input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="OE-AB12C" className={`${input} mt-1 font-mono`} /></label>
          <label className="text-sm font-medium">Last 4 digits of phone<input required inputMode="numeric" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))} className={`${input} mt-1`} /></label>
          <button disabled={busy} className="rounded-full bg-primary px-7 py-3.5 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase disabled:opacity-40">{busy ? "Finding…" : "Find booking"}</button>
          {error && <p className="text-sm text-red-600 sm:col-span-3"><PriceText text={error} /></p>}
        </form>
      </div>
    );
  }

  const editable = booking.status === "confirmed";
  return (
    <div className="mt-10 space-y-6">
      <button onClick={() => { setBooking(null); setSaved(savedBookings()); setMessage(null); setError(null); }} className="text-sm font-semibold text-muted hover:text-fg">← My bookings</button>
      <Tracker status={booking.status} holdUntil={pending?.holdUntil} />
      {pending && booking.status === "pending_payment" && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
          <p className="text-sm text-amber-900 dark:text-amber-200">Your table is held until the token is paid.</p>
          <a href={pending.payPath} className="rounded-full bg-primary px-5 py-2.5 text-xs font-semibold tracking-[0.15em] text-primary-fg uppercase">Pay token · <Price usd={pending.amountUsd} /></a>
        </div>
      )}
      <div className="rounded-[28px] border border-line bg-surface p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase"><span className="font-mono">{booking.code}</span> · {booking.status === "pending_payment" ? "awaiting token" : booking.status.replace("_", " ")}</p>
            <p className="mt-2 font-display text-3xl font-medium">{booking.dateLabel} at {booking.timeLabel}</p>
            <p className="mt-1 text-muted">Table for {booking.partySize} under {booking.name}</p>
          </div>
          {booking.table && (
            <div className="rounded-xl border border-gold/40 bg-surface-2 px-4 py-2 text-right">
              <p className="text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Your table</p>
              <p className="font-mono text-lg font-semibold text-gold">{booking.table}</p>
              <p className="text-xs text-muted">{booking.tableRoom}</p>
            </div>
          )}
        </div>
        {booking.preorder.length > 0 && (
          <p className="mt-4 text-sm text-muted">Pre-ordered: {booking.preorder.map((l) => `${l.qty} × ${l.name}`).join(", ")} (<Price usd={booking.preorderTotalUsd} />)</p>
        )}
        {booking.paidUsd > 0 && <p className="mt-1 text-sm text-muted">Tokens paid: <Price usd={booking.paidUsd} className="font-semibold text-fg" />, credited to your bill.</p>}
        {message && <p className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"><PriceText text={message} /></p>}
      </div>

      {editable && (
        <div className="rounded-[28px] border border-line bg-surface p-7">
          <h2 className="font-display text-3xl font-medium">Make changes</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} /></label>
            <label className="text-sm font-medium">Guests
              <select value={party} onChange={(e) => setParty(Number(e.target.value))} className={`${input} mt-1`}>
                {Array.from({ length: maxParty }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "guest" : "guests"}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {slotList === null ? <p className="col-span-full text-sm text-muted">Checking tables…</p> : slotList.length === 0 ? <p className="col-span-full text-sm text-muted">{slots?.reason ?? "No times that day."}</p> : slotList.map((s) => (
              <button key={s.time} type="button" disabled={s.tablesLeft === 0} onClick={() => setTime(s.time)} aria-pressed={time === s.time}
                className={`flex flex-col items-center rounded-xl border px-2 py-2 transition ${s.tablesLeft === 0 ? "cursor-not-allowed opacity-45" : time === s.time ? "border-primary bg-primary text-primary-fg" : "border-line hover:border-gold"}`}>
                <span className={`text-sm font-medium ${s.tablesLeft === 0 ? "line-through" : ""}`}>{s.label}</span>
                <span className={`text-[10px] font-semibold ${time === s.time ? "opacity-80" : s.status === "few" ? "text-amber-600" : s.status === "full" ? "text-muted" : "text-emerald-700 dark:text-emerald-400"}`}>{s.note}</span>
              </button>
            ))}
          </div>

          <p className="mt-6 text-sm font-medium">Food pre-order</p>
          <div className="mt-2"><PreorderPicker menu={menu} value={order} onChange={setOrder} /></div>

          <label className="mt-5 block text-sm font-medium">Notes <span className="font-normal text-muted">(free to change)</span>
            <textarea rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${input} mt-1`} />
          </label>

          {change && !timeOk && <p className="mt-4 text-sm text-amber-700">Pick an available time to continue.</p>}
          {changeKey && (quoteError ? <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300"><PriceText text={quoteError} /></p> : <div className="mt-4"><TokenBox quote={quote} note={tokenNote} /></div>)}
          {error && <p className="mt-4 text-sm text-red-600"><PriceText text={error} /></p>}

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button disabled={busy || !changeKey || !!quoteError || !quote} onClick={save} className="rounded-full bg-primary px-8 py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase disabled:opacity-40">
              {busy ? "Saving…" : quote && quote.amountUsd > 0 ? "Continue to pay token" : "Save changes"}
            </button>
            <button disabled={busy} onClick={cancel} className="text-sm font-semibold text-red-600 underline underline-offset-4">Cancel booking</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Where the booking is: made → confirmed → seated, or cancelled. */
function Tracker({ status, holdUntil }: { status: string; holdUntil?: string }) {
  const [now] = useState(() => Date.now());
  if (status === "cancelled" || status === "no_show") {
    return <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-4 text-sm font-medium text-red-700 dark:text-red-300">{status === "cancelled" ? "This booking is cancelled." : "This booking was marked as a no-show."}</p>;
  }
  const expired = status === "pending_payment" && !!holdUntil && Date.parse(holdUntil) < now;
  const steps = [
    { label: "Booking made", done: true },
    { label: status === "pending_payment" ? (expired ? "Hold expired, pay to retry" : "Waiting for token") : "Confirmed", done: status === "confirmed" || status === "seated" },
    { label: "Seated, enjoy!", done: status === "seated" },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <ol className="grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-4" aria-label="Booking status">
      {steps.map((s, i) => (
        <li key={s.label} className="flex flex-col items-center gap-2 text-center" aria-current={i === current ? "step" : undefined}>
          <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${s.done ? "bg-emerald-600 text-white" : i === current ? (expired ? "bg-red-500 text-white" : "bg-amber-500 text-white") : "bg-surface-2 text-muted"}`}>
            {s.done ? "✓" : i + 1}
          </span>
          <span className={`text-xs font-medium ${s.done || i === current ? "text-fg" : "text-muted"}`}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}
