import { z } from "zod";
import { checkCoupon } from "@/lib/coupons";
import { clientIp, json, rateLimited } from "@/lib/http";
import { adminSupabaseEnabled } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/supabase/server";

const body = z.object({ code: z.string().trim().min(1).max(30), phone: z.string().max(30).optional(), partySize: z.coerce.number().int().min(1).max(50).optional() });

// Checks a promo code for the booking form's "Apply" button. The booking itself
// checks it again on the server, so this is only for a friendly answer.
export async function POST(req: Request) {
  if (rateLimited(`promo:${clientIp(req)}`, 30, 10 * 60_000)) return json({ ok: false, error: "Too many tries. Please wait a few minutes." }, 429);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Enter a promo code." }, 400);
  const me = adminSupabaseEnabled() ? await currentUser() : null;
  const res = await checkCoupon(parsed.data.code, { customerId: me?.user.id, phone: parsed.data.phone, partySize: parsed.data.partySize });
  return json(res.ok ? { ok: true, code: res.coupon.code, label: res.label, title: res.offer.title } : res, res.ok ? 200 : 422);
}
