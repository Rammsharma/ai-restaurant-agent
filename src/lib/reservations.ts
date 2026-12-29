import "server-only";
import { z } from "zod";
import { addDays, availability, floorOn, formatDateLong, pickTable, restaurantNow } from "./availability";
import { RESERVATION_RULES, RESTAURANT, formatTime12 } from "./restaurant";
import {
  findReservationByCode,
  insertReservation,
  reservationsBetween,
  logEvent,
  newId,
  updateReservation,
  type Channel,
  type Reservation,
} from "./store";
import { sendConfirmationEmail } from "./email";

export const phoneDigits = (p: string) => p.replace(/\D/g, "");

export const reservationInput = z.object({
  name: z.string().trim().min(2, "Please share a name for the reservation.").max(80),
  phone: z
    .string()
    .trim()
    .refine((p) => phoneDigits(p).length >= 10 && phoneDigits(p).length <= 15, "Please share a valid phone number, including area code."),
  email: z.union([z.literal(""), z.string().trim().email("That email address doesn't look right.")]).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the date format YYYY-MM-DD."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Use the time format HH:MM (24-hour)."),
  partySize: z.coerce.number().int().min(1, "Party size must be at least 1."),
  occasion: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(300).optional(),
});

export type ReservationInput = z.infer<typeof reservationInput>;

export interface Ctx {
  channel: Channel;
  source: string;
  sessionId?: string;
  /** Chat only: false when the host's previous message didn't ask the guest anything, so a "confirmed" flag can't be real. */
  confirmable?: boolean;
  /** Chat only: the currency the guest sees prices in on the website. */
  currency?: import("./currency").CurrencyCode;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; alternatives?: string[] };

// No 0/O/1/I so codes are easy to read out over the phone.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(5));
    const code = "OE-" + Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
    if (!(await findReservationByCode(code))) return code;
  }
  throw new Error("Could not generate a reservation code");
}

export function publicView(r: Reservation) {
  return {
    code: r.code,
    name: r.name,
    date: r.date,
    dateLabel: formatDateLong(r.date),
    time: r.time,
    timeLabel: formatTime12(r.time),
    partySize: r.partySize,
    table: r.table,
    tableRoom: r.tableRoom,
    occasion: r.occasion,
    notes: r.notes,
    status: r.status,
  };
}
export type PublicReservation = ReturnType<typeof publicView>;

async function slotProblem(date: string, time: string, partySize: number, excludeId?: string): Promise<Result<null> | null> {
  if (partySize > RESERVATION_RULES.maxPartyOnline) {
    return { ok: false, error: `Online bookings are for up to ${RESERVATION_RULES.maxPartyOnline} guests. For larger groups our events team will arrange it, so please pass this to a team member.` };
  }
  const avail = await availability(date, partySize, excludeId);
  if (!avail.open) return { ok: false, error: avail.reason ?? "We can't take bookings on that date." };
  if (!avail.slots.some((s) => s.time === time)) {
    const target = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const nearest = [...avail.slots]
      .sort((a, b) => Math.abs(Number(a.time.slice(0, 2)) * 60 + Number(a.time.slice(3)) - target) - Math.abs(Number(b.time.slice(0, 2)) * 60 + Number(b.time.slice(3)) - target))
      .slice(0, 4)
      .map((s) => s.label);
    return {
      ok: false,
      error: avail.slots.length
        ? `${formatTime12(time)} isn't available for ${partySize} on ${avail.dateLabel}.`
        : avail.reason ?? "No tables are available that day.",
      alternatives: nearest,
    };
  }
  return null;
}

// Compare phone numbers by their last 10 digits so "+1 512-555-0177" and "5125550177" match.
const samePhone = (a: string, b: string) => phoneDigits(a).slice(-10) === phoneDigits(b).slice(-10);
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * Stops one guest from holding several tables: no overlapping bookings on the same
 * phone number, and a cap on upcoming bookings. Messages never reveal the other
 * booking's code or time, since anyone can type any phone number.
 */
async function guestProblem(phone: string, date: string, time: string, excludeId?: string): Promise<Result<null> | null> {
  const today = restaurantNow().date;
  const mine = (await reservationsBetween(today, addDays(today, RESERVATION_RULES.maxDaysAhead + 1))).filter(
    (r) => r.status === "confirmed" && r.id !== excludeId && samePhone(r.phone, phone),
  );

  const overlaps = mine.some((r) => r.date === date && Math.abs(toMinutes(r.time) - toMinutes(time)) < RESERVATION_RULES.seatingMinutes);
  if (overlaps) {
    return {
      ok: false,
      error:
        "There's already a reservation under this phone number around that time. To add guests or change the time, update that booking with its reservation code instead of making a new one. For more than " +
        `${RESERVATION_RULES.maxPartyOnline} guests, our events team arranges the booking.`,
    };
  }
  if (mine.length >= RESERVATION_RULES.maxActivePerGuest) {
    return {
      ok: false,
      error: `This phone number already has ${RESERVATION_RULES.maxActivePerGuest} upcoming reservations, which is the most we hold per guest. Please change or cancel one of them, or call us at ${RESTAURANT.phone}.`,
    };
  }
  return null;
}

