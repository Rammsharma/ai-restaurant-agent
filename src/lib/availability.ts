import "server-only";
import { CLOSED_DATES, DAY_NAMES, RESERVATION_RULES, RESTAURANT, WEEKLY_HOURS, formatTime12, tableFits, type DiningTable } from "./restaurant";
import { listTables, reservationsOn, type Reservation } from "./store";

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

const overlaps = (a: string, b: string) => Math.abs(toMin(a) - toMin(b)) < RESERVATION_RULES.seatingMinutes;
/** Holds a table: confirmed or seated, or waiting for its token and still inside the hold time. */
export const isActive = (r: Reservation) =>
  r.status === "confirmed" || r.status === "seated" || (r.status === "pending_payment" && !!r.holdUntil && r.holdUntil > new Date().toISOString());

/** Everything needed to work out tables for one date: the floor plan and that day's bookings. */
export interface Floor {
  tables: DiningTable[];
  bookings: Reservation[];
}

export async function floorOn(date: string, excludeReservationId?: string): Promise<Floor> {
  const [tables, bookings] = await Promise.all([listTables(), reservationsOn(date)]);
  return { tables: tables.filter((t) => t.active), bookings: bookings.filter((r) => isActive(r) && r.id !== excludeReservationId) };
}

/**
 * Which table each booking holds. Bookings saved with a table keep it; older ones
 * without a table get the best free fit, in time order, so counts stay honest.
 */
function tablePlan({ tables, bookings }: Floor): Map<string, string> {
  const plan = new Map<string, string>();
  for (const r of bookings) if (r.table && tables.some((t) => t.id === r.table)) plan.set(r.id, r.table);
  for (const r of [...bookings].filter((x) => !plan.has(x.id)).sort((a, b) => a.time.localeCompare(b.time))) {
    const t = free({ tables, bookings }, plan, r.time, (x) => x.seats >= r.partySize)[0];
    if (t) plan.set(r.id, t.id);
  }
  return plan;
}

/** Tables free for the whole seating at this time that pass the test, smallest first. */
function free(floor: Floor, plan: Map<string, string>, time: string, test: (t: DiningTable) => boolean): DiningTable[] {
  const busy = new Set(floor.bookings.filter((r) => plan.has(r.id) && overlaps(r.time, time)).map((r) => plan.get(r.id)!));
  return floor.tables
    .filter((t) => !busy.has(t.id) && test(t))
    .sort((a, b) => a.seats - b.seats || a.id.localeCompare(b.id, "en", { numeric: true }));
}

/** Free tables that suit the party at this time, best fit first. */
export function suitableTables(floor: Floor, time: string, party: number): DiningTable[] {
  return free(floor, tablePlan(floor), time, (t) => tableFits(t, party));
}

/** The table for a booking: the preferred one (e.g. its current table) if it still suits, else the best fit. */
export function pickTable(floor: Floor, time: string, party: number, preferred?: string): DiningTable | null {
  const options = suitableTables(floor, time, party);
  return options.find((t) => t.id === preferred) ?? options[0] ?? null;
}

/** What the guest sees on a time button. Worded here so every screen and Olive say the same thing. */
function slotNote(tablesLeft: number): { status: Slot["status"]; note: string } {
  if (tablesLeft === 0) return { status: "full", note: "Full" };
  if (tablesLeft <= RESERVATION_RULES.fewTablesLeft) return { status: "few", note: `Only ${tablesLeft} left` };
  return { status: "available", note: "Available" };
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
  /** Times that can take the party; tablesLeft is how many suitable tables are free. */
  slots: Slot[];
  /** Every time that day, including full ones (tablesLeft 0), for showing a complete grid. */
  allSlots: Slot[];
}

export interface Slot {
  time: string;
  label: string;
  service: string;
  tablesLeft: number;
  status: "available" | "few" | "full";
  /** Ready-to-show text: "Available", "Only 2 left" or "Full". */
  note: string;
}

/** Times that can take a party of this size, accounting for existing bookings and lead time. */
export async function availability(date: string, partySize: number, excludeReservationId?: string): Promise<AvailabilityResult> {
  const base = { date, dateLabel: isValidDate(date) ? formatDateLong(date) : date, partySize };
  const check = checkDate(date);
  if (!check.ok) return { ...base, open: false, reason: check.reason, slots: [], allSlots: [] };

  const floor = await floorOn(date, excludeReservationId);
  const plan = tablePlan(floor);
  const now = restaurantNow();
  const allSlots: Slot[] = slotsFor(date)
    .filter((s) => date !== now.date || toMin(s.time) >= now.minutes + RESERVATION_RULES.minLeadMinutes)
    .map((s) => {
      const tablesLeft = free(floor, plan, s.time, (t) => tableFits(t, partySize)).length;
      return { time: s.time, label: formatTime12(s.time), service: s.service, tablesLeft, ...slotNote(tablesLeft) };
    });
  const slots = allSlots.filter((s) => s.tablesLeft > 0);

  return {
    ...base,
    open: true,
    reason: slots.length ? undefined : "We're fully booked for that party size on this date. Walk-ins are welcome at the bar and patio.",
    slots,
    allSlots,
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
