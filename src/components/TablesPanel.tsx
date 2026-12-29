"use client";

import { alertPopup, confirmPopup, toast } from "@/lib/popup";
import { useCallback, useEffect, useState } from "react";

interface DiningTable { id: string; room: string; seats: number; active: boolean }
interface Booking { date: string; time: string; status: string; table?: string; name: string }

const t12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
};

/** Floor plan editor. Tables live in the database; the booking page and Olive read them from there. */
export default function TablesPanel({ headers, upcoming, today }: { headers: () => HeadersInit; upcoming: Booking[]; today?: string }) {
  const [tables, setTables] = useState<DiningTable[] | null>(null);
  const [draft, setDraft] = useState({ id: "", room: "", seats: 4 });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/tables", { headers: headers(), cache: "no-store" });
    if (res.ok) setTables(((await res.json()) as { tables: DiningTable[] }).tables);
  }, [headers]);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function call(method: "PUT" | "DELETE", body?: DiningTable, id?: string) {
    setError(null);
    const res = await fetch(`/api/admin/tables${id ? `?id=${encodeURIComponent(id)}` : ""}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
    const data = (await res.json()) as { tables?: DiningTable[]; error?: string };
    if (!res.ok) {
      setError(data.error ?? "Couldn't save.");
      void alertPopup("error", "Couldn't save", data.error ?? "Please try again.");
      return false;
    }
    if (data.tables) setTables(data.tables);
    return true;
  }

  const rooms = [...new Set((tables ?? []).map((t) => t.room))];
  const todays = upcoming.filter((b) => b.date === today && b.status !== "cancelled" && b.table);
  const active = (tables ?? []).filter((t) => t.active);

  return (
    <section className="rounded-2xl bg-white ring-1 ring-stone-200">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200 px-5 py-4">
        <div>
          <h2 className="font-semibold">Tables</h2>
          <p className="text-sm text-stone-500">
            {active.length} active tables, {active.reduce((s, t) => s + t.seats, 0)} seats. Guests see &ldquo;Only N left&rdquo; and their table number from this list.
          </p>
        </div>
      </div>
      {!tables ? (
        <p className="px-5 py-6 text-sm text-stone-500">Loading…</p>
      ) : (
        <div className="space-y-5 px-5 py-4">
          {rooms.map((room) => (
            <div key={room}>
              <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{room}</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {tables.filter((t) => t.room === room).map((t) => {
                  const next = todays.filter((b) => b.table === t.id).sort((a, b) => a.time.localeCompare(b.time));
                  return (
                    <div key={t.id} className={`rounded-xl border p-3 text-sm ${t.active ? "border-stone-200" : "border-dashed border-stone-300 opacity-55"}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold">{t.id}</span>
                        <select
                          aria-label={`Seats at ${t.id}`}
                          value={t.seats}
                          onChange={(e) => call("PUT", { ...t, seats: Number(e.target.value) })}
                          className="rounded border border-stone-200 bg-white px-1 py-0.5 text-xs"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} seats</option>)}
                        </select>
                      </div>
                      <p title={next.map((b) => `${t12(b.time)} ${b.name}`).join(", ")} className="mt-1 h-4 truncate text-xs text-stone-500">{next.length ? `Next service: ${next.map((b) => t12(b.time)).join(", ")}` : t.active ? "Free next service" : "Not in use"}</p>
                      <div className="mt-2 flex gap-2 text-xs">
                        <button onClick={() => call("PUT", { ...t, active: !t.active })} className="font-medium text-olive-700 hover:underline">{t.active ? "Take out" : "Put back"}</button>
                        <button onClick={async () => (await confirmPopup({ title: `Delete ${t.id}?`, text: "Future bookings can't be given this table. Tables with confirmed bookings can't be deleted.", confirmText: "Delete table", danger: true })) && (await call("DELETE", undefined, t.id)) && toast("success", `${t.id} deleted`)} className="font-medium text-red-700 hover:underline">Delete</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (await call("PUT", { ...draft, active: true })) setDraft({ id: "", room: draft.room, seats: 4 });
            }}
            className="flex flex-wrap items-end gap-2 border-t border-stone-100 pt-4 text-sm"
          >
            <label className="flex flex-col text-xs text-stone-500">Table
              <input required placeholder="R1 T9" value={draft.id} onChange={(e) => setDraft({ ...draft, id: e.target.value })} className="mt-1 w-24 rounded-lg border border-stone-300 px-2 py-1.5 text-sm text-stone-900" />
            </label>
            <label className="flex flex-col text-xs text-stone-500">Room
              <input required list="rooms" placeholder="Main Dining Room" value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} className="mt-1 w-48 rounded-lg border border-stone-300 px-2 py-1.5 text-sm text-stone-900" />
              <datalist id="rooms">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
            </label>
            <label className="flex flex-col text-xs text-stone-500">Seats
              <input required type="number" min={1} max={20} value={draft.seats} onChange={(e) => setDraft({ ...draft, seats: Number(e.target.value) })} className="mt-1 w-20 rounded-lg border border-stone-300 px-2 py-1.5 text-sm text-stone-900" />
            </label>
            <button className="rounded-lg bg-stone-900 px-3 py-2 text-xs font-semibold text-white">Add table</button>
            {error && <p className="w-full text-sm text-red-700">{error}</p>}
          </form>
        </div>
      )}
    </section>
  );
}
