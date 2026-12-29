"use client";

import { useState } from "react";
import { context, gaEvent } from "@/lib/client";
import { ROOFTOP_PACKAGES } from "@/lib/restaurant";

const field = "w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-fg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20";
const EVENT_TYPES = [
  ["birthday", "Birthday"],
  ["anniversary", "Anniversary"],
  ["engagement", "Engagement / celebration"],
  ["corporate", "Corporate / team night"],
  ["other", "Something else"],
] as const;

export default function EventInquiryForm({ defaultSpace = "rooftop" }: { defaultSpace?: "rooftop" | "olive-room" }) {
  const [form, setForm] = useState({ space: defaultSpace, eventType: "birthday", packageId: "", date: "", guests: "20", name: "", phone: "", email: "", notes: "" });
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, packageId: form.packageId || undefined, ...context() }),
      });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error ?? "Something went wrong.");
      gaEvent("event_inquiry", { space: form.space, guests: Number(form.guests) });
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setState("idle");
    }
  }

  if (state === "sent") {
    return (
      <div className="rounded-[28px] border border-gold/40 bg-surface p-8 text-center sm:p-12">
        <p className="text-xs font-semibold tracking-[0.25em] text-gold uppercase">Request received</p>
        <h3 className="mt-3 font-display text-4xl font-medium">We&apos;ll be in touch soon</h3>
        <p className="mx-auto mt-3 max-w-md text-muted">Our events team will call or email {form.name.split(" ")[0]} within one business day with availability and a proposal.</p>
        <button onClick={() => setState("idle")} className="mt-6 text-sm font-semibold text-gold underline underline-offset-4">Send another request</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-[28px] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-9">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Space
          <select value={form.space} onChange={set("space")} className={`${field} mt-1`}>
            <option value="rooftop">The Rooftop (15–100 guests)</option>
            <option value="olive-room">The Olive Room (up to 30)</option>
          </select>
        </label>
        <label className="text-sm font-medium">
          Occasion
          <select value={form.eventType} onChange={set("eventType")} className={`${field} mt-1`}>
            {EVENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Date
          <input type="date" required value={form.date} onChange={set("date")} className={`${field} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Guests
          <input type="number" required min={2} max={150} value={form.guests} onChange={set("guests")} className={`${field} mt-1`} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Package <span className="font-normal text-muted">(optional)</span>
          <select value={form.packageId} onChange={set("packageId")} className={`${field} mt-1`}>
            <option value="">Not sure yet, suggest one</option>
            {ROOFTOP_PACKAGES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">
          Name
          <input required autoComplete="name" value={form.name} onChange={set("name")} className={`${field} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Phone
          <input required type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} className={`${field} mt-1`} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Email <span className="font-normal text-muted">(optional)</span>
          <input type="email" autoComplete="email" value={form.email} onChange={set("email")} className={`${field} mt-1`} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Tell us about it <span className="font-normal text-muted">(theme, cake, dietary needs, budget)</span>
          <textarea rows={3} maxLength={600} value={form.notes} onChange={set("notes")} className={`${field} mt-1`} />
        </label>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={state === "sending"} className="mt-6 w-full rounded-full bg-primary py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase transition hover:opacity-90 disabled:opacity-50">
        {state === "sending" ? "Sending…" : "Request a proposal"}
      </button>
      <p className="mt-3 text-center text-xs text-muted">No payment now. The events team confirms availability and pricing first.</p>
    </form>
  );
}
