"use client";

import { useEffect, useState } from "react";
import { context, gaEvent } from "@/lib/client";

interface Slot { time: string; label: string; service: string }
interface Confirmed { code: string; dateLabel: string; timeLabel: string; partySize: number; name: string }

function todayIn(tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const input = "w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-fg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20";

export default function ReservationForm({ maxParty, phone }: { maxParty: number; phone: string }) {
  const [date, setDate] = useState(() => todayIn("America/Chicago"));
  const [party, setParty] = useState(2);
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[]; reason: string | null } | null>(null);
  const [picked, setPicked] = useState("");
  const key = `${date}|${party}`;
  const loadingSlots = loaded?.key !== key;
  const slots = loadingSlots ? [] : loaded!.slots;
  const reason = loadingSlots ? null : loaded!.reason;
  // A picked time only counts if it's still offered for the current date and party size.
  const time = slots.some((s) => s.time === picked) ? picked : "";
  const setTime = setPicked;
  const [form, setForm] = useState({ name: "", phone: "", email: "", occasion: "", notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<Confirmed | null>(null);

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    const k = `${date}|${party}`;
    fetch(`/api/availability?date=${date}&party=${party}`)
      .then((r) => r.json())
      .then((d: { slots: Slot[]; reason?: string }) => {
        if (!cancelled) setLoaded({ key: k, slots: d.slots ?? [], reason: d.reason ?? null });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key: k, slots: [], reason: "Couldn't load times. Please try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [date, party]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!time) return setError("Please pick a time.");
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, date, time, partySize: party, ...context() }),
      });
      const data = (await res.json()) as { ok: boolean; data?: Confirmed; error?: string; alternatives?: string[] };
      if (!data.ok || !data.data) {
        setError(data.error + (data.alternatives?.length ? ` Try ${data.alternatives.join(", ")}.` : ""));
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
        <p className="mt-4 inline-block rounded-xl border border-gold/40 bg-surface-2 px-4 py-2 font-mono text-lg font-semibold text-gold">{done.code}</p>
        <p className="mt-4 text-sm text-muted">Keep this code to change or cancel with Olive. We hold tables for 15 minutes.</p>
        <button onClick={() => { setDone(null); setForm({ name: "", phone: "", email: "", occasion: "", notes: "" }); }} className="mt-6 font-semibold text-gold underline underline-offset-4">
          Make another booking
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-9">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Date
          <input type="date" required value={date} min={todayIn("America/Chicago")} onChange={(e) => setDate(e.target.value)} className={`${input} mt-1`} />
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
            {slots.map((s) => (
              <button
                type="button"
                key={s.time}
                onClick={() => setTime(s.time)}
                aria-pressed={time === s.time}
                className={`rounded-xl border px-2 py-2 text-sm font-medium transition ${time === s.time ? "border-primary bg-primary text-primary-fg" : "border-line hover:border-gold"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 rounded-xl bg-surface-2 px-4 py-3 text-sm text-fg">
            {reason ?? "No times available."} {party > maxParty && <>Call <span className="font-semibold">{phone}</span>.</>}
          </p>
        )}
      </fieldset>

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

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{error}</p>}

      <button type="submit" disabled={submitting || !time || party > maxParty} className="mt-6 w-full rounded-full bg-primary py-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary-fg transition hover:opacity-90 disabled:opacity-40">
        {submitting ? "Booking…" : "Confirm reservation"}
      </button>
    </form>
  );
}
