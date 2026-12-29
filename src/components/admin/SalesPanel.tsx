"use client";

import { useCallback, useEffect, useState } from "react";
import type { SalesReport } from "@/lib/sales";
import { BarChart, RankBars } from "./Charts";

const usd = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 2 : 0 })}`;
const usdAxis = (n: number) => (n >= 1000 ? `$${(n / 1000).toFixed(n % 1000 ? 1 : 0)}k` : `$${Math.round(n)}`);
const day = (d: string, opts: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

function Delta({ now, before, invert = false }: { now: number; before: number; invert?: boolean }) {
  if (before === 0 && now === 0) return <span className="text-xs text-stone-400">No change</span>;
  if (before === 0) return <span className={`text-xs font-medium ${invert ? "text-stone-500" : "text-emerald-700"}`}>▲ Up from zero</span>;
  const change = (now - before) / before;
  const up = change >= 0;
  const good = invert ? !up : up;
  return (
    <span className={`text-xs font-medium ${Math.abs(change) < 0.005 ? "text-stone-500" : good ? "text-emerald-700" : "text-red-700"}`}>
      {up ? "▲" : "▼"} {Math.abs(Math.round(change * 100))}% <span className="font-normal text-stone-500">vs previous</span>
    </span>
  );
}

function Kpi({ label, value, now, before, hint, invert }: { label: string; value: string; now: number; before: number; hint?: string; invert?: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
      <p className="text-sm text-stone-500">{label}</p>
      <p className="mt-1.5 text-3xl font-semibold tracking-tight text-ink">{value}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2">
        <Delta now={now} before={before} invert={invert} />
      </div>
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
    </div>
  );
}

function Card({ title, subtitle, children, className = "" }: { title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-5 ring-1 ring-stone-200 ${className}`}>
      <div className="mb-4">
        <h3 className="font-semibold text-ink">{title}</h3>
        {subtitle && <p className="text-sm text-stone-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

const RANGES = [7, 30, 90] as const;

export default function SalesPanel({ headers }: { headers: () => HeadersInit }) {
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const [data, setData] = useState<SalesReport | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/sales?days=${days}`, { headers: headers(), cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, [days, headers]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    const i = setInterval(load, 30_000);
    return () => {
      clearTimeout(t);
      clearInterval(i);
    };
  }, [load]);

  const c = data?.current;
  const p = data?.previous;
  const every = days === 7 ? 1 : days === 30 ? 5 : 15;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">Sales overview</h2>
          <p className="text-sm text-stone-500">
            {data ? `${day(data.from, { month: "short", day: "numeric" })} – ${day(data.to, { month: "short", day: "numeric", year: "numeric" })}` : "Loading…"} · compared with the {days} days before
          </p>
        </div>
        <div role="group" aria-label="Period" className="flex rounded-full bg-white p-1 ring-1 ring-stone-200">
          {RANGES.map((r) => (
            <button
              key={r}
              aria-pressed={days === r}
              onClick={() => setDays(r)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${days === r ? "bg-olive-800 text-white" : "text-stone-600 hover:text-ink"}`}
            >
              {r} days
            </button>
          ))}
        </div>
      </div>

      {!data || !c || !p ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-white ring-1 ring-stone-200" />)}</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Total sales" value={usd(c.salesUsd)} now={c.salesUsd} before={p.salesUsd} hint={`${usd(c.tokensUsd)} tokens · ${usd(c.preorderUsd)} pre-orders`} />
            <Kpi label="Bookings" value={String(c.bookings)} now={c.bookings} before={p.bookings} hint={`${c.cancelled} cancelled`} />
            <Kpi label="Guests booked" value={String(c.covers)} now={c.covers} before={p.covers} hint={`${c.avgParty || 0} per table on average`} />
            <Kpi
              label="Cancellation rate"
              value={c.bookings ? `${Math.round((c.cancelled / c.bookings) * 100)}%` : "0%"}
              now={c.bookings ? c.cancelled / c.bookings : 0}
              before={p.bookings ? p.cancelled / p.bookings : 0}
              invert
              hint={data.refundsDueUsd ? `${usd(data.refundsDueUsd)} refunds due` : "No refunds due"}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Sales per day" subtitle="Tokens collected plus food pre-ordered, by the day it came in" className="lg:col-span-2">
              <BarChart
                ariaLabel="Sales per day"
                format={usdAxis}
                labelEvery={every}
                bars={data.daily.map((d) => ({ key: d.date, label: day(d.date, days === 7 ? { weekday: "short" } : { month: "short", day: "numeric" }), title: day(d.date, { weekday: "long", month: "short", day: "numeric" }), value: d.salesUsd }))}
              />
            </Card>
            <Card title="Where the money came from">
              <RankBars
                format={usd}
                emptyText="No sales in this period yet."
                rows={[
                  { label: "Food pre-orders", value: c.preorderUsd },
                  { label: "Booking tokens", value: c.tokensUsd },
                ]}
              />
              <div className="mt-6 border-t border-stone-100 pt-4">
                <p className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Booking status</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  {[
                    ["Confirmed", data.status.confirmed, "bg-emerald-500"],
                    ["Awaiting token", data.status.pending_payment, "bg-amber-400"],
                    ["Completed", data.status.seated, "bg-olive-600"],
                    ["Cancelled", data.status.cancelled, "bg-red-500"],
                    ["No-show", data.status.no_show, "bg-stone-400"],
                  ].map(([label, n, dot]) => (
                    <div key={label as string} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2">
                      <dt className="flex items-center gap-2 text-stone-600"><span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />{label}</dt>
                      <dd className="font-semibold tabular-nums text-ink">{n}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Bookings per day" subtitle="New bookings received each day">
              <BarChart
                ariaLabel="Bookings per day"
                labelEvery={every}
                bars={data.daily.map((d) => ({ key: d.date, label: day(d.date, days === 7 ? { weekday: "short" } : { month: "short", day: "numeric" }), title: day(d.date, { weekday: "long", month: "short", day: "numeric" }), value: d.bookings }))}
              />
            </Card>
            <Card title="The week ahead" subtitle={`Guests booked per day · ${data.seats} seats on the floor`}>
              <BarChart
                ariaLabel="Guests booked for the next 7 days"
                emptyText="No guests booked for the next 7 days."
                bars={data.next7.map((d, i) => ({ key: d.date, label: i === 0 ? "Today" : day(d.date, { weekday: "short" }), title: `${day(d.date, { weekday: "long", month: "short", day: "numeric" })} · ${d.bookings} bookings`, value: d.covers }))}
              />
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card title="Peak hours" subtitle="Booked times">
              <BarChart ariaLabel="Bookings by time of day" height={140} labelEvery={3} bars={data.byHour.map((h) => ({ key: h.label, label: h.label, title: `${h.label} slot`, value: h.value }))} />
            </Card>
            <Card title="Busiest days" subtitle="Day of the visit">
              <BarChart ariaLabel="Bookings by weekday" height={140} bars={data.byWeekday.map((d) => ({ key: d.label, label: d.label.slice(0, 2), title: d.label, value: d.value }))} />
            </Card>
            <Card title="Top pre-ordered dishes">
              <RankBars emptyText="No pre-orders yet." rows={data.topDishes.map((d) => ({ label: d.name, value: d.qty, note: usd(d.usd) }))} />
            </Card>
            <Card title="How guests book" subtitle={`${data.customers.returning} of ${data.customers.total} guests booked more than once`}>
              <RankBars emptyText="No bookings yet." rows={data.channels} />
            </Card>
          </div>
          <p className="text-xs text-stone-500">Amounts in USD. Sales counts money taken through the website (booking tokens and food pre-orders); spend at the table isn&apos;t included.</p>
        </>
      )}
    </div>
  );
}
