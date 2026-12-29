import { z } from "zod";
import { availability, checkDate } from "@/lib/availability";
import { cancelReservation, findOwnReservation, modifyReservation, publicView } from "@/lib/reservations";
import { DEPOSIT_RULES } from "@/lib/restaurant";
import { findPendingPayment } from "@/lib/store";
import { clientIp, json, rateLimited } from "@/lib/http";

// Self-service: guests look up, change, add food to, or cancel a booking with its code
// and the last 4 digits of their phone. Tokens are worked out on the server.
const body = z.object({
  code: z.string().trim().max(20),
  phone_last4: z.string().trim().max(20),
  action: z.enum(["lookup", "availability", "preview", "change", "cancel"]),
  date: z.string().optional(),
  partySize: z.coerce.number().int().min(1).max(50).optional(),
  change: z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
      partySize: z.coerce.number().int().min(1).optional(),
      preorder: z.array(z.object({ id: z.string().max(60), qty: z.coerce.number().int().min(1) })).max(30).optional(),
      notes: z.string().trim().max(300).optional(),
      occasion: z.string().trim().max(60).optional(),
    })
    .optional(),
});

const ctx = { channel: "form" as const, source: "Manage booking" };

export async function POST(req: Request) {
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Invalid request" }, 400);
  const b = parsed.data;
  // Lookups are limited hard so codes can't be guessed; previews and slot checks less so.
  const heavy = b.action === "lookup" || b.action === "change" || b.action === "cancel";
  if (rateLimited(`manage:${heavy ? "h" : "l"}:${clientIp(req)}`, heavy ? 20 : 120, 10 * 60_000)) {
    return json({ ok: false, error: "Too many attempts. Please try again later." }, 429);
  }

  const found = await findOwnReservation(b.code, b.phone_last4);
  if (!found.ok) return json(found, 404);

  switch (b.action) {
    case "lookup": {
      // A booking still waiting for its token links back to the payment page.
      const pending = found.data.status === "pending_payment" ? await findPendingPayment(found.data.id) : null;
      return json({
        ok: true,
        data: publicView(found.data),
        pendingPayment: pending ? { payPath: `/pay?id=${pending.id}`, amountUsd: pending.amountUsd, holdUntil: found.data.holdUntil } : null,
        rules: { changeFeeUsd: DEPOSIT_RULES.changeFeeUsd, preorderPercent: DEPOSIT_RULES.preorderPercent, preorderMinUsd: DEPOSIT_RULES.preorderMinUsd, refundHoursBefore: DEPOSIT_RULES.refundHoursBefore },
      });
    }
    case "availability": {
      const date = b.date ?? found.data.date;
      const d = checkDate(date);
      if (!d.ok) return json({ ok: true, slots: [], allSlots: [], reason: d.reason });
      // The guest's own booking doesn't count against them when moving it.
      return json({ ok: true, ...(await availability(date, b.partySize ?? found.data.partySize, found.data.id)) });
    }
    case "preview":
    case "change": {
      const res = await modifyReservation(b.code, b.phone_last4, b.change ?? {}, ctx, { preview: b.action === "preview" });
      return json(res, res.ok ? 200 : 422);
    }
    case "cancel": {
      const res = await cancelReservation(b.code, b.phone_last4, ctx);
      return json(res, res.ok ? 200 : 422);
    }
  }
}
