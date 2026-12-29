import "server-only";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { MongoClient, type Db } from "mongodb";
import { DEFAULT_OFFERS, DEFAULT_TABLES, type DiningTable, type Offer } from "./restaurant";
import { MissingMigrationError, sb } from "./storeSupabase";
import { adminSupabaseEnabled } from "./supabase/admin";

export type ReservationStatus = "pending_payment" | "confirmed" | "cancelled" | "seated" | "no_show";

export interface PreorderLine {
  id: string;
  name: string;
  qty: number;
  priceUsd: number;
}
export type Channel = "chat" | "form" | "whatsapp";

export interface Reservation {
  id: string;
  code: string;
  /** Supabase Auth user id (profiles.id) when a logged-in customer booked. */
  customerId?: string;
  name: string;
  phone: string;
  email?: string;
  date: string; // YYYY-MM-DD (restaurant local)
  time: string; // HH:MM (restaurant local)
  partySize: number;
  /** Assigned table, e.g. "R1 T4" (Room 1, Table 4). */
  table?: string;
  /** Room name when the table was assigned, so it reads right even if the floor changes. */
  tableRoom?: string;
  /** Dishes ordered ahead, served when the guest arrives. */
  preorder?: PreorderLine[];
  /** Tokens paid so far (all credited to the bill). */
  paidUsd?: number;
  /** The part of paidUsd that covers the food pre-order. */
  foodDepositUsd?: number;
  /** pending_payment only: the table is released after this time. */
  holdUntil?: string;
  /** Set when a paid token has to go back to the guest. */
  refundDueUsd?: number;
  /** Promo code used for this booking (discount applies to the whole bill). */
  coupon?: AppliedCoupon;
  occasion?: string;
  notes?: string;
  status: ReservationStatus;
  channel: Channel;
  source: string;
  sessionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppliedCoupon {
  code: string;
  offerId: string;
  title: string;
  percentOff?: number;
  amountOffUsd?: number;
}

export interface PendingChange {
  date: string;
  time: string;
  partySize: number;
  preorder?: PreorderLine[];
  notes?: string;
  occasion?: string;
}

export interface Payment {
  id: string;
  reservationId: string;
  code: string;
  kind: "booking" | "change";
  lines: { label: string; amountUsd: number }[];
  amountUsd: number;
  /** For "change": what to apply once paid. */
  change?: PendingChange;
  /** For "booking": the food deposit included, so it can be recorded on the reservation. */
  foodDepositUsd?: number;
  status: "pending" | "paid" | "expired";
  /** Set when the guest starts paying; "demo" only when no gateway is configured. */
  provider: "razorpay" | "stripe" | "test_upi" | "demo";
  stripeSessionId?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  /** test_upi only: the dummy UPI ID used. */
  upiId?: string;
  /** What the gateway actually charged, e.g. 85000 paise INR. */
  charged?: { amount: number; currency: string };
  /** What happened when the payment was applied, shown on the payment page. */
  outcome?: string;
  createdAt: string;
  paidAt?: string;
}

export interface Handoff {
  id: string;
  reason: string;
  summary: string;
  name?: string;
  contact?: string;
  channel: Channel;
  sessionId?: string;
  status: "open" | "resolved";
  createdAt: string;
}

export interface EventRecord {
  id: string;
  type: string;
  sessionId?: string;
  source?: string;
  channel?: Channel;
  meta?: Record<string, unknown>;
  createdAt: string;
}

interface Data {
  reservations: Reservation[];
  handoffs: Handoff[];
  events: EventRecord[];
  tables?: DiningTable[];
  payments?: Payment[];
  offers?: Offer[];
}

export const newId = () => crypto.randomUUID();

// ---------- MongoDB (production) ----------

const g = globalThis as unknown as { __mongo?: Promise<MongoClient> };

async function mongo(): Promise<Db> {
  if (!g.__mongo) g.__mongo = new MongoClient(process.env.MONGODB_URI!).connect();
  const client = await g.__mongo;
  return client.db(process.env.MONGODB_DB ?? "restaurant_agent");
}

const mongoEnabled = () => Boolean(process.env.MONGODB_URI);

// Supabase (Postgres) wins when its URL and service role key are set.
const supa = adminSupabaseEnabled;

// ---------- JSON file (local demo, no setup needed) ----------

// On Vercel only /tmp is writable (and it's temporary), so set MONGODB_URI there.
const dataFile = process.env.VERCEL
  ? path.join(os.tmpdir(), "restaurant-agent-db.json")
  : path.join(process.cwd(), ".data", "db.json");

let queue: Promise<unknown> = Promise.resolve();

async function readFile(): Promise<Data> {
  try {
    return JSON.parse(await fs.readFile(dataFile, "utf8")) as Data;
  } catch {
    return { reservations: [], handoffs: [], events: [] };
  }
}

// Serialize read-modify-write so concurrent requests don't overwrite each other.
function withFile<T>(fn: (d: Data) => T | Promise<T>, write = false): Promise<T> {
  const run = queue.then(async () => {
    const data = await readFile();
    const result = await fn(data);
    if (write) {
      await fs.mkdir(path.dirname(dataFile), { recursive: true });
      await fs.writeFile(dataFile, JSON.stringify(data, null, 2));
    }
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

const strip = <T>(doc: T & { _id?: unknown }): T => {
  const { _id, ...rest } = doc;
  void _id;
  return rest as T;
};

// ---------- Reservations ----------

export async function insertReservation(r: Reservation): Promise<void> {
  if (supa()) return sb.insertReservation(r);
  if (mongoEnabled()) {
    await (await mongo()).collection<Reservation>("reservations").insertOne({ ...r });
    return;
  }
  await withFile((d) => void d.reservations.push(r), true);
}

export async function reservationsOn(date: string): Promise<Reservation[]> {
  if (supa()) return sb.reservationsBetween(date, date);
  if (mongoEnabled()) {
    const docs = await (await mongo()).collection<Reservation>("reservations").find({ date }).toArray();
    return docs.map(strip);
  }
  return withFile((d) => d.reservations.filter((r) => r.date === date));
}

export async function reservationsBetween(from: string, to: string): Promise<Reservation[]> {
  if (supa()) return sb.reservationsBetween(from, to);
  if (mongoEnabled()) {
    const docs = await (await mongo())
      .collection<Reservation>("reservations")
      .find({ date: { $gte: from, $lte: to } })
      .sort({ date: 1, time: 1 })
      .toArray();
    return docs.map(strip);
  }
  return withFile((d) =>
    d.reservations
      .filter((r) => r.date >= from && r.date <= to)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
  );
}

export async function findReservationByCode(code: string): Promise<Reservation | null> {
  const c = code.trim().toUpperCase();
  if (supa()) return sb.findByCode(c);
  if (mongoEnabled()) {
    const doc = await (await mongo()).collection<Reservation>("reservations").findOne({ code: c });
    return doc ? strip(doc) : null;
  }
  return withFile((d) => d.reservations.find((r) => r.code === c) ?? null);
}

export async function updateReservation(id: string, patch: Partial<Reservation>): Promise<Reservation | null> {
  const update = { ...patch, updatedAt: new Date().toISOString() };
  if (supa()) return sb.updateReservation(id, update);
  if (mongoEnabled()) {
    const col = (await mongo()).collection<Reservation>("reservations");
    await col.updateOne({ id }, { $set: update });
    const doc = await col.findOne({ id });
    return doc ? strip(doc) : null;
  }
  return withFile((d) => {
    const r = d.reservations.find((x) => x.id === id);
    if (!r) return null;
    Object.assign(r, update);
    return { ...r };
  }, true);
}

// ---------- Payments (tokens) ----------

export async function insertPayment(p: Payment): Promise<void> {
  if (supa()) return sb.insertPayment(p);
  if (mongoEnabled()) {
    await (await mongo()).collection<Payment>("payments").insertOne({ ...p });
    return;
  }
  await withFile((d) => void (d.payments = [...(d.payments ?? []), p]), true);
}

export async function findPayment(id: string): Promise<Payment | null> {
  if (supa()) return sb.findPayment(id);
  if (mongoEnabled()) {
    const doc = await (await mongo()).collection<Payment>("payments").findOne({ id });
    return doc ? strip(doc) : null;
  }
  return withFile((d) => d.payments?.find((p) => p.id === id) ?? null);
}

/** The newest unpaid token for a booking, if any (so the guest can finish paying). */
export async function findPendingPayment(reservationId: string): Promise<Payment | null> {
  if (supa()) return sb.findPendingPayment(reservationId);
  if (mongoEnabled()) {
    const doc = await (await mongo()).collection<Payment>("payments").find({ reservationId, status: "pending" }).sort({ createdAt: -1 }).limit(1).next();
    return doc ? strip(doc) : null;
  }
  return withFile((d) => [...(d.payments ?? [])].filter((p) => p.reservationId === reservationId && p.status === "pending").sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null);
}

export async function updatePayment(id: string, patch: Partial<Payment>): Promise<Payment | null> {
  if (supa()) return sb.updatePayment(id, patch);
  if (mongoEnabled()) {
    const col = (await mongo()).collection<Payment>("payments");
    await col.updateOne({ id }, { $set: patch });
    const doc = await col.findOne({ id });
    return doc ? strip(doc) : null;
  }
  return withFile((d) => {
    const p = d.payments?.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, patch);
    return { ...p };
  }, true);
}

/** Payments started since this time (for sales reports). */
export async function paymentsSince(iso: string): Promise<Payment[]> {
  if (supa()) return sb.paymentsSince(iso);
  if (mongoEnabled()) {
    const docs = await (await mongo()).collection<Payment>("payments").find({ createdAt: { $gte: iso } }).toArray();
    return docs.map(strip);
  }
  return withFile((d) => (d.payments ?? []).filter((p) => p.createdAt >= iso));
}

// ---------- Tables (floor plan) ----------

/** The floor plan. Seeded from DEFAULT_TABLES the first time, then owned by the database. */
export async function listTables(): Promise<DiningTable[]> {
  if (supa()) {
    let ts = await sb.listTables();
    if (ts.length === 0) {
      await sb.upsertTables(DEFAULT_TABLES.map((t) => ({ ...t })));
      ts = await sb.listTables();
    }
    return sortTables(ts);
  }
  if (mongoEnabled()) {
    const col = (await mongo()).collection<DiningTable>("tables");
    let docs = await col.find().toArray();
    if (docs.length === 0) {
      await col.insertMany(DEFAULT_TABLES.map((t) => ({ ...t })));
      docs = await col.find().toArray();
    }
    return sortTables(docs.map(strip));
  }
  const stored = await withFile((d) => d.tables);
  if (stored?.length) return sortTables(stored);
  return withFile((d) => {
    if (!d.tables?.length) d.tables = DEFAULT_TABLES.map((t) => ({ ...t }));
    return sortTables(d.tables);
  }, true);
}

/** Adds a table, or updates the one with the same id. */
export async function saveTable(t: DiningTable): Promise<void> {
  await listTables(); // make sure the defaults are seeded first
  if (supa()) return sb.upsertTables([t]);
  if (mongoEnabled()) {
    await (await mongo()).collection<DiningTable>("tables").updateOne({ id: t.id }, { $set: t }, { upsert: true });
    return;
  }
  await withFile((d) => {
    const tables = d.tables ?? [];
    const i = tables.findIndex((x) => x.id === t.id);
    if (i >= 0) tables[i] = t;
    else tables.push(t);
    d.tables = tables;
  }, true);
}

export async function deleteTable(id: string): Promise<void> {
  if (supa()) return sb.deleteTable(id);
  if (mongoEnabled()) {
    await (await mongo()).collection<DiningTable>("tables").deleteOne({ id });
    return;
  }
  await withFile((d) => void (d.tables = (d.tables ?? []).filter((t) => t.id !== id)), true);
}

// "R1 T2" before "R1 T10" before "R2 T1".
const sortTables = (ts: DiningTable[]) => [...ts].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));

// ---------- Offers (managed from the dashboard) ----------

/** All offers, seeded from DEFAULT_OFFERS the first time. */
export async function listOffers(): Promise<Offer[]> {
  const sortOffers = (os: Offer[]) => [...os].sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title));
  if (supa()) {
    let os: Offer[];
    try {
      os = await sb.listOffers();
    } catch (e) {
      // Before the offers migration runs, the site shows the built-in offers (read only).
      if (e instanceof MissingMigrationError) return sortOffers(DEFAULT_OFFERS);
      throw e;
    }
    if (os.length === 0) {
      await sb.upsertOffers(DEFAULT_OFFERS.map((o) => ({ ...o })));
      os = await sb.listOffers();
    }
    return sortOffers(os);
  }
  if (mongoEnabled()) {
    const col = (await mongo()).collection<Offer>("offers");
    let docs = await col.find().toArray();
    if (docs.length === 0) {
      await col.insertMany(DEFAULT_OFFERS.map((o) => ({ ...o })));
      docs = await col.find().toArray();
    }
    return sortOffers(docs.map(strip));
  }
  const stored = await withFile((d) => d.offers);
  if (stored?.length) return sortOffers(stored);
  return withFile((d) => {
    if (!d.offers?.length) d.offers = DEFAULT_OFFERS.map((o) => ({ ...o }));
    return sortOffers(d.offers);
  }, true);
}

