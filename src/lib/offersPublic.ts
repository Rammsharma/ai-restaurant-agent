import type { Offer } from "./restaurant";

/** What the public site gets about an offer (no usage limits or internal fields). */
export type PublicOffer = Omit<Offer, "coupon"> & { coupon?: { code: string; label: string; newCustomersOnly: boolean; minGuests?: number } };

export function publicOffer(o: Offer): PublicOffer {
  const { coupon, ...rest } = o;
  return {
    ...rest,
    coupon: coupon && {
      code: coupon.code,
      label: coupon.percentOff ? `${coupon.percentOff}% off your bill` : `$${coupon.amountOffUsd} off your bill`,
      newCustomersOnly: coupon.newCustomersOnly,
      minGuests: coupon.minGuests,
    },
  };
}
