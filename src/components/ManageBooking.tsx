"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PreorderMenuItem } from "@/lib/restaurant";
import PreorderPicker, { orderLines, type Order } from "./PreorderPicker";
import { Price } from "./Price";
import TokenBox, { type QuoteView } from "./TokenBox";

interface Booking {
  code: string; name: string; date: string; dateLabel: string; time: string; timeLabel: string; partySize: number;
  table?: string; tableRoom?: string; notes?: string; status: string; paidUsd: number; preorderTotalUsd: number;
  preorder: { id: string; name: string; qty: number; priceUsd: number }[];
}
interface Slot { time: string; label: string; tablesLeft: number; status: string; note: string }

const input = "w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-fg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20";
const toOrder = (b: Booking): Order => Object.fromEntries(b.preorder.map((l) => [l.id, l.qty]));

export default function ManageBooking({ menu, maxParty, tokenNote }: { menu: PreorderMenuItem[]; maxParty: number; tokenNote: string }) {
  const [code, setCode] = useState(useSearchParams().get("code") ?? "");
  const [last4, setLast4] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Edits
  const [date, setDate] = useState("");
  const [party, setParty] = useState(2);
  const [time, setTime] = useState("");
  const [order, setOrder] = useState<Order>({});
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<{ key: string; list: Slot[]; reason?: string } | null>(null);
  const [quoted, setQuoted] = useState<{ key: string; quote: QuoteView | null; error: string | null } | null>(null);

  const api = (action: string, extra: Record<string, unknown> = {}) =>
    fetch("/api/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, phone_last4: last4, action, ...extra }) }).then((r) => r.json());

  function adopt(b: Booking) {
    setBooking(b);
    setDate(b.date);
    setParty(b.partySize);
    setTime(b.time);
    setOrder(toOrder(b));
    setNotes(b.notes ?? "");
  }

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const d = (await api("lookup")) as { ok: boolean; data?: Booking; error?: string };
    setBusy(false);
    if (!d.ok || !d.data) return setError(d.error ?? "Not found.");
    adopt(d.data);
  }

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
    setMessage("Saved. Your booking is updated.");
  }

  async function cancel() {
    if (!confirm("Cancel this booking?")) return;
    setBusy(true);
    const d = (await api("cancel")) as { ok: boolean; data?: Booking & { refundUsd: number }; error?: string };
    setBusy(false);
    if (!d.ok || !d.data) return setError(d.error ?? "Couldn't cancel.");
    adopt(d.data);
    setMessage(d.data.refundUsd ? `Cancelled. Your token will be refunded.` : "Cancelled.");
  }

  if (!booking) {
    return (
      <form onSubmit={lookup} className="mt-10 grid gap-4 rounded-[28px] border border-line bg-surface p-7 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="text-sm font-medium">Booking code<input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="OE-AB12C" className={`${input} mt-1 font-mono`} /></label>
        <label className="text-sm font-medium">Last 4 digits of phone<input required inputMode="numeric" maxLength={4} value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))} className={`${input} mt-1`} /></label>
        <button disabled={busy} className="rounded-full bg-primary px-7 py-3.5 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase disabled:opacity-40">{busy ? "Finding…" : "Find booking"}</button>
        {error && <p className="text-sm text-red-600 sm:col-span-3">{error}</p>}
      </form>
    );
  }

  const editable = booking.status === "confirmed";
  return (
    <div className="mt-10 space-y-6">
      <div className="rounded-[28px] border border-line bg-surface p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase"><span className="font-mono">{booking.code}</span> · {booking.status.replace("_", " ")}</p>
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
        {message && <p className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">{message}</p>}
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
          {changeKey && (quoteError ? <p className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">{quoteError}</p> : <div className="mt-4"><TokenBox quote={quote} note={tokenNote} /></div>)}
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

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
