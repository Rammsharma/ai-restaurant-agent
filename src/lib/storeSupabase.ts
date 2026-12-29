import "server-only";
import type { DiningTable, Offer } from "./restaurant";
import type { EventRecord, Handoff, Payment, Reservation, ReservationStatus } from "./store";
import { adminSupabase } from "./supabase/admin";

// The Supabase (Postgres) backend for the store. Bookings live in typed columns so
// customers can read their own rows through RLS; the rest is server-only JSON.

const TO_DB: Record<ReservationStatus, string> = {
  pending_payment: "pending",
  confirmed: "confirmed",
  cancelled: "cancelled",
  seated: "completed",
  no_show: "no_show",
};
const FROM_DB: Record<string, ReservationStatus> = Object.fromEntries(Object.entries(TO_DB).map(([k, v]) => [v, k as ReservationStatus]));

export interface BookingRow {
  id: string;
  booking_reference: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  booking_date: string;
  booking_time: string;
  number_of_guests: number;
  special_requests: string | null;
  occasion: string | null;
  booking_status: string;
  table_id: string | null;
  table_room: string | null;
  preorder: Reservation["preorder"] | null;
  paid_usd: number | string;
  food_deposit_usd: number | string;
  refund_due_usd: number | string;
  coupon: Reservation["coupon"] | null;
  hold_until: string | null;
  channel: string;
  source: string | null;
  session_id: string | null;
  created_at: string;
  updated_at: string;
}

const und = <T,>(v: T | null | undefined) => (v === null || v === undefined ? undefined : v);
const num = (v: number | string | null | undefined) => (v === null || v === undefined ? 0 : Number(v));

export function fromRow(b: BookingRow): Reservation {
  return {
    id: b.id,
    code: b.booking_reference,
    customerId: und(b.customer_id),
    name: b.customer_name,
    phone: b.customer_phone,
    email: und(b.customer_email),
    date: b.booking_date,
    time: b.booking_time.slice(0, 5),
    partySize: b.number_of_guests,
    table: und(b.table_id),
    tableRoom: und(b.table_room),
    preorder: b.preorder?.length ? b.preorder : undefined,
    paidUsd: num(b.paid_usd),
    foodDepositUsd: num(b.food_deposit_usd) || undefined,
    refundDueUsd: num(b.refund_due_usd) || undefined,
    coupon: und(b.coupon),
    holdUntil: und(b.hold_until),
    occasion: und(b.occasion),
    notes: und(b.special_requests),
    status: FROM_DB[b.booking_status] ?? "confirmed",
    channel: b.channel as Reservation["channel"],
    source: b.source ?? "Direct",
    sessionId: und(b.session_id),
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  };
}

/** Columns for the fields present in r (so a partial patch only touches those). */
function toRow(r: Partial<Reservation>): Partial<BookingRow> {
  const row: Partial<BookingRow> = {};
  const set = <K extends keyof BookingRow>(k: K, v: BookingRow[K]) => void (row[k] = v);
  if ("id" in r) set("id", r.id!);
  if ("code" in r) set("booking_reference", r.code!);
  if ("customerId" in r) set("customer_id", r.customerId ?? null);
  if ("name" in r) set("customer_name", r.name!);
  if ("phone" in r) set("customer_phone", r.phone!);
  if ("email" in r) set("customer_email", r.email ?? null);
  if ("date" in r) set("booking_date", r.date!);
  if ("time" in r) set("booking_time", r.time!);
  if ("partySize" in r) set("number_of_guests", r.partySize!);
  if ("table" in r) set("table_id", r.table ?? null);
  if ("tableRoom" in r) set("table_room", r.tableRoom ?? null);
  if ("preorder" in r) set("preorder", r.preorder ?? []);
  if ("paidUsd" in r) set("paid_usd", r.paidUsd ?? 0);
  if ("foodDepositUsd" in r) set("food_deposit_usd", r.foodDepositUsd ?? 0);
  if ("refundDueUsd" in r) set("refund_due_usd", r.refundDueUsd ?? 0);
  // Only sent when a code was used, so bookings still work before the offers migration runs.
  if (r.coupon) set("coupon", r.coupon);
  if ("holdUntil" in r) set("hold_until", r.holdUntil ?? null);
  if ("occasion" in r) set("occasion", r.occasion ?? null);
  if ("notes" in r) set("special_requests", r.notes ?? null);
  if ("status" in r) set("booking_status", TO_DB[r.status!]);
  if ("channel" in r) set("channel", r.channel!);
  if ("source" in r) set("source", r.source ?? null);
  if ("sessionId" in r) set("session_id", r.sessionId ?? null);
  if ("createdAt" in r) set("created_at", r.createdAt!);
  if ("updatedAt" in r) set("updated_at", r.updatedAt!);
  return row;
}

/** Thrown when the database refuses a second active booking for the same customer and slot. */
export class DuplicateSlotError extends Error {}

/** The offers migration (supabase/migrations/20261230000000_offers_and_coupons.sql) hasn't been run. */
export class MissingMigrationError extends Error {}

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    // PGRST205: table not found, PGRST204 / 42703: column not found.
    if (["PGRST205", "PGRST204", "42703", "42P01"].includes(res.error.code ?? "")) throw new MissingMigrationError(res.error.message);
    if (res.error.code === "23505" && res.error.message.includes("bookings_one_active_per_slot")) throw new DuplicateSlotError(res.error.message);
    throw new Error(`Supabase: ${res.error.message}`);
  }
  return res.data;
}

