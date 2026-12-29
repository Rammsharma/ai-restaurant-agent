import "server-only";
import { z } from "zod";
import { addDays, availability, floorOn, formatDateLong, isActive, pickTable, restaurantNow } from "./availability";
import { DEPOSIT_RULES, MENU, RESERVATION_RULES, RESTAURANT, formatTime12 } from "./restaurant";
import {
  customerReservations,
  findReservationByCode,
  insertPayment,
  insertReservation,
  reservationsBetween,
  logEvent,
  newId,
  updateReservation,
  type Channel,
  type Payment,
  type PendingChange,
  type PreorderLine,
  type Reservation,
  type AppliedCoupon,
} from "./store";
import { sendConfirmationEmail } from "./email";
import { DuplicateSlotError } from "./storeSupabase";
import { checkCoupon, couponLabel, discounted } from "./coupons";

export const phoneDigits = (p: string) => p.replace(/\D/g, "");

const preorderInput = z
  .array(z.object({ id: z.string().max(60), qty: z.coerce.number().int().min(1).max(DEPOSIT_RULES.maxPreorderQty) }))
  .max(30)
  .optional();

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
  preorder: preorderInput,
  promoCode: z.string().trim().max(30).optional(),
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
  /** Set when a logged-in customer books (Supabase Auth user id). */
  customerId?: string;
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

const preorderTotal = (lines?: PreorderLine[]) => (lines ?? []).reduce((s, l) => s + l.qty * l.priceUsd, 0);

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
    preorder: r.preorder ?? [],
    preorderTotalUsd: preorderTotal(r.preorder),
    paidUsd: r.paidUsd ?? 0,
    refundDueUsd: r.refundDueUsd ?? 0,
    coupon: r.coupon ? { code: r.coupon.code, title: r.coupon.title, label: couponLabel(r.coupon) } : undefined,
    status: r.status,
  };
}
export type PublicReservation = ReturnType<typeof publicView>;

// ---------- Tokens (deposits) ----------

export interface Quote {
  lines: { label: string; amountUsd: number }[];
  amountUsd: number;
  foodDepositUsd: number;
  /** The promo code on this booking, if any. */
  discount?: { code: string; label: string };
}

/** Turns requested dishes into priced lines from the menu; unknown dishes are an error. */
function priceLines(items: z.infer<typeof preorderInput>): Result<PreorderLine[]> {
  const out: PreorderLine[] = [];
  for (const { id, qty } of items ?? []) {
    const dish = MENU.find((m) => m.id === id);
    if (!dish) return { ok: false, error: `"${id}" isn't on our menu.` };
    const existing = out.find((l) => l.id === id);
    if (existing) existing.qty = Math.min(DEPOSIT_RULES.maxPreorderQty, existing.qty + qty);
    else out.push({ id, name: dish.name, qty, priceUsd: dish.price });
  }
  return { ok: true, data: out };
}

/** The token that covers a food pre-order of this total. */
const foodDeposit = (total: number) =>
  total > 0 ? Math.min(total, Math.max(DEPOSIT_RULES.preorderMinUsd, Math.round((total * DEPOSIT_RULES.preorderPercent) / 100))) : 0;

function quote(parts: { repeat?: boolean; change?: boolean; food?: PreorderLine[]; foodAlreadyPaid?: number; coupon?: AppliedCoupon }): Quote {
  const lines: Quote["lines"] = [];
  if (parts.repeat) lines.push({ label: "Token for an extra booking", amountUsd: DEPOSIT_RULES.repeatBookingUsd });
  if (parts.change) lines.push({ label: "Token to change date, time or guests", amountUsd: DEPOSIT_RULES.changeFeeUsd });
  const paid = parts.foodAlreadyPaid ?? 0;
  // The food token is worked out on the discounted food total.
  let food = Math.max(0, foodDeposit(discounted(preorderTotal(parts.food), parts.coupon)) - paid);
  if (paid > 0 && food < DEPOSIT_RULES.minTopUpUsd) food = 0;
  if (food > 0) {
    const label = paid > 0 ? `Top-up for the extra food (${DEPOSIT_RULES.preorderPercent}% of food)` : `Food pre-order token (${DEPOSIT_RULES.preorderPercent}% of food, min $${DEPOSIT_RULES.preorderMinUsd})`;
    lines.push({ label, amountUsd: food });
  }
  return {
    lines,
    amountUsd: lines.reduce((s, l) => s + l.amountUsd, 0),
    foodDepositUsd: food,
    discount: parts.coupon ? { code: parts.coupon.code, label: couponLabel(parts.coupon) } : undefined,
  };
}

