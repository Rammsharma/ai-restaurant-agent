"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import CustomersPanel from "./CustomersPanel";
import SalesPanel from "./admin/SalesPanel";
import TablesPanel from "./TablesPanel";
import FloorView from "./admin/FloorView";
import OffersPanel from "./admin/OffersPanel";

type Overview = {
  rangeDays: number;
  storage: string;
  aiEnabled: boolean;
  totals: {
    visits: number; aiVisits: number; chats: number; reservations: number; chatBookings: number; formBookings: number;
    aiBookings: number; cancellations: number; handoffs: number; errors: number;
    conversionRate: number; chatToBookingRate: number; automationRate: number; avgLatencyMs: number;
  };
  bySource: { source: string; ai: boolean; visits: number; chats: number; reservations: number }[];
  series: { date: string; visits: number; chats: number; reservations: number }[];
  tools: { name: string; count: number }[];
  recentQuestions: { q: string; source: string; at: string }[];
  upcoming: { id: string; code: string; name: string; phone: string; email?: string; date: string; time: string; partySize: number; table?: string; paidUsd: number; refundDueUsd: number; preorder: string[]; occasion?: string; notes?: string; status: string; channel: string; source: string; coupon?: { code: string; off: string } }[];
  handoffs: { id: string; reason: string; summary: string; name?: string; contact?: string; status: string; createdAt: string }[];
};

const pct = (n: number) => `${Math.round(n * 100)}%`;
const time12 = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
};
const shortDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
const TOOL_LABEL: Record<string, string> = {
  search_menu: "Menu search", get_restaurant_info: "Restaurant info", check_availability: "Availability check",
  create_reservation: "Booking", find_reservation: "Booking lookup", cancel_reservation: "Cancellation",
  reschedule_reservation: "Reschedule", escalate_to_human: "Handoff to staff",
};

function Tile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

