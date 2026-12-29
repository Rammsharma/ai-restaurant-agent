import "server-only";
import { restaurantNow } from "./availability";
import { liveOffers, type Offer } from "./restaurant";
import { couponsReady, customerReservations, listOffers, reservationsByPhone, reservationsWithCoupon, type AppliedCoupon, type Reservation } from "./store";

export type CouponResult = { ok: true; coupon: AppliedCoupon; offer: Offer; label: string } | { ok: false; error: string };

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

/** "10% off your bill" / "$15 off your bill". */
export const couponLabel = (c: { percentOff?: number; amountOffUsd?: number }) =>
  c.percentOff ? `${c.percentOff}% off your bill` : `$${c.amountOffUsd} off your bill`;

/** The price after the discount (never below zero). */
export function discounted(amountUsd: number, c?: { percentOff?: number; amountOffUsd?: number }) {
  if (!c) return amountUsd;
  const off = c.percentOff ? (amountUsd * c.percentOff) / 100 : Math.min(amountUsd, c.amountOffUsd ?? 0);
  return Math.max(0, Math.round((amountUsd - off) * 100) / 100);
}

const kept = (r: Reservation) => r.status !== "cancelled";

/**
 * Checks a promo code for this guest. Rules: the offer is switched on and running
 * today, the party is big enough, the code has uses left, the guest hasn't used it
 * before (by account and by phone), and "new guests only" codes need a guest with
 * no earlier bookings.
 */
export async function checkCoupon(
  rawCode: string,
  who: { customerId?: string; phone?: string; partySize?: number; excludeId?: string },
): Promise<CouponResult> {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: "Enter a promo code." };
  if (!(await couponsReady())) return { ok: false, error: "Promo codes aren't switched on yet. You can still book without one." };
  const today = restaurantNow().date;
  const offer = liveOffers(await listOffers(), today).find((o) => o.coupon && normalizeCode(o.coupon.code) === code);
  if (!offer?.coupon) return { ok: false, error: `"${code}" isn't a valid promo code right now.` };
  const c = offer.coupon;

  if (c.minGuests && who.partySize && who.partySize < c.minGuests) return { ok: false, error: `${code} is for ${c.minGuests} or more guests.` };

  // The guest's earlier bookings, by account and by phone number.
  const byAccount = who.customerId ? await customerReservations(who.customerId) : [];
  const byPhone = who.phone && who.phone.replace(/[^0-9]/g, "").length >= 10 ? await reservationsByPhone(who.phone) : [];
  const mine = [...new Map([...byAccount, ...byPhone].map((r) => [r.id, r])).values()].filter((r) => kept(r) && r.id !== who.excludeId);

  if (mine.some((r) => r.coupon?.code === code)) return { ok: false, error: `You've already used ${code}. Each guest can use it once.` };
  if (c.newCustomersOnly && mine.length > 0) return { ok: false, error: `${code} is for first-time guests only.` };
  if (c.maxUses) {
    const used = (await reservationsWithCoupon(code)).filter(kept).length;
    if (used >= c.maxUses) return { ok: false, error: `${code} has been fully used. Watch for our next offer!` };
  }

  return {
    ok: true,
    offer,
    label: couponLabel(c),
    coupon: { code, offerId: offer.id, title: offer.title, percentOff: c.percentOff, amountOffUsd: c.amountOffUsd },
  };
}
