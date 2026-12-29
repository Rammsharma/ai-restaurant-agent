"use client";

import { useCallback, useEffect, useState } from "react";

interface Table { id: string; room: string; seats: number; active: boolean }
interface FloorBooking { id: string; code: string; name: string; time: string; partySize: number; table: string; status: string; coupon?: string }
interface Floor { date: string; seatingMinutes: number; slots: { time: string; label: string; service: string }[]; tables: Table[]; bookings: FloorBooking[] }

const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const t12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
};
const todayIn = (tz: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

/**
 * Who sits where on any day. Pick a date and a time: tables held at that time are
 * filled green with the guest's name. "Whole day" marks every table with a booking.
 */
export default function FloorView({ headers, timezone = "America/Chicago" }: { headers: () => HeadersInit; timezone?: string }) {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("all");
  const [floor, setFloor] = useState<Floor | null>(null);

  const load = useCallback(
    async (d: string) => {
      const res = await fetch(`/api/admin/floor?date=${d}`, { headers: headers(), cache: "no-store" });
      if (res.ok) setFloor(await res.json());
    },
    [headers],
  );

  useEffect(() => {
    const t = setTimeout(() => {
      const d = date || todayIn(timezone);
      if (!date) setDate(d);
      void load(d);
    }, 0);
    const i = setInterval(() => date && load(date), 20_000);
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, [date, load, timezone]);

  const tables = (floor?.tables ?? []).filter((t) => t.active);
  const rooms = [...new Set(tables.map((t) => t.room))];
  const seat = floor?.seatingMinutes ?? 90;
  // Bookings holding a table at the chosen time (a booking holds it for the seating length).
  const at = (tableId: string) =>
    (floor?.bookings ?? [])
      .filter((b) => b.table === tableId && (time === "all" || (mins(b.time) <= mins(time) && mins(time) < mins(b.time) + seat)))
      .sort((a, b) => a.time.localeCompare(b.time));
  const booked = tables.filter((t) => at(t.id).length > 0);
  const seatsBooked = booked.reduce((s, t) => s + t.seats, 0);
  const guests = time === "all" ? (floor?.bookings ?? []).reduce((s, b) => s + b.partySize, 0) : booked.reduce((s, t) => s + at(t.id).reduce((x, b) => x + b.partySize, 0), 0);
  const pct = tables.length ? Math.round((booked.length / tables.length) * 100) : 0;

  return (
    <section className="rounded-2xl bg-white ring-1 ring-stone-200">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 px-5 py-4">
        <div>
          <h3 className="font-semibold">Floor view</h3>
          <p className="text-sm text-stone-500">Green tables are booked. Pick any day and time.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <label className="flex flex-col text-xs text-stone-500">
            Date
            <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setTime("all"); }} className="mt-1 rounded-lg border border-stone-300 px-2 py-1.5 text-sm text-stone-900" />
          </label>
          <label className="flex flex-col text-xs text-stone-500">
            Time
            <select value={time} onChange={(e) => setTime(e.target.value)} className="mt-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm text-stone-900">
              <option value="all">Whole day</option>
              {floor?.slots.map((s) => <option key={s.time} value={s.time}>{s.label} · {s.service}</option>)}
            </select>
          </label>
        </div>
      </div>

      {!floor ? (
        <p className="px-5 py-6 text-sm text-stone-500">Loading…</p>
      ) : (
        <div className="space-y-5 px-5 py-5">
          {/* Summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Tables booked", `${booked.length} / ${tables.length}`, "text-emerald-700"],
              ["Tables free", String(tables.length - booked.length), "text-ink"],
              ["Seats taken", `${seatsBooked} / ${tables.reduce((s, t) => s + t.seats, 0)}`, "text-ink"],
              ["Guests", String(guests), "text-ink"],
            ].map(([k, v, c]) => (
              <div key={k} className="rounded-xl bg-stone-50 px-4 py-3">
                <p className="text-xs text-stone-500">{k}</p>
                <p className={`mt-0.5 text-xl font-semibold tabular-nums ${c}`}>{v}</p>
              </div>
            ))}
          </div>
          <div>
            <div className="h-2.5 overflow-hidden rounded-full bg-stone-100" role="img" aria-label={`${pct}% of tables booked`}>
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-stone-500">
              {pct}% booked {time === "all" ? "at some point this day" : `at ${t12(time)}`}
              {floor.slots.length === 0 && " · closed this day"}
            </p>
          </div>

          {rooms.map((room) => (
            <div key={room}>
              <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{room}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
                {tables.filter((t) => t.room === room).map((t) => {
                  const bs = at(t.id);
                  const isBooked = bs.length > 0;
                  return (
                    <div
                      key={t.id}
                      title={bs.map((b) => `${t12(b.time)} ${b.name} (${b.partySize})`).join("\n")}
                      className={`min-h-[96px] rounded-xl border p-3 text-sm transition ${isBooked ? "border-emerald-600 bg-emerald-500 text-white shadow-sm" : "border-stone-200 bg-white text-stone-700"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">{t.id.split(" ")[1]}</span>
                        <span className={`text-[11px] ${isBooked ? "text-white/85" : "text-stone-400"}`}>{t.seats} seats</span>
                      </div>
                      {isBooked ? (
                        <>
                          <p className="mt-1.5 text-[11px] font-bold tracking-wider uppercase">
                            ✓ Booked{bs.length > 1 ? ` · ${bs.length}` : ""}
                          </p>
                          <p className="truncate text-xs">{bs[0].name} · {bs[0].partySize}p</p>
                          <p className="truncate text-[11px] text-white/85">{bs.map((b) => t12(b.time)).join(", ")}{bs[0].coupon ? ` · ${bs[0].coupon}` : ""}</p>
                        </>
                      ) : (
                        <p className="mt-1.5 text-[11px] font-semibold tracking-wider text-stone-400 uppercase">Free</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <p className="flex items-center gap-4 text-xs text-stone-500">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-500" aria-hidden /> Booked</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-stone-300 bg-white" aria-hidden /> Free</span>
            <span>A booking holds its table for {seat} minutes.</span>
          </p>
        </div>
      )}
    </section>
  );
}
