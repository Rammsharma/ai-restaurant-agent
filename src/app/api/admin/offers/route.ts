import { z } from "zod";
import { normalizeCode } from "@/lib/coupons";
import { adminAllowed, json } from "@/lib/http";
import {
  couponsReady,
  deleteOffer,
  listOffers,
  reservationsWithCoupon,
  saveOffer,
} from "@/lib/store";
import { MissingMigrationError } from "@/lib/storeSupabase";

const NEEDS_MIGRATION =
  "Offers can't be saved yet: the database is missing the offers table. Run supabase/migrations/20261230000000_offers_and_coupons.sql in the Supabase SQL Editor, then try again.";

/** Turns "table not found" into a clear message instead of a bare 500. */
async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof MissingMigrationError)
      return json({ error: NEEDS_MIGRATION, needsMigration: true }, 503);
    console.error("[admin/offers]", e);
    return json(
      { error: "Something went wrong saving offers. Please try again." },
      500,
    );
  }
}

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .or(z.literal("").transform(() => undefined));
const image = z
  .string()
  .trim()
  .refine(
    (v) =>
      /^\/images\/[a-z0-9-]+\.(jpg|png|webp)$/.test(v) ||
      /^https:\/\/[^\s"'<>]+$/.test(v),
    "Pick a photo, or paste an https:// image link.",
  );

const offerInput = z
  .object({
    id: z
      .string()
      .trim()
      .regex(
        /^[a-z0-9-]{2,60}$/,
        "Use lowercase letters, numbers and dashes for the ID.",
      ),
    title: z.string().trim().min(3, "Add a title.").max(80),
    when: z.string().trim().min(2, "Say when it runs.").max(80),
    detail: z.string().trim().min(10, "Add a short description.").max(400),
    banner: z
      .string()
      .trim()
      .min(5, "Add a line for the announcement bar.")
      .max(140),
    badge: z.string().trim().max(30).optional(),
    image,
    startsOn: date,
    endsOn: date,
    active: z.boolean(),
    showOnHome: z.boolean(),
    theme: z.enum(["gold", "ember", "olive", "night"]),
    sort: z.coerce.number().int().min(0).max(999),
    coupon: z
      .object({
        code: z
          .string()
          .transform(normalizeCode)
          .refine(
            (c) => /^[A-Z0-9]{3,20}$/.test(c),
            "Codes are 3 to 20 letters or numbers, like NEW10.",
          ),
        percentOff: z.coerce.number().int().min(1).max(100).optional(),
        amountOffUsd: z.coerce.number().min(1).max(1000).optional(),
        newCustomersOnly: z.boolean(),
        minGuests: z.coerce.number().int().min(1).max(50).optional(),
        maxUses: z.coerce.number().int().min(1).max(100000).optional(),
      })
      .refine(
        (c) => Boolean(c.percentOff) !== Boolean(c.amountOffUsd),
        "Give either a % off or a $ amount off.",
      )
      .optional(),
  })
  .refine((o) => !o.startsOn || !o.endsOn || o.startsOn <= o.endsOn, {
    message: "The end date is before the start date.",
    path: ["endsOn"],
  });

export async function GET(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  return guard(async () => {
    const offers = await listOffers();
    const ready = await couponsReady();
    // How many times each code was used on bookings that weren't cancelled.
    const withUses = await Promise.all(
      offers.map(async (o) => ({
        ...o,
        uses:
          o.coupon && ready
            ? (
                await reservationsWithCoupon(normalizeCode(o.coupon.code))
              ).filter((r) => r.status !== "cancelled").length
            : 0,
      })),
    );
    return json({
      offers: withUses,
      ...(ready ? {} : { error: NEEDS_MIGRATION, needsMigration: true }),
    });
  });
}

export async function PUT(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const parsed = offerInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return json(
      {
        error: i?.message ?? "Check the offer details.",
        field: i?.path.join("."),
      },
      422,
    );
  }
  const o = parsed.data;
  return guard(async () => {
    if (!(await couponsReady()))
      return json({ error: NEEDS_MIGRATION, needsMigration: true }, 503);
    // One live offer per code, so a guest's code always means one thing.
    if (o.coupon) {
      const clash = (await listOffers()).find(
        (x) =>
          x.id !== o.id &&
          x.coupon &&
          normalizeCode(x.coupon.code) === o.coupon!.code,
      );
      if (clash)
        return json(
          {
            error: `The code ${o.coupon.code} is already used by "${clash.title}".`,
            field: "coupon.code",
          },
          409,
        );
    }
    await saveOffer({ ...o, badge: o.badge || undefined });
    return json({ ok: true, offers: await listOffers() });
  });
}

export async function DELETE(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!id) return json({ error: "Missing id" }, 400);
  return guard(async () => {
    await deleteOffer(id);
    return json({ ok: true, offers: await listOffers() });
  });
}
