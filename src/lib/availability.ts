import "server-only";
import { CLOSED_DATES, DAY_NAMES, RESERVATION_RULES, RESTAURANT, WEEKLY_HOURS, formatTime12 } from "./restaurant";
import { reservationsOn, type Reservation } from "./store";

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Current date/time in the restaurant's timezone. */
export function restaurantNow(): { date: string; minutes: number; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: RESTAURANT.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  return { date, minutes: Number(get("hour")) * 60 + Number(get("minute")), weekday: weekdayOf(date) };
}

export function weekdayOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function isValidDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function formatDateLong(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** All bookable start times for a date, ignoring existing reservations. */
export function slotsFor(date: string): { time: string; service: string }[] {
  if (CLOSED_DATES[date]) return [];
  const out: { time: string; service: string }[] = [];
  for (const s of WEEKLY_HOURS[weekdayOf(date)]) {
    const last = toMin(s.close) - RESERVATION_RULES.lastSeatingBeforeCloseMinutes;
    for (let t = toMin(s.open); t <= last; t += RESERVATION_RULES.slotMinutes) out.push({ time: toHHMM(t), service: s.name });
  }
  return out;
}

function coversOverlapping(reservations: Reservation[], startMin: number): number {
  const end = startMin + RESERVATION_RULES.seatingMinutes;
  return reservations
    .filter((r) => r.status === "confirmed" || r.status === "seated")
    .filter((r) => {
      const rs = toMin(r.time);
      return rs < end && startMin < rs + RESERVATION_RULES.seatingMinutes;
    })
    .reduce((sum, r) => sum + r.partySize, 0);
}

export type DateCheck = { ok: true } | { ok: false; reason: string };

export function checkDate(date: string): DateCheck {
  if (!isValidDate(date)) return { ok: false, reason: "That doesn't look like a valid date. Please use YYYY-MM-DD." };
  const now = restaurantNow();
  if (date < now.date) return { ok: false, reason: "That date is in the past." };
  if (date > addDays(now.date, RESERVATION_RULES.maxDaysAhead))
    return { ok: false, reason: `We take reservations up to ${RESERVATION_RULES.maxDaysAhead} days ahead.` };
  if (CLOSED_DATES[date]) return { ok: false, reason: `We're closed on ${formatDateLong(date)} (${CLOSED_DATES[date]}).` };
  if (WEEKLY_HOURS[weekdayOf(date)].length === 0) return { ok: false, reason: `We're closed on ${DAY_NAMES[weekdayOf(date)]}s.` };
  return { ok: true };
}

export interface AvailabilityResult {
  date: string;
  dateLabel: string;
  partySize: number;
  open: boolean;
  reason?: string;
  slots: { time: string; label: string; service: string }[];
}

/** Times that can take a party of this size, accounting for existing bookings and lead time. */
export async function availability(date: string, partySize: number, excludeReservationId?: string): Promise<AvailabilityResult> {
  const base = { date, dateLabel: isValidDate(date) ? formatDateLong(date) : date, partySize };
  const check = checkDate(date);
  if (!check.ok) return { ...base, open: false, reason: check.reason, slots: [] };

  const existing = (await reservationsOn(date)).filter((r) => r.id !== excludeReservationId);
  const now = restaurantNow();
  const slots = slotsFor(date)
    .filter((s) => date !== now.date || toMin(s.time) >= now.minutes + RESERVATION_RULES.minLeadMinutes)
    .filter((s) => coversOverlapping(existing, toMin(s.time)) + partySize <= RESERVATION_RULES.reservableCovers)
    .map((s) => ({ time: s.time, label: formatTime12(s.time), service: s.service }));

  return {
    ...base,
    open: true,
    reason: slots.length ? undefined : "We're fully booked for that party size on this date. Walk-ins are welcome at the bar and patio.",
    slots,
  };
}

/** The upcoming days with their weekday names, so the AI never guesses what "next Friday" is. */
export function upcomingCalendar(days = 14): string {
  const now = restaurantNow();
  return Array.from({ length: days }, (_, i) => {
    const d = addDays(now.date, i);
    const closed = checkDate(d).ok ? "" : " (closed)";
    return `${DAY_NAMES[weekdayOf(d)]} ${d}${i === 0 ? " (today)" : i === 1 ? " (tomorrow)" : ""}${closed}`;
  }).join("\n");
}