async function newPayment(r: Reservation, kind: Payment["kind"], q: Quote, change?: PendingChange): Promise<Payment> {
  const p: Payment = {
    id: newId(),
    reservationId: r.id,
    code: r.code,
    kind,
    lines: q.lines,
    amountUsd: q.amountUsd,
    foodDepositUsd: q.foodDepositUsd,
    change,
    status: "pending",
    provider: "demo", // replaced by the gateway the guest picks on the payment page
    createdAt: new Date().toISOString(),
  };
  await insertPayment(p);
  return p;
}

export interface PaymentNeeded {
  id: string;
  amountUsd: number;
  lines: Quote["lines"];
  /** Relative link to the payment page. */
  payPath: string;
}
const paymentNeeded = (p: Payment): PaymentNeeded => ({ id: p.id, amountUsd: p.amountUsd, lines: p.lines, payPath: `/pay?id=${p.id}` });

export type BookingResult = Result<PublicReservation & { payment?: PaymentNeeded; quote?: Quote }>;

// ---------- Checks ----------

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

async function slotProblem(date: string, time: string, partySize: number, excludeId?: string): Promise<Result<null> | null> {
  if (partySize > RESERVATION_RULES.maxPartyOnline) {
    return { ok: false, error: `Online bookings are for up to ${RESERVATION_RULES.maxPartyOnline} guests. For larger groups our events team will arrange it, so please pass this to a team member.` };
  }
  const avail = await availability(date, partySize, excludeId);
  if (!avail.open) return { ok: false, error: avail.reason ?? "We can't take bookings on that date." };
  if (!avail.slots.some((s) => s.time === time)) {
    const target = toMinutes(time);
    const nearest = [...avail.slots]
      .sort((a, b) => Math.abs(toMinutes(a.time) - target) - Math.abs(toMinutes(b.time) - target))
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

/** The guest's upcoming bookings that still hold a table (confirmed, or waiting for a token). */
async function guestBookings(phone: string, excludeId?: string): Promise<Reservation[]> {
  const today = restaurantNow().date;
  return (await reservationsBetween(today, addDays(today, RESERVATION_RULES.maxDaysAhead + 1))).filter(
    (r) => r.status !== "seated" && isActive(r) && r.id !== excludeId && samePhone(r.phone, phone),
  );
}

/**
 * Stops one guest from holding several tables at once: no overlapping bookings on the
 * same phone number, and a cap on upcoming bookings. Messages never reveal the other
 * booking's code or time, since anyone can type any phone number.
 */
function guestProblem(mine: Reservation[], date: string, time: string): Result<null> | null {
  const overlaps = mine.some((r) => r.date === date && Math.abs(toMinutes(r.time) - toMinutes(time)) < RESERVATION_RULES.seatingMinutes);
  if (overlaps) {
    return {
      ok: false,
      error:
        "There's already a reservation under this phone number around that time. To add guests, food or change the time, manage that booking with its reservation code instead of making a new one. For more than " +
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

/**
 * A logged-in customer's own bookings are checked by account, so they can be told
 * exactly which booking already covers that time (it's theirs, so it's safe to show).
 */
async function customerProblem(customerId: string, date: string, time: string, excludeId?: string): Promise<Result<null> | null> {
  const clash = (await customerReservations(customerId)).find(
    (r) => r.id !== excludeId && r.status !== "seated" && isActive(r) && r.date === date && Math.abs(toMinutes(r.time) - toMinutes(time)) < RESERVATION_RULES.seatingMinutes,
  );
  if (!clash) return null;
  const status = clash.status === "pending_payment" ? "waiting for its token" : clash.status;
  return {
    ok: false,
    error: `You already have a booking at ${formatTime12(clash.time)} on ${formatDateLong(clash.date)} (reference ${clash.code}, ${status}). Open it from My account to change guests, time or food instead of booking again.`,
  };
}

/** Expired holds can't block a new booking at the same slot (the database allows only one active). */
async function releaseExpiredHolds(customerId: string) {
  for (const r of await customerReservations(customerId)) {
    if (r.status === "pending_payment" && !isActive(r)) await updateReservation(r.id, { status: "cancelled" });
  }
}

// Runs check-then-write steps one at a time (per server instance), so two quick
// requests can't both pass the duplicate check or both take the same table.
let bookingQueue: Promise<unknown> = Promise.resolve();
export function withBookingLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = bookingQueue.then(fn, fn);
  bookingQueue = run.catch(() => undefined);
  return run;
}

// ---------- New bookings ----------

/**
 * Books a table. The first booking is free; a guest who already holds a booking, or who
 * pre-orders food, pays a token first. Until then the table is held for a few minutes.
 * With preview, nothing is saved: the result says what token would be due.
 */
export async function createReservation(raw: unknown, ctx: Ctx, opts: { preview?: boolean } = {}): Promise<BookingResult> {
  const parsed = reservationInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Some details are missing." };
  return withBookingLock(() => createChecked(parsed.data, ctx, opts.preview ?? false));
}

async function createChecked(input: ReservationInput, ctx: Ctx, preview: boolean): Promise<BookingResult> {
  const food = priceLines(input.preorder);
  if (!food.ok) return food;

  const problem = await slotProblem(input.date, input.time, input.partySize);
  if (problem && !problem.ok) return problem;

  if (ctx.customerId) {
    const own = await customerProblem(ctx.customerId, input.date, input.time);
    if (own && !own.ok) {
      if (!preview) await logEvent({ type: "duplicate_blocked", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel });
      return own;
    }
  }
  const mine = await guestBookings(input.phone);
  const duplicate = guestProblem(mine, input.date, input.time);
  if (duplicate && !duplicate.ok) {
    if (!preview) await logEvent({ type: "duplicate_blocked", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel });
    return duplicate;
  }

  let coupon: AppliedCoupon | undefined;
  if (input.promoCode) {
    const c = await checkCoupon(input.promoCode, { customerId: ctx.customerId, phone: input.phone, partySize: input.partySize });
    if (!c.ok) return { ok: false, error: c.error };
    coupon = c.coupon;
  }

  const q = quote({ repeat: mine.length > 0, food: food.data, coupon });
  const table = pickTable(await floorOn(input.date), input.time, input.partySize);
  if (!table) return { ok: false, error: `${formatTime12(input.time)} just filled up for ${input.partySize}. Please pick another time.` };

  const now = new Date();
  const reservation: Reservation = {
    id: newId(),
    code: preview ? "OE-PREVIEW" : await uniqueCode(),
    customerId: ctx.customerId,
    coupon,
    name: input.name,
    phone: input.phone,
    email: input.email || undefined,
    date: input.date,
    time: input.time,
    partySize: input.partySize,
    table: table.id,
    tableRoom: table.room,
    preorder: food.data.length ? food.data : undefined,
    paidUsd: 0,
    occasion: input.occasion || undefined,
    notes: input.notes || undefined,
    status: q.amountUsd > 0 ? "pending_payment" : "confirmed",
    holdUntil: q.amountUsd > 0 ? new Date(now.getTime() + DEPOSIT_RULES.holdMinutes * 60_000).toISOString() : undefined,
    channel: ctx.channel,
    source: ctx.source,
    sessionId: ctx.sessionId,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  if (preview) return { ok: true, data: { ...publicView(reservation), quote: q } };

  try {
    if (ctx.customerId) await releaseExpiredHolds(ctx.customerId);
    await insertReservation(reservation);
  } catch (e) {
    if (e instanceof DuplicateSlotError) return { ok: false, error: "You already have an active booking at exactly that date and time. Open it from My account instead." };
    throw e;
  }
  await logEvent({
    type: "reservation_created",
    sessionId: ctx.sessionId,
    source: ctx.source,
    channel: ctx.channel,
    meta: { partySize: reservation.partySize, date: reservation.date, tokenUsd: q.amountUsd },
  });
  if (q.amountUsd > 0) {
    const payment = await newPayment(reservation, "booking", q);
    return { ok: true, data: { ...publicView(reservation), payment: paymentNeeded(payment), quote: q } };
  }
  if (reservation.email) void sendConfirmationEmail(reservation).catch((e) => console.error("email failed", e));
  return { ok: true, data: publicView(reservation) };
}

// ---------- Existing bookings ----------

/** Looks up a booking only if the caller knows the code AND the last 4 digits of the phone number. */
export async function findOwnReservation(code: string, phoneLast4: string): Promise<Result<Reservation>> {
  const r = await findReservationByCode(code);
  const last4 = phoneDigits(phoneLast4).slice(-4);
  if (!r || last4.length !== 4 || phoneDigits(r.phone).slice(-4) !== last4) {
    return { ok: false, error: "I couldn't find a reservation with that code and phone number. Please check both and try again." };
  }
  return { ok: true, data: r };
}

/** Hours from now until the booking starts (restaurant time). */
function hoursUntil(r: Reservation): number {
  const now = restaurantNow();
  const days = (Date.parse(r.date) - Date.parse(now.date)) / 86_400_000;
  return (days * 1440 + toMinutes(r.time) - now.minutes) / 60;
}

export async function cancelReservation(code: string, phoneLast4: string, ctx: Ctx): Promise<Result<PublicReservation & { refundUsd: number }>> {
  const found = await findOwnReservation(code, phoneLast4);
  if (!found.ok) return found;
  return cancelFound(found.data, ctx);
}

/** Cancels a booking from the customer's account: only their own bookings. */
export async function cancelCustomerReservation(customerId: string, code: string, ctx: Ctx): Promise<Result<PublicReservation & { refundUsd: number }>> {
  const r = await findReservationByCode(code);
  if (!r || r.customerId !== customerId) return { ok: false, error: "We couldn't find that booking in your account." };
  return cancelFound(r, ctx);
}

async function cancelFound(r: Reservation, ctx: Ctx): Promise<Result<PublicReservation & { refundUsd: number }>> {
  if (r.status === "cancelled") return { ok: false, error: "That reservation is already cancelled." };
  if (r.status === "seated" || r.status === "no_show") return { ok: false, error: `That reservation is ${r.status.replace("_", " ")}, so it can't be cancelled.` };
  const refundUsd = (r.paidUsd ?? 0) > 0 && hoursUntil(r) >= DEPOSIT_RULES.refundHoursBefore ? r.paidUsd! : 0;
  const updated = await updateReservation(r.id, { status: "cancelled", ...(refundUsd ? { refundDueUsd: refundUsd } : {}) });
  await logEvent({ type: "reservation_cancelled", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel, meta: { refundUsd } });
  return { ok: true, data: { ...publicView(updated!), refundUsd } };
}

export interface ChangeRequest {
  date?: string;
  time?: string;
  partySize?: number;
  /** The full new pre-order list (replaces the old one). */
  preorder?: { id: string; qty: number }[];
  notes?: string;
  occasion?: string;
}

/**
 * Changes a booking. Notes are free; a new date, time or party size costs the change
 * token, and added food tops up the food token. When a token is due, nothing changes
 * until it's paid. With preview, nothing is saved.
 */
export async function modifyReservation(
  code: string,
  phoneLast4: string,
  change: ChangeRequest,
  ctx: Ctx,
  opts: { preview?: boolean } = {},
): Promise<BookingResult> {
  const found = await findOwnReservation(code, phoneLast4);
  if (!found.ok) return found;
  const r = found.data;
  if (r.status !== "confirmed") {
    const why = r.status === "pending_payment" ? "still waiting for its token, so please finish that payment first" : `${r.status.replace("_", " ")}, so it can't be changed`;
    return { ok: false, error: `That reservation is ${why}.` };
  }

  const next: PendingChange = {
    date: change.date ?? r.date,
    time: change.time ?? r.time,
    partySize: change.partySize ?? r.partySize,
    preorder: r.preorder,
    notes: change.notes ?? r.notes,
    occasion: change.occasion ?? r.occasion,
  };
  if (change.preorder) {
    const food = priceLines(change.preorder);
    if (!food.ok) return food;
    next.preorder = food.data.length ? food.data : undefined;
  }
  const scheduleChanged = next.date !== r.date || next.time !== r.time || next.partySize !== r.partySize;

  return withBookingLock(async () => {
    if (scheduleChanged) {
      const problem = await slotProblem(next.date, next.time, next.partySize, r.id);
      if (problem && !problem.ok) return problem;
      // Moving this booking onto another of the guest's own bookings would double-book them.
      if (r.customerId) {
        const own = await customerProblem(r.customerId, next.date, next.time, r.id);
        if (own && !own.ok) return own;
      }
      const mine = await guestBookings(r.phone, r.id);
      if (mine.some((x) => x.date === next.date && Math.abs(toMinutes(x.time) - toMinutes(next.time)) < RESERVATION_RULES.seatingMinutes)) {
        return { ok: false, error: "There's already another reservation under this phone number around that time." };
      }
    }

    const q = quote({ change: scheduleChanged, food: next.preorder, foodAlreadyPaid: r.foodDepositUsd ?? 0, coupon: r.coupon });
    if (opts.preview) return { ok: true, data: { ...publicView({ ...r, ...next }), quote: q } };

    if (q.amountUsd > 0) {
      const payment = await newPayment(r, "change", q, next);
      return { ok: true, data: { ...publicView(r), payment: paymentNeeded(payment), quote: q } };
    }
    const applied = await applyChange(r, next, 0, 0);
    if (!applied.ok) return applied;
    await logEvent({ type: "reservation_rescheduled", sessionId: ctx.sessionId, source: ctx.source, channel: ctx.channel });
    return { ok: true, data: publicView(applied.data) };
  });
}

/** Writes a change, re-checking the table. Call inside withBookingLock. */
export async function applyChange(r: Reservation, next: PendingChange, paidUsd: number, foodDepositUsd: number): Promise<Result<Reservation>> {
  let table = { id: r.table, room: r.tableRoom };
  const scheduleChanged = next.date !== r.date || next.time !== r.time || next.partySize !== r.partySize;
  if (scheduleChanged || !r.table) {
    // Keep the same table if it still suits and is free; otherwise move to the best free one.
    const t = pickTable(await floorOn(next.date, r.id), next.time, next.partySize, r.table);
    if (!t) return { ok: false, error: `${formatTime12(next.time)} isn't available for ${next.partySize} on ${formatDateLong(next.date)} any more.` };
    table = { id: t.id, room: t.room };
  }
  const updated = await updateReservation(r.id, {
    ...next,
    table: table.id,
    tableRoom: table.room,
    paidUsd: (r.paidUsd ?? 0) + paidUsd,
    foodDepositUsd: (r.foodDepositUsd ?? 0) + foodDepositUsd,
  });
  return { ok: true, data: updated! };
}

/** Kept for the chat tool: change date, time or party size. */
export function rescheduleReservation(code: string, phoneLast4: string, change: { date?: string; time?: string; partySize?: number }, ctx: Ctx): Promise<BookingResult> {
  return modifyReservation(code, phoneLast4, change, ctx);
}

export const restaurantPhone = RESTAURANT.phone;