export async function saveOffer(o: Offer): Promise<void> {
  await listOffers(); // seed first so saving one doesn't hide the defaults
  if (supa()) return sb.upsertOffers([o]);
  if (mongoEnabled()) {
    await (await mongo()).collection<Offer>("offers").replaceOne({ id: o.id }, o, { upsert: true });
    return;
  }
  await withFile((d) => {
    const list = d.offers ?? [];
    const i = list.findIndex((x) => x.id === o.id);
    if (i >= 0) list[i] = o;
    else list.push(o);
    d.offers = list;
  }, true);
}

export async function deleteOffer(id: string): Promise<void> {
  if (supa()) return sb.deleteOffer(id);
  if (mongoEnabled()) {
    await (await mongo()).collection<Offer>("offers").deleteOne({ id });
    return;
  }
  await withFile((d) => void (d.offers = (d.offers ?? []).filter((o) => o.id !== id)), true);
}

// ---------- Handoffs ----------

export async function insertHandoff(h: Handoff): Promise<void> {
  if (supa()) return sb.insertHandoff(h);
  if (mongoEnabled()) {
    await (await mongo()).collection<Handoff>("handoffs").insertOne({ ...h });
    return;
  }
  await withFile((d) => void d.handoffs.push(h), true);
}

export async function listHandoffs(): Promise<Handoff[]> {
  if (supa()) return sb.listHandoffs();
  if (mongoEnabled()) {
    const docs = await (await mongo()).collection<Handoff>("handoffs").find().sort({ createdAt: -1 }).limit(100).toArray();
    return docs.map(strip);
  }
  return withFile((d) => [...d.handoffs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100));
}

