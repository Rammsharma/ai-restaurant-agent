import "server-only";
import { addDays, restaurantNow } from "./availability";
import { RESERVATION_RULES } from "./restaurant";
import { listTables, paymentsSince, reservationsBetween, type Reservation } from "./store";

// Sales report for the owner dashboard. Everything is in USD (bills are charged in USD).
// "Sales" here is money the site itself handled: booking tokens collected and food
// pre-ordered. Spend at the table isn't recorded by the site, so it isn't guessed.

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const food = (r: Reservation) => (r.preorder ?? []).reduce((s, l) => s + l.qty * l.priceUsd, 0);
const kept = (r: Reservation) => r.status !== "cancelled";
const round = (n: number) => Math.round(n * 100) / 100;

export async function salesReport(days: number) {
  const today = restaurantNow().date;
  const start = addDays(today, -(days - 1)); // first day of this period
  const prevStart = addDays(start, -days); // the same length before it
  const startIso = new Date(`${prevStart}T00:00:00Z`).toISOString();

  // Bookings made in either period can be for any date up to the booking window ahead.
  const [all, payments, tables] = await Promise.all([
    reservationsBetween(prevStart, addDays(today, RESERVATION_RULES.maxDaysAhead + 1)),
    paymentsSince(new Date(Date.parse(startIso) - 86_400_000).toISOString()),
    listTables(),
  ]);
  const madeOn = (r: Reservation) => r.createdAt.slice(0, 10);
  const inRange = (d: string, from: string, to: string) => d >= from && d <= to;
  const cur = all.filter((r) => inRange(madeOn(r), start, today));
  const prev = all.filter((r) => inRange(madeOn(r), prevStart, addDays(start, -1)));
  const paid = payments.filter((p) => p.status === "paid" && p.paidAt);
  const paidIn = (from: string, to: string) => paid.filter((p) => inRange(p.paidAt!.slice(0, 10), from, to));

  const totals = (rs: Reservation[], ps: typeof paid) => {
    const k = rs.filter(kept);
    const tokens = ps.reduce((s, p) => s + p.amountUsd, 0);
    const preorder = k.reduce((s, r) => s + food(r), 0);
    return {
      salesUsd: round(tokens + preorder),
      tokensUsd: round(tokens),
      preorderUsd: round(preorder),
      bookings: rs.length,
      keptBookings: k.length,
      cancelled: rs.length - k.length,
      covers: k.reduce((s, r) => s + r.partySize, 0),
      avgParty: k.length ? round(k.reduce((s, r) => s + r.partySize, 0) / k.length) : 0,
    };
  };

  const daily = Array.from({ length: days }, (_, i) => {
    const d = addDays(start, i);
    const rs = cur.filter((r) => madeOn(r) === d);
    const k = rs.filter(kept);
    const tokens = paidIn(d, d).reduce((s, p) => s + p.amountUsd, 0);
    const preorder = k.reduce((s, r) => s + food(r), 0);
    return { date: d, salesUsd: round(tokens + preorder), bookings: rs.length, covers: k.reduce((s, r) => s + r.partySize, 0) };
  });

  // When guests come: by booking time and weekday (bookings made in this period).
  const keptCur = cur.filter(kept);
  const hours = new Map<number, number>();
  for (const r of keptCur) hours.set(Number(r.time.slice(0, 2)), (hours.get(Number(r.time.slice(0, 2))) ?? 0) + 1);
  const byHour = Array.from({ length: 13 }, (_, i) => i + 10).map((h) => ({ label: `${h % 12 || 12}${h < 12 ? "am" : "pm"}`, value: hours.get(h) ?? 0 }));
  const byWeekday = WEEKDAYS.map((label, i) => ({
    label,
    value: keptCur.filter((r) => (new Date(`${r.date}T12:00:00Z`).getUTCDay() + 6) % 7 === i).length,
  }));

  const dishes = new Map<string, { name: string; qty: number; usd: number }>();
  for (const r of keptCur) for (const l of r.preorder ?? []) {
    const d = dishes.get(l.id) ?? { name: l.name, qty: 0, usd: 0 };
    d.qty += l.qty;
    d.usd += l.qty * l.priceUsd;
    dishes.set(l.id, d);
  }

  const status = { confirmed: 0, pending_payment: 0, seated: 0, cancelled: 0, no_show: 0 } as Record<Reservation["status"], number>;
  for (const r of cur) status[r.status]++;

  // Customers: returning = more than one kept booking in the period.
  const perCustomer = new Map<string, number>();
  for (const r of keptCur) {
    const key = r.customerId ?? `phone:${r.phone.replace(/\D/g, "").slice(-10)}`;
    perCustomer.set(key, (perCustomer.get(key) ?? 0) + 1);
  }

  // The week ahead: guests booked per day against the seats on the floor.
  const seats = tables.filter((t) => t.active).reduce((s, t) => s + t.seats, 0);
  const next7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i);
    const rs = all.filter((r) => r.date === d && (r.status === "confirmed" || r.status === "pending_payment" || r.status === "seated"));
    return { date: d, covers: rs.reduce((s, r) => s + r.partySize, 0), bookings: rs.length };
  });

  const refundsDueUsd = round(all.filter((r) => r.status === "cancelled").reduce((s, r) => s + (r.refundDueUsd ?? 0), 0));

  return {
    days,
    from: start,
    to: today,
    current: totals(cur, paidIn(start, today)),
    previous: totals(prev, paidIn(prevStart, addDays(start, -1))),
    daily,
    byHour,
    byWeekday,
    topDishes: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 6).map((d) => ({ ...d, usd: round(d.usd) })),
    channels: [
      { label: "Website form", value: cur.filter((r) => r.channel === "form").length },
      { label: "Olive (AI chat)", value: cur.filter((r) => r.channel === "chat").length },
    ],
    status,
    customers: { total: perCustomer.size, returning: [...perCustomer.values()].filter((n) => n > 1).length },
    next7,
    seats,
    refundsDueUsd,
  };
}

export type SalesReport = Awaited<ReturnType<typeof salesReport>>;