// Runs check-then-write steps one at a time (per server instance), so two quick
// requests can't both pass the duplicate check or both take the same table.
let bookingQueue: Promise<unknown> = Promise.resolve();
function withBookingLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = bookingQueue.then(fn, fn);
  bookingQueue = run.catch(() => undefined);
  return run;
}

export async function createReservation(raw: unknown, ctx: Ctx): Promise<Result<PublicReservation>> {
  const parsed = reservationInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Some details are missing." };
  return withBookingLock(() => createChecked(parsed.data, ctx));
}

async function createChecked(input: z.infer<typeof reservationInput>, ctx: Ctx): Promise<Result<PublicReservation>> {
  const problem = await slotProblem(input.date, input.time, input.partySize);
  if (problem && !problem.ok) return problem;

  const duplicate = await guestProblem(input.phone, input.date, input.time);
  if (duplicate && !duplicate.ok) {
    await logEvent({ type: "duplicate_blocked", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel });
    return duplicate;
  }

  const table = pickTable(await floorOn(input.date), input.time, input.partySize);
  if (!table) return { ok: false, error: `${formatTime12(input.time)} just filled up for ${input.partySize}. Please pick another time.` };

  const now = new Date().toISOString();
  const reservation: Reservation = {
    id: newId(),
    code: await uniqueCode(),
    name: input.name,
    phone: input.phone,
    email: input.email || undefined,
    date: input.date,
    time: input.time,
    partySize: input.partySize,
    table: table.id,
    tableRoom: table.room,
    occasion: input.occasion || undefined,
    notes: input.notes || undefined,
    status: "confirmed",
    channel: ctx.channel,
    source: ctx.source,
    sessionId: ctx.sessionId,
    createdAt: now,
    updatedAt: now,
  };
  await insertReservation(reservation);
  await logEvent({
    type: "reservation_created",
    sessionId: ctx.sessionId,
    source: ctx.source,
    channel: ctx.channel,
    meta: { partySize: reservation.partySize, date: reservation.date },
  });
  if (reservation.email) void sendConfirmationEmail(reservation).catch((e) => console.error("email failed", e));
  return { ok: true, data: publicView(reservation) };
}

/** Looks up a booking only if the caller knows the code AND the last 4 digits of the phone number. */
export async function findOwnReservation(code: string, phoneLast4: string): Promise<Result<Reservation>> {
  const r = await findReservationByCode(code);
  const last4 = phoneDigits(phoneLast4).slice(-4);
  if (!r || last4.length !== 4 || phoneDigits(r.phone).slice(-4) !== last4) {
    return { ok: false, error: "I couldn't find a reservation with that code and phone number. Please check both and try again." };
  }
  return { ok: true, data: r };
}

export async function cancelReservation(code: string, phoneLast4: string, ctx: Ctx): Promise<Result<PublicReservation>> {
  const found = await findOwnReservation(code, phoneLast4);
  if (!found.ok) return found;
  if (found.data.status === "cancelled") return { ok: false, error: "That reservation is already cancelled." };
  const updated = await updateReservation(found.data.id, { status: "cancelled" });
  await logEvent({ type: "reservation_cancelled", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel });
  return { ok: true, data: publicView(updated!) };
}

export async function rescheduleReservation(
  code: string,
  phoneLast4: string,
  change: { date?: string; time?: string; partySize?: number },
  ctx: Ctx,
): Promise<Result<PublicReservation>> {
  const found = await findOwnReservation(code, phoneLast4);
  if (!found.ok) return found;
  const r = found.data;
  if (r.status !== "confirmed") return { ok: false, error: `That reservation is ${r.status.replace("_", " ")}, so it can't be changed.` };

  const date = change.date ?? r.date;
  const time = change.time ?? r.time;
  const partySize = change.partySize ?? r.partySize;
  return withBookingLock(async () => {
    const problem = await slotProblem(date, time, partySize, r.id);
    if (problem && !problem.ok) return problem;
    // Moving this booking onto another of the guest's own bookings would double-book them.
    const duplicate = await guestProblem(r.phone, date, time, r.id);
    if (duplicate && !duplicate.ok) return duplicate;

    // Keep the same table if it still suits and is free; otherwise move to the best free one.
    const table = pickTable(await floorOn(date, r.id), time, partySize, r.table);
    if (!table) return { ok: false, error: `${formatTime12(time)} isn't available for ${partySize} on ${formatDateLong(date)}.` };
    const updated = await updateReservation(r.id, { date, time, partySize, table: table.id, tableRoom: table.room });
    await logEvent({ type: "reservation_rescheduled", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel });
    return { ok: true, data: publicView(updated!) };
  });
}

export const restaurantPhone = RESTAURANT.phone;