export async function resolveHandoff(id: string): Promise<void> {
  if (supa()) return sb.resolveHandoff(id);
  if (mongoEnabled()) {
    await (await mongo()).collection<Handoff>("handoffs").updateOne({ id }, { $set: { status: "resolved" } });
    return;
  }
  await withFile((d) => {
    const h = d.handoffs.find((x) => x.id === id);
    if (h) h.status = "resolved";
  }, true);
}

// ---------- Events (analytics) ----------

export async function logEvent(e: Omit<EventRecord, "id" | "createdAt">): Promise<void> {
  const rec: EventRecord = { ...e, id: newId(), createdAt: new Date().toISOString() };
  try {
    if (supa()) return await sb.insertEvent(rec);
    if (mongoEnabled()) {
      await (await mongo()).collection<EventRecord>("events").insertOne(rec);
      return;
    }
    await withFile((d) => {
      d.events.push(rec);
      if (d.events.length > 5000) d.events.splice(0, d.events.length - 5000);
    }, true);
  } catch (err) {
    // Analytics must never break the customer-facing flow.
    console.error("logEvent failed", err);
  }
}

export async function eventsSince(isoDate: string): Promise<EventRecord[]> {
  if (supa()) return sb.eventsSince(isoDate);
  if (mongoEnabled()) {
    const docs = await (await mongo()).collection<EventRecord>("events").find({ createdAt: { $gte: isoDate } }).toArray();
    return docs.map(strip);
  }
  return withFile((d) => d.events.filter((e) => e.createdAt >= isoDate));
}