const db = () => adminSupabase();

// ---------- Bookings ----------

export const sb = {
  async insertReservation(r: Reservation) {
    check(await db().from("bookings").insert(toRow(r)));
  },
  async reservationsBetween(from: string, to: string): Promise<Reservation[]> {
    const rows = check(
      await db().from("bookings").select("*").gte("booking_date", from).lte("booking_date", to).order("booking_date").order("booking_time"),
    ) as BookingRow[];
    return rows.map(fromRow);
  },
  async findByCode(code: string): Promise<Reservation | null> {
    const row = check(await db().from("bookings").select("*").eq("booking_reference", code).maybeSingle()) as BookingRow | null;
    return row ? fromRow(row) : null;
  },
  async reservationsByPhone(last10: string): Promise<Reservation[]> {
    const rows = check(await db().from("bookings").select("*").like("customer_phone", `%${last10.slice(-4)}`).limit(1000)) as BookingRow[];
    return rows.map(fromRow).filter((r) => r.phone.replace(/[^0-9]/g, "").slice(-10) === last10);
  },
  async reservationsWithCoupon(code: string): Promise<Reservation[]> {
    const rows = check(await db().from("bookings").select("*").eq("coupon->>code", code).limit(10000)) as BookingRow[];
    return rows.map(fromRow);
  },
  async customerReservations(customerId: string): Promise<Reservation[]> {
    const rows = check(
      await db().from("bookings").select("*").eq("customer_id", customerId).order("booking_date", { ascending: false }).order("booking_time", { ascending: false }),
    ) as BookingRow[];
    return rows.map(fromRow);
  },
  async updateReservation(id: string, patch: Partial<Reservation>): Promise<Reservation | null> {
    const row = check(await db().from("bookings").update(toRow(patch)).eq("id", id).select("*").maybeSingle()) as BookingRow | null;
    return row ? fromRow(row) : null;
  },

  // ---------- Payments ----------
  async insertPayment(p: Payment) {
    check(await db().from("payments").insert({ id: p.id, reservation_id: p.reservationId, status: p.status, data: p, created_at: p.createdAt }));
  },
  async findPayment(id: string): Promise<Payment | null> {
    const row = check(await db().from("payments").select("data").eq("id", id).maybeSingle()) as { data: Payment } | null;
    return row?.data ?? null;
  },
  async findPendingPayment(reservationId: string): Promise<Payment | null> {
    const row = check(
      await db().from("payments").select("data").eq("reservation_id", reservationId).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ) as { data: Payment } | null;
    return row?.data ?? null;
  },
  async paymentsSince(iso: string): Promise<Payment[]> {
    const rows = check(await db().from("payments").select("data").gte("created_at", iso).limit(10000)) as { data: Payment }[];
    return rows.map((r) => r.data);
  },
  async updatePayment(id: string, patch: Partial<Payment>): Promise<Payment | null> {
    const current = await sb.findPayment(id);
    if (!current) return null;
    const next = { ...current, ...patch };
    check(await db().from("payments").update({ status: next.status, data: next }).eq("id", id));
    return next;
  },

  // ---------- Tables ----------
  async listTables(): Promise<DiningTable[]> {
    const rows = check(await db().from("dining_tables").select("data")) as { data: DiningTable }[];
    return rows.map((r) => r.data);
  },
  async upsertTables(ts: DiningTable[]) {
    check(await db().from("dining_tables").upsert(ts.map((t) => ({ id: t.id, data: t }))));
  },
  async deleteTable(id: string) {
    check(await db().from("dining_tables").delete().eq("id", id));
  },

  // ---------- Offers ----------
  async probeCoupons() {
    check(await db().from("bookings").select("coupon").limit(1));
  },
  async listOffers(): Promise<Offer[]> {
    const rows = check(await db().from("offers").select("data")) as { data: Offer }[];
    return rows.map((r) => r.data);
  },
  async upsertOffers(os: Offer[]) {
    check(await db().from("offers").upsert(os.map((o) => ({ id: o.id, data: o }))));
  },
  async deleteOffer(id: string) {
    check(await db().from("offers").delete().eq("id", id));
  },

  // ---------- Handoffs & events ----------
  async insertHandoff(h: Handoff) {
    check(await db().from("handoffs").insert({ id: h.id, data: h, created_at: h.createdAt }));
  },
  async listHandoffs(): Promise<Handoff[]> {
    const rows = check(await db().from("handoffs").select("data").order("created_at", { ascending: false }).limit(100)) as { data: Handoff }[];
    return rows.map((r) => r.data);
  },
  async resolveHandoff(id: string) {
    const row = check(await db().from("handoffs").select("data").eq("id", id).maybeSingle()) as { data: Handoff } | null;
    if (row) check(await db().from("handoffs").update({ data: { ...row.data, status: "resolved" } }).eq("id", id));
  },
  async insertEvent(e: EventRecord) {
    check(await db().from("events").insert({ id: e.id, data: e, created_at: e.createdAt }));
  },
  async eventsSince(iso: string): Promise<EventRecord[]> {
    const rows = check(await db().from("events").select("data").gte("created_at", iso).limit(10000)) as { data: EventRecord }[];
    return rows.map((r) => r.data);
  },
};
