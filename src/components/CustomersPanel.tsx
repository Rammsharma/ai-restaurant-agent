"use client";

import { useCallback, useEffect, useState } from "react";

interface CustomerBooking { id: string; code: string; date: string; dateLabel: string; time: string; timeLabel: string; partySize: number; table?: string; status: string; paidUsd: number; channel: string; createdAt: string }
interface Customer {
  id: string;
  customerCode: string;
  full_name: string;
  email: string;
  mobile_number: string;
  age: number;
  gender: string;
  created_at: string;
  bookings: CustomerBooking[];
  bookingCount: number;
  returning: boolean;
}

const STATUS_LABEL: Record<string, string> = { pending_payment: "Awaiting token", confirmed: "Confirmed", seated: "Completed", cancelled: "Cancelled", no_show: "No-show" };
const GENDER: Record<string, string> = { male: "Male", female: "Female", other: "Other", prefer_not_to_say: "Prefer not to say" };

/** Registered customers (Supabase), with search, profile, history and status updates. */
export default function CustomersPanel({ headers }: { headers: () => HeadersInit }) {
  const [q, setQ] = useState("");
  const [data, setData] = useState<{ enabled: boolean; customers: Customer[]; total: number; returning: number } | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(
    async (query: string) => {
      const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(query)}`, { headers: headers(), cache: "no-store" });
      if (res.ok) setData(await res.json());
    },
    [headers],
  );

  useEffect(() => {
    const t = setTimeout(() => void load(q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [q, load]);

  async function setStatus(id: string, status: string) {
    await fetch(`/api/admin/reservations/${id}`, { method: "PATCH", headers: headers(), body: JSON.stringify({ status }) });
    void load(q);
  }

  if (data && !data.enabled) return null;

  return (
    <section className="rounded-2xl bg-white ring-1 ring-stone-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-5 py-4">
        <div>
          <h2 className="font-semibold">Customers</h2>
          {data && <p className="text-xs text-stone-500">{data.total} shown · {data.returning} returning</p>}
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, mobile, email or CUS-ID"
          aria-label="Search customers"
          className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm sm:w-80"
        />
      </div>
      {!data ? (
        <p className="px-5 py-6 text-sm text-stone-500">Loading customers…</p>
      ) : data.customers.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-stone-500">{q ? "No customers match that search." : "No registered customers yet."}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="px-5 py-2 font-medium">Customer</th>
                <th className="px-2 py-2 font-medium">Contact</th>
                <th className="px-2 py-2 text-right font-medium">Bookings</th>
                <th className="px-2 py-2 font-medium">Joined</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.customers.map((c) => (
                <CustomerRow key={c.id} c={c} open={open === c.id} toggle={() => setOpen(open === c.id ? null : c.id)} setStatus={setStatus} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function CustomerRow({ c, open, toggle, setStatus }: { c: Customer; open: boolean; toggle: () => void; setStatus: (id: string, s: string) => void }) {
  return (
    <>
      <tr className="align-top">
        <td className="px-5 py-3">
          <p className="font-medium">
            {c.full_name}
            {c.returning && <span className="ml-2 rounded bg-olive-600/10 px-1.5 py-0.5 text-[10px] font-bold text-olive-800">RETURNING</span>}
          </p>
          <p className="font-mono text-xs text-stone-500">{c.customerCode}</p>
        </td>
        <td className="px-2 py-3">
          <p>{c.mobile_number}</p>
          <p className="text-xs text-stone-500">{c.email}</p>
        </td>
        <td className="px-2 py-3 text-right tabular-nums">{c.bookingCount}</td>
        <td className="px-2 py-3 whitespace-nowrap text-stone-500">{new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
        <td className="px-5 py-3 text-right">
          <button onClick={toggle} aria-expanded={open} className="text-xs font-semibold text-olive-800 underline underline-offset-2">{open ? "Hide" : "View"}</button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={5} className="bg-stone-50 px-5 py-4">
            <dl className="grid gap-3 text-xs sm:grid-cols-4">
              <div><dt className="text-stone-500">Account ID</dt><dd className="font-mono break-all">{c.id}</dd></div>
              <div><dt className="text-stone-500">Age</dt><dd>{c.age}</dd></div>
              <div><dt className="text-stone-500">Gender</dt><dd>{GENDER[c.gender] ?? c.gender}</dd></div>
              <div><dt className="text-stone-500">Member since</dt><dd>{new Date(c.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</dd></div>
            </dl>
            {c.bookings.length === 0 ? (
              <p className="mt-4 text-sm text-stone-500">No bookings yet.</p>
            ) : (
              <table className="mt-4 w-full text-xs">
                <thead className="text-left text-stone-500">
                  <tr><th className="py-1 font-medium">Ref</th><th className="py-1 font-medium">When</th><th className="py-1 font-medium">Guests</th><th className="py-1 font-medium">Table</th><th className="py-1 font-medium">Via</th><th className="py-1 font-medium">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {c.bookings.map((b) => (
                    <tr key={b.id}>
                      <td className="py-1.5 font-mono">{b.code}</td>
                      <td className="py-1.5">{b.dateLabel}, {b.timeLabel}</td>
                      <td className="py-1.5">{b.partySize}</td>
                      <td className="py-1.5">{b.table ?? "–"}</td>
                      <td className="py-1.5 capitalize">{b.channel}</td>
                      <td className="py-1.5">
                        <select
                          value={b.status}
                          onChange={(e) => setStatus(b.id, e.target.value)}
                          aria-label={`Status of ${b.code}`}
                          className="rounded-lg border border-stone-300 bg-white px-1.5 py-1"
                        >
                          {b.status === "pending_payment" && <option value="pending_payment" disabled>Awaiting token</option>}
                          {["confirmed", "seated", "cancelled", "no_show"].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </td>
        </tr>
      )}
    </>
  );
}
