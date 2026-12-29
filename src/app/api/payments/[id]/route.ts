import { z } from "zod";
import { confirmPayment, paymentSummary, startCheckout } from "@/lib/payments";
import { clientIp, json, rateLimited, siteOrigin } from "@/lib/http";

export async function GET(_req: Request, ctx: RouteContext<"/api/payments/[id]">) {
  const { id } = await ctx.params;
  const summary = await paymentSummary(id);
  return summary ? json({ ok: true, data: summary }) : json({ ok: false, error: "Payment not found." }, 404);
}

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("checkout"), gateway: z.enum(["razorpay", "stripe"]) }),
  z.object({
    action: z.literal("confirm"),
    sessionId: z.string().max(200).optional(),
    razorpay: z.object({ orderId: z.string().max(100), paymentId: z.string().max(100), signature: z.string().max(200) }).optional(),
    testUpi: z.string().max(300).optional(),
    demo: z.boolean().optional(),
  }),
]);

export async function POST(req: Request, ctx: RouteContext<"/api/payments/[id]">) {
  if (rateLimited(`pay:${clientIp(req)}`, 30, 10 * 60_000)) return json({ ok: false, error: "Too many attempts. Please try again later." }, 429);
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Invalid request" }, 400);
  try {
    const b = parsed.data;
    const res = b.action === "checkout" ? await startCheckout(id, b.gateway, siteOrigin(req)) : await confirmPayment(id, b);
    return json(res, res.ok ? 200 : 422);
  } catch (e) {
    console.error("payment error", e);
    const busy = e instanceof Error && /429|too many/i.test(e.message);
    return json({ ok: false, error: busy ? "The payment service is busy. Please wait a few minutes and try again." : "The payment service didn't respond. Please try again." }, busy ? 503 : 502);
  }
}
