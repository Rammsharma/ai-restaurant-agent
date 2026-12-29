import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { floorOn, formatDateLong, pickTable } from "./availability";
import { currencyInfo } from "./currency";
import { RESTAURANT, formatTime12 } from "./restaurant";
import { applyChange, withBookingLock, type Result } from "./reservations";
import { sendConfirmationEmail } from "./email";
import { findPayment, findReservationByCode, logEvent, updatePayment, updateReservation, type Payment, type Reservation } from "./store";

/**
 * Token payments through whichever gateways are configured (both have free test modes):
 * - Razorpay (RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET): UPI, cards, netbanking, wallets; charged in INR.
 * - Stripe (STRIPE_SECRET_KEY): hosted card checkout; charged in USD.
 * With neither, the site runs in demo mode: a clearly marked button that takes no card
 * details and moves no money.
 */
export type Gateway = "razorpay" | "stripe";
export function gateways(): Gateway[] {
  const g: Gateway[] = [];
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) g.push("razorpay");
  if (process.env.STRIPE_SECRET_KEY) g.push("stripe");
  return g;
}

/**
 * Test UPI: lets a tester pay by typing a dummy UPI ID on our own page, because
 * Razorpay's checkout only shows a QR code for UPI. Only while no live keys are set:
 * in test mode no money moves anyway, and with live keys this path is closed.
 */