/** Every booking made with this phone number (matched on the last 10 digits). */
export async function reservationsByPhone(phone: string): Promise<Reservation[]> {
  const last10 = phone.replace(/[^0-9]/g, "").slice(-10);
  if (supa()) return sb.reservationsByPhone(last10);
  const all = await reservationsBetween("0000-01-01", "9999-12-31");
  return all.filter((r) => r.phone.replace(/[^0-9]/g, "").slice(-10) === last10);
}

/** Every booking that used this promo code. */
/** False on Supabase until the offers migration has added bookings.coupon. */
export async function couponsReady(): Promise<boolean> {
  if (!supa()) return true;
  try {
    await sb.probeCoupons();
    return true;
  } catch (e) {
    if (e instanceof MissingMigrationError) return false;
    throw e;
  }
}

export async function reservationsWithCoupon(code: string): Promise<Reservation[]> {
  if (supa()) return sb.reservationsWithCoupon(code);
  const all = await reservationsBetween("0000-01-01", "9999-12-31");
  return all.filter((r) => r.coupon?.code === code);
}

/** A customer's bookings, newest first (Supabase only; empty otherwise). */
export async function customerReservations(customerId: string): Promise<Reservation[]> {
  if (supa()) return sb.customerReservations(customerId);
  const all = await reservationsBetween("0000-01-01", "9999-12-31");
  return all.filter((r) => r.customerId === customerId).reverse();
}

export const storageMode = () => (supa() ? "Supabase (Postgres)" : mongoEnabled() ? "MongoDB Atlas" : "Local file (.data/db.json)");