/** One measure per chart (no shared or dual axis). Bars: thin, 4px rounded top, 2px gaps, hover value. */
function DailyBars({ title, data, field }: { title: string; data: Overview["series"]; field: "visits" | "chats" | "reservations" }) {
  const max = Math.max(1, ...data.map((d) => d[field]));
  const total = data.reduce((s, d) => s + d[field], 0);
  return (
    <figure className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
      <figcaption className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-stone-700">{title}</span>
        <span className="text-sm tabular-nums text-stone-500">{total} in 14 days</span>
      </figcaption>
      <div className="relative mt-4 flex h-28 items-end gap-[2px] border-b border-stone-200">
        {data.map((d) => (
          <div key={d.date} className="group relative flex h-full flex-1 items-end justify-center" tabIndex={0} aria-label={`${shortDate(d.date)}: ${d[field]}`}>
            <div className="w-full max-w-[18px] rounded-t-[4px] bg-olive-600 group-hover:bg-olive-800" style={{ height: `${(d[field] / max) * 100}%`, minHeight: d[field] ? 4 : 0 }} />
            <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-lg bg-ink px-2 py-1 text-xs text-white group-hover:block group-focus:block">
              {shortDate(d.date)}: <b>{d[field]}</b>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-stone-500">
        <span>{shortDate(data[0]?.date ?? "")}</span>
        <span>Today</span>
      </div>
    </figure>
  );
}

const TABS = [
  { id: "sales", label: "Sales", icon: "M3 3v18h18M7 15l4-4 3 3 5-6" },
  { id: "bookings", label: "Bookings", icon: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" },
  { id: "customers", label: "Customers", icon: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" },
  { id: "tables", label: "Tables", icon: "M3 7h18M5 7v13M19 7v13M8 11h8M12 3v4" },
  { id: "offers", label: "Offers", icon: "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01" },
  { id: "web", label: "Website & AI", icon: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const sessionStorageHas = () => typeof window !== "undefined" && !!sessionStorage.getItem("oe_admin");

const TabIcon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);

export default function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("sales");
  // Keep the open section in the URL (#bookings), so a refresh stays on it.
  useEffect(() => {
    const t = setTimeout(() => {
      const h = window.location.hash.slice(1);
      if (TABS.some((x) => x.id === h)) setTab(h as Tab);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const pick = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
    window.scrollTo({ top: 0 });
  };
  const [data, setData] = useState<Overview | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const headers = useCallback((): HeadersInit => {
    const pw = typeof window !== "undefined" ? sessionStorage.getItem("oe_admin") : null;
    return pw ? { "x-admin-password": pw, "Content-Type": "application/json" } : { "Content-Type": "application/json" };
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { headers: headers(), cache: "no-store" });
    if (res.status === 401) {
      setNeedsPassword(true);
      return;
    }
    setNeedsPassword(false);
    setData((await res.json()) as Overview);
  }, [headers]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [load]);

  async function setStatus(id: string, status: string) {
    await fetch(`/api/admin/reservations/${id}`, { method: "PATCH", headers: headers(), body: JSON.stringify({ status }) });
    void load();
  }
  async function resolve(id: string) {
    await fetch(`/api/admin/handoffs/${id}`, { method: "PATCH", headers: headers() });
    void load();
  }

  if (needsPassword) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            sessionStorage.setItem("oe_admin", password);
            await load();
            setError("Wrong password");
          }}
          className="w-full max-w-sm rounded-3xl bg-white p-8 ring-1 ring-stone-200"
        >
          <h1 className="font-display text-2xl font-semibold">Owner dashboard</h1>
          <label className="mt-4 block text-sm font-medium">
            Password
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2.5" />
          </label>
          {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
          <button className="mt-4 w-full rounded-xl bg-olive-800 py-2.5 font-semibold text-white">Sign in</button>
        </form>
      </div>
    );
  }

  if (!data) return <p className="p-10 text-stone-500">Loading dashboard…</p>;
  const t = data.totals;
  const openHandoffs = data.handoffs.filter((h) => h.status === "open").length;
  const today = data.upcoming.filter((r) => r.date === data.upcoming[0]?.date);
  // Guests with more than one upcoming booking, so staff can spot table hoarding.
  const bookingsPerPhone = new Map<string, number>();
  for (const r of data.upcoming) {
    if (r.status !== "confirmed") continue;
    const key = r.phone.replace(/\D/g, "").slice(-10);
    bookingsPerPhone.set(key, (bookingsPerPhone.get(key) ?? 0) + 1);
  }
  const repeatCount = (phone: string) => (bookingsPerPhone.get(phone.replace(/\D/g, "").slice(-10)) ?? 0);

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-olive-800 font-display text-lg font-semibold text-white">O</span>
            <div className="leading-tight">
              <Link href="/" className="font-display text-xl font-semibold text-olive-900">Olive &amp; Ember</Link>
              <p className="text-xs text-stone-500">Owner dashboard</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-3 py-1 font-medium ${data.aiEnabled ? "bg-olive-100 text-olive-800" : "bg-amber-100 text-amber-800"}`}>
              AI host: {data.aiEnabled ? "on" : "off (add GEMINI_API_KEY)"}
            </span>
            <span className="rounded-full bg-stone-100 px-3 py-1 font-medium text-stone-700">Storage: {data.storage}</span>
            <Link href="/" className="rounded-full px-3 py-1 font-medium text-stone-600 ring-1 ring-stone-200 hover:text-ink">View site ↗</Link>
            {sessionStorageHas() && (
              <button onClick={() => { sessionStorage.removeItem("oe_admin"); location.reload(); }} className="rounded-full px-3 py-1 font-medium text-stone-600 ring-1 ring-stone-200 hover:text-ink">Sign out</button>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-8 px-5 py-6 lg:py-8">
        {/* Sections: sidebar on desktop, scrolling tabs on mobile */}
        <nav aria-label="Dashboard sections" className="hidden w-52 shrink-0 lg:block">
          <ul className="sticky top-24 space-y-1">
            {TABS.map((x) => (
              <li key={x.id}>
                <button
                  onClick={() => pick(x.id)}
                  aria-current={tab === x.id ? "page" : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition ${tab === x.id ? "bg-olive-800 text-white shadow-sm" : "text-stone-600 hover:bg-white hover:text-ink"}`}
                >
                  <TabIcon d={x.icon} />
                  <span className="flex-1">{x.label}</span>
                  {x.id === "bookings" && openHandoffs > 0 && <span className={`rounded-full px-1.5 text-[11px] font-semibold ${tab === x.id ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{openHandoffs}</span>}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1 space-y-8">
          <nav aria-label="Dashboard sections" className="-mx-5 flex gap-2 overflow-x-auto px-5 lg:hidden">
            {TABS.map((x) => (
              <button
                key={x.id}
                onClick={() => pick(x.id)}
                aria-current={tab === x.id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ring-1 transition ${tab === x.id ? "bg-olive-800 text-white ring-olive-800" : "bg-white text-stone-600 ring-stone-200"}`}
              >
                <TabIcon d={x.icon} />
                {x.label}
              </button>
            ))}
          </nav>

          {tab === "sales" && <SalesPanel headers={headers} />}

          {tab === "bookings" && (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Bookings</h2>
        <section className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
                {/* Upcoming reservations */}
                <div className="rounded-2xl bg-white ring-1 ring-stone-200">
                  <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
                    <h2 className="font-semibold">Upcoming reservations</h2>
                    <span className="text-sm text-stone-500">{data.upcoming.filter((r) => r.status === "confirmed").length} confirmed · next 14 days</span>
                  </div>
                  {data.upcoming.length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-stone-500">No reservations yet. Book one through the chat or the Reserve page.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                          <tr>
                            <th className="px-5 py-2 font-medium">When</th>
                            <th className="px-3 py-2 font-medium">Guest</th>
                            <th className="px-3 py-2 font-medium">Size</th>
                            <th className="px-3 py-2 font-medium">Table</th>
                            <th className="px-3 py-2 font-medium">Booked via</th>
                            <th className="px-3 py-2 font-medium">Status</th>
                            <th className="px-3 py-2" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {data.upcoming.map((r) => (
                            <tr key={r.id} className={r.status === "cancelled" ? "text-stone-400" : ""}>
                              <td className="whitespace-nowrap px-5 py-3">
                                <p className="font-medium">{shortDate(r.date)}</p>
                                <p className="text-stone-500">{time12(r.time)}</p>
                              </td>
                              <td className="px-3 py-3">
                                <p className="font-medium">{r.name}</p>
                                <p className="text-xs text-stone-500">{r.phone} · <span className="font-mono">{r.code}</span></p>
                                {r.status === "confirmed" && repeatCount(r.phone) > 1 && (
                                  <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800" title="This phone number has other upcoming bookings">
                                    Same guest · {repeatCount(r.phone)} bookings
                                  </span>
                                )}
                                {(r.occasion || r.notes) && <p className="mt-0.5 text-xs text-amber-800">{[r.occasion, r.notes].filter(Boolean).join(" · ")}</p>}
                                {r.preorder.length > 0 && <p className="mt-0.5 text-xs text-stone-600">Pre-order: {r.preorder.join(", ")}</p>}
                                <div className="mt-1 flex flex-wrap gap-1">
                                  {r.paidUsd > 0 && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">Token paid ${r.paidUsd}</span>}
                                  {r.coupon && <span className="rounded border border-dashed border-olive-600 bg-olive-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-olive-800">{r.coupon.code} −{r.coupon.off}</span>}
                                  {r.refundDueUsd > 0 && <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-800">Refund due ${r.refundDueUsd}</span>}
                                </div>
                              </td>
                              <td className="px-3 py-3 tabular-nums">{r.partySize}</td>
                              <td className="whitespace-nowrap px-3 py-3 font-mono text-xs">{r.table ?? "—"}</td>
                              <td className="px-3 py-3">
                                <p className="capitalize">{r.channel}</p>
                                <p className="text-xs text-stone-500">{r.source}</p>
                              </td>
                              <td className="px-3 py-3">
                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${r.status === "pending_payment" ? "bg-amber-100 text-amber-800" : "bg-stone-100"}`}>{r.status === "pending_payment" ? "Awaiting token" : r.status.replace("_", " ")}</span>
                              </td>
                              <td className="whitespace-nowrap px-3 py-3 text-right">
                                {r.status === "confirmed" && (
                                  <>
                                    <button onClick={() => setStatus(r.id, "seated")} className="rounded-lg px-2 py-1 text-xs font-medium text-olive-700 hover:bg-olive-50">Seated</button>
                                    <button onClick={() => setStatus(r.id, "cancelled")} className="rounded-lg px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50">Cancel</button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {today.length > 0 && <p className="border-t border-stone-100 px-5 py-3 text-xs text-stone-500">Next service: {shortDate(today[0].date)}, {today.reduce((s, r) => s + (r.status !== "cancelled" ? r.partySize : 0), 0)} covers booked.</p>}
                </div>

                {/* Handoffs */}
                <div className="rounded-2xl bg-white ring-1 ring-stone-200">
                  <div className="border-b border-stone-200 px-5 py-4">
                    <h2 className="font-semibold">Needs a person</h2>
                    <p className="text-sm text-stone-500">Conversations Olive passed to staff</p>
                  </div>
                  {data.handoffs.length === 0 ? (
                    <p className="px-5 py-10 text-center text-sm text-stone-500">Nothing waiting.</p>
                  ) : (
                    <ul className="divide-y divide-stone-100">
                      {data.handoffs.map((h) => (
                        <li key={h.id} className={`px-5 py-4 text-sm ${h.status === "resolved" ? "opacity-50" : ""}`}>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{h.reason.replace(/_/g, " ")}</span>
                            {h.status === "open" ? (
                              <button onClick={() => resolve(h.id)} className="text-xs font-medium text-olive-700 hover:underline">Mark resolved</button>
                            ) : (
                              <span className="text-xs text-stone-500">Resolved</span>
                            )}
                          </div>
                          <p className="mt-2">{h.summary}</p>
                          <p className="mt-1 text-xs text-stone-500">{[h.name, h.contact].filter(Boolean).join(" · ") || "No contact left"} · {new Date(h.createdAt).toLocaleString()}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </>
          )}

          {tab === "customers" && (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Customers</h2>
              <CustomersPanel headers={headers} />
            </>
          )}

          {tab === "tables" && (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Tables &amp; floor plan</h2>
              <FloorView headers={headers} />
        <TablesPanel headers={headers} upcoming={data.upcoming} today={today[0]?.date} />
            </>
          )}

          {tab === "offers" && <OffersPanel headers={headers} />}

          {tab === "web" && (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Website &amp; AI host</h2>
        {/* Funnel */}
        <section>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Funnel</h2>
          <div className="mt-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile label="Website visits" value={t.visits} hint={`${t.aiVisits} from AI assistants`} />
            <Tile label="Chats with Olive" value={t.chats} hint={`${pct(t.automationRate)} handled without staff`} />
            <Tile label="Reservations" value={t.reservations} hint={`${t.chatBookings} via chat · ${t.formBookings} via form`} />
            <Tile label="Visit to booking" value={pct(t.conversionRate)} hint={`${pct(t.chatToBookingRate)} of chats end in a booking`} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Tile label="Bookings from AI search" value={t.aiBookings} hint="ChatGPT, Perplexity, Gemini, Copilot…" />
            <Tile label="Handoffs to staff" value={t.handoffs} />
            <Tile label="Cancellations" value={t.cancellations} />
            <Tile label="Avg. reply time" value={t.avgLatencyMs ? `${(t.avgLatencyMs / 1000).toFixed(1)}s` : "—"} hint={t.errors ? `${t.errors} errors` : "No errors"} />
          </div>
        </section>

        {/* Daily charts */}
        <section className="grid gap-4 lg:grid-cols-3">
          <DailyBars title="Visits per day" data={data.series} field="visits" />
          <DailyBars title="Chats per day" data={data.series} field="chats" />
          <DailyBars title="Reservations per day" data={data.series} field="reservations" />
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          {/* Sources */}
          <div className="rounded-2xl bg-white ring-1 ring-stone-200 lg:col-span-1">
            <h2 className="border-b border-stone-200 px-5 py-4 font-semibold">Where guests come from</h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-stone-500">
                <tr><th className="px-5 py-2 font-medium">Source</th><th className="px-2 py-2 text-right font-medium">Visits</th><th className="px-2 py-2 text-right font-medium">Chats</th><th className="px-5 py-2 text-right font-medium">Bookings</th></tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.bySource.length === 0 && <tr><td colSpan={4} className="px-5 py-6 text-center text-stone-500">No visits yet</td></tr>}
                {data.bySource.map((s) => (
                  <tr key={s.source}>
                    <td className="px-5 py-2.5">
                      {s.source}
                      {s.ai && <span className="ml-2 rounded bg-ember-500/10 px-1.5 py-0.5 text-[10px] font-bold text-ember-600">AI</span>}
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{s.visits}</td>
                    <td className="px-2 py-2.5 text-right tabular-nums">{s.chats}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{s.reservations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-stone-100 px-5 py-3 text-xs text-stone-500">Test it: open the site with <span className="font-mono">?utm_source=chatgpt.com</span> in a private window.</p>
          </div>

          {/* Questions */}
          <div className="rounded-2xl bg-white ring-1 ring-stone-200">
            <h2 className="border-b border-stone-200 px-5 py-4 font-semibold">What guests ask first</h2>
            {data.recentQuestions.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-stone-500">No chats yet</p>
            ) : (
              <ul className="divide-y divide-stone-100 text-sm">
                {data.recentQuestions.map((q, i) => (
                  <li key={i} className="px-5 py-2.5">&ldquo;{q.q}&rdquo; <span className="text-xs text-stone-500">· {q.source}</span></li>
                ))}
              </ul>
            )}
          </div>

          {/* Tools */}
          <div className="rounded-2xl bg-white ring-1 ring-stone-200">
            <h2 className="border-b border-stone-200 px-5 py-4 font-semibold">What Olive did</h2>
            {data.tools.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-stone-500">No actions yet</p>
            ) : (
              <ul className="space-y-3 px-5 py-4 text-sm">
                {data.tools.map((tool) => (
                  <li key={tool.name}>
                    <div className="flex justify-between"><span>{TOOL_LABEL[tool.name] ?? tool.name}</span><span className="tabular-nums text-stone-500">{tool.count}</span></div>
                    <div className="mt-1 h-1.5 rounded-full bg-stone-100">
                      <div className="h-1.5 rounded-full bg-olive-600" style={{ width: `${(tool.count / data.tools[0].count) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