export const TEST_UPI = { success: "success@razorpay", failure: "failure@razorpay" };
export function testUpiAllowed(): boolean {
  const live = (process.env.RAZORPAY_KEY_ID ?? "").startsWith("rzp_live_") || (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_live_");
  return !live;
}
const upiIdPattern = /^[a-z0-9._-]{2,256}@[a-z]{2,64}$/;

/** Razorpay charges in rupees: the same rounded amount the site shows (nearest ₹10), in paise. */
const inrPaise = (usd: number) => Math.round((usd * currencyInfo("INR").rate) / 10) * 10 * 100;

async function stripe(path: string, form?: Record<string, string>) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: form ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form ? new URLSearchParams(form).toString() : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${(data.error as { message?: string })?.message ?? "error"}`);
  return data;
}

async function razorpay(path: string, body?: unknown) {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = (await res.json()) as Record<string, unknown>;
  if (!res.ok) throw new Error(`Razorpay ${res.status}: ${(data.error as { description?: string })?.description ?? "error"}`);
  return data;
}

/** What the payment page shows. Payment ids are random UUIDs, so the link itself is the key. */
export async function paymentSummary(id: string) {
  const p = await findPayment(id);
  if (!p) return null;
  const r = await findReservationByCode(p.code);
  const target = p.change ?? r;
  return {
    id: p.id,
    code: p.code,
    kind: p.kind,
    lines: p.lines,
    amountUsd: p.amountUsd,
    inrAmount: inrPaise(p.amountUsd) / 100,
    status: p.status,
    outcome: p.outcome,
    gateways: gateways(),
    testUpi: testUpiAllowed() ? TEST_UPI : null,
    paidWith: p.status === "paid" ? p.provider : undefined,
    booking: target
      ? {
          name: r?.name,
          dateLabel: formatDateLong(target.date),
          timeLabel: formatTime12(target.time),
          partySize: target.partySize,
          preorder: target.preorder ?? [],
          table: r?.table,
          tableRoom: r?.tableRoom,
          status: r?.status,
          holdUntil: r?.holdUntil,
        }
      : null,
  };
}

export type CheckoutStart =
  | { gateway: "stripe"; url: string }
  | { gateway: "razorpay"; keyId: string; orderId: string; amount: number; currency: string; name: string; description: string; prefill: { name?: string; contact?: string; email?: string } };

/** Starts paying with a gateway: a Stripe checkout URL, or a Razorpay order for the in-page checkout. */
export async function startCheckout(id: string, gateway: Gateway, origin: string): Promise<Result<CheckoutStart>> {
  const p = await findPayment(id);
  if (!p) return { ok: false, error: "Payment not found." };
  if (p.status !== "pending") return { ok: false, error: "This payment is already complete." };
  if (!gateways().includes(gateway)) return { ok: false, error: "That payment option isn't set up on this site." };

  if (gateway === "stripe") {
    const session = await stripe("checkout/sessions", {
      mode: "payment",
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(Math.round(p.amountUsd * 100)),
      "line_items[0][price_data][product_data][name]": `${RESTAURANT.name} booking token (${p.code})`,
      "line_items[0][price_data][product_data][description]": p.lines.map((l) => l.label).join(", ").slice(0, 300),
      "metadata[paymentId]": p.id,
      client_reference_id: p.id,
      success_url: `${origin}/pay?id=${p.id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pay?id=${p.id}`,
    });
    await updatePayment(p.id, { provider: "stripe", stripeSessionId: String(session.id), charged: { amount: Math.round(p.amountUsd * 100), currency: "USD" } });
    return { ok: true, data: { gateway: "stripe", url: String(session.url) } };
  }

  const amount = inrPaise(p.amountUsd);
  // Reuse this payment's order if the guest closed the popup and tries again,
  // instead of creating a new order on every click.
  let orderId = p.razorpayOrderId && p.charged?.currency === "INR" && p.charged.amount === amount ? p.razorpayOrderId : undefined;
  if (!orderId) {
    const order = await razorpay("orders", { amount, currency: "INR", receipt: `${p.code}-${p.id.slice(0, 8)}`, notes: { paymentId: p.id, code: p.code } });
    orderId = String(order.id);
    await updatePayment(p.id, { provider: "razorpay", razorpayOrderId: orderId, charged: { amount, currency: "INR" } });
  }
  const r = await findReservationByCode(p.code);
  return {
    ok: true,
    data: {
      gateway: "razorpay",
      keyId: process.env.RAZORPAY_KEY_ID!,
      orderId,
      amount,
      currency: "INR",
      name: RESTAURANT.name,
      description: `Booking token ${p.code}`,
      prefill: { name: r?.name, contact: r?.phone, email: r?.email },
    },
  };
}

const sameHex = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export interface PaymentProof {
  sessionId?: string;
  razorpay?: { orderId: string; paymentId: string; signature: string };
  testUpi?: string;
  demo?: boolean;
}

/** Checks with the gateway that the money really arrived. */
async function verify(p: Payment, proof: PaymentProof): Promise<string | null> {
  if (proof.testUpi !== undefined) {
    if (!testUpiAllowed()) return "Please pay with the UPI, card or netbanking button.";
    const id = proof.testUpi.trim().toLowerCase();
    if (!upiIdPattern.test(id)) return "That doesn't look like a UPI ID (for example name@okbank).";
    if (id === TEST_UPI.failure) return "UPI payment failed (test). Try again with a different UPI ID.";
    if (id !== TEST_UPI.success) return `Test mode: use ${TEST_UPI.success} to pay, or ${TEST_UPI.failure} to see a failed payment.`;
    return null;
  }
  if (proof.razorpay) {
    if (!gateways().includes("razorpay") || proof.razorpay.orderId !== p.razorpayOrderId) return "We couldn't match this payment.";
    // Razorpay signs order_id|payment_id with the key secret.
    const expected = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET!).update(`${proof.razorpay.orderId}|${proof.razorpay.paymentId}`).digest("hex");
    if (!sameHex(expected, proof.razorpay.signature)) return "The payment signature didn't check out.";
    return null;
  }
  if (proof.sessionId) {
    if (!gateways().includes("stripe") || proof.sessionId !== p.stripeSessionId) return "We couldn't match this payment.";
    const s = await stripe(`checkout/sessions/${encodeURIComponent(proof.sessionId)}`);
    const meta = s.metadata as Record<string, string> | undefined;
    if (s.payment_status !== "paid" || meta?.paymentId !== p.id) return "The payment hasn't gone through yet.";
    return null;
  }
  if (proof.demo && gateways().length === 0) return null;
  return "Payment not confirmed.";
}

/**
 * Marks a payment paid (after checking it really was) and applies it: confirms the held
 * booking, or makes the requested change. Safe to call twice.
 */
export async function confirmPayment(id: string, proof: PaymentProof): Promise<Result<{ outcome: string }>> {
  const p = await findPayment(id);
  if (!p) return { ok: false, error: "Payment not found." };
  if (p.status === "paid") return { ok: true, data: { outcome: p.outcome ?? "Paid." } };
  const problem = await verify(p, proof);
  if (problem) return { ok: false, error: problem };

  return withBookingLock(async () => {
    const fresh = await findPayment(id);
    if (fresh?.status === "paid") return { ok: true as const, data: { outcome: fresh.outcome ?? "Paid." } };
    const r = await findReservationByCode(p.code);
    const outcome = r ? await apply(p, r) : { text: "The booking no longer exists. Your token will be refunded.", refund: true };
    await updatePayment(p.id, {
      status: "paid",
      paidAt: new Date().toISOString(),
      outcome: outcome.text,
      ...(proof.razorpay
        ? { provider: "razorpay" as const, razorpayPaymentId: proof.razorpay.paymentId }
        : proof.testUpi !== undefined
          ? { provider: "test_upi" as const, upiId: proof.testUpi.trim().toLowerCase() }
          : proof.demo
            ? { provider: "demo" as const }
            : {}),
    });
    await logEvent({ type: "token_paid", meta: { code: p.code, kind: p.kind, amountUsd: p.amountUsd, provider: proof.razorpay ? "razorpay" : proof.testUpi !== undefined ? "test_upi" : proof.sessionId ? "stripe" : "demo", refund: outcome.refund } });
    return { ok: true as const, data: { outcome: outcome.text } };
  });
}

async function apply(p: Payment, r: Reservation): Promise<{ text: string; refund: boolean }> {
  const refund = async (why: string) => {
    await updateReservation(r.id, { refundDueUsd: (r.refundDueUsd ?? 0) + p.amountUsd });
    return { text: `${why} Your token will be refunded.`, refund: true };
  };

  if (p.kind === "booking") {
    if (r.status !== "pending_payment") return refund("This booking was already closed.");
    // If the hold ran out, the table may have gone to someone else: check again.
    const expired = !r.holdUntil || r.holdUntil < new Date().toISOString();
    let table = { id: r.table, room: r.tableRoom };
    if (expired) {
      const t = pickTable(await floorOn(r.date, r.id), r.time, r.partySize, r.table);
      if (!t) {
        await updateReservation(r.id, { status: "cancelled" });
        return refund("Sorry, the hold expired and that time filled up.");
      }
      table = { id: t.id, room: t.room };
    }
    const updated = await updateReservation(r.id, {
      status: "confirmed",
      holdUntil: undefined,
      table: table.id,
      tableRoom: table.room,
      paidUsd: (r.paidUsd ?? 0) + p.amountUsd,
      foodDepositUsd: (r.foodDepositUsd ?? 0) + (p.foodDepositUsd ?? 0),
    });
    if (updated?.email) void sendConfirmationEmail(updated).catch((e) => console.error("email failed", e));
    return { text: `You're booked: table ${table.id}. The token is credited to your bill.`, refund: false };
  }

  if (r.status !== "confirmed" || !p.change) return refund("This booking can't be changed any more.");
  const applied = await applyChange(r, p.change, p.amountUsd, p.foodDepositUsd ?? 0);
  if (!applied.ok) return refund(applied.error);
  return { text: `Your booking is updated: table ${applied.data.table}. The token is credited to your bill.`, refund: false };
}
