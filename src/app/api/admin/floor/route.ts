import { isValidDate, restaurantNow, slotsFor } from "@/lib/availability";
import { adminAllowed, json } from "@/lib/http";
import { RESERVATION_RULES, formatTime12 } from "@/lib/restaurant";
import { listTables, reservationsOn } from "@/lib/store";

// The floor on one day: every table and the bookings holding it, for the dashboard's
// "who sits where" view. Cancelled bookings and expired token holds don't count.
export async function GET(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const q = new URL(req.url).searchParams.get("date") ?? "";
  const date = isValidDate(q) ? q : restaurantNow().date;
  const now = Date.now();
  const [tables, bookings] = await Promise.all([listTables(), reservationsOn(date)]);
  const holding = bookings.filter(
    (r) => r.status === "confirmed" || r.status === "seated" || (r.status === "pending_payment" && !!r.holdUntil && Date.parse(r.holdUntil) > now),
  );
  return json({
    date,
    seatingMinutes: RESERVATION_RULES.seatingMinutes,
    slots: slotsFor(date).map((s) => ({ time: s.time, label: formatTime12(s.time), service: s.service })),
    tables,
    bookings: holding
      .filter((r) => r.table)
      .map((r) => ({ id: r.id, code: r.code, name: r.name, time: r.time, partySize: r.partySize, table: r.table!, status: r.status, coupon: r.coupon?.code })),
  });
}
