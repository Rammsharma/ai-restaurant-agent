import { z } from "zod";
import { adminAllowed, json } from "@/lib/http";
import { logEvent, updateReservation } from "@/lib/store";

const body = z.object({ status: z.enum(["confirmed", "cancelled", "seated", "no_show"]) });

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/reservations/[id]">) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const { id } = await ctx.params;
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid status" }, 400);
  const updated = await updateReservation(id, { status: parsed.data.status });
  if (!updated) return json({ error: "Not found" }, 404);
  if (parsed.data.status === "cancelled") await logEvent({ type: "reservation_cancelled", source: updated.source, channel: updated.channel, meta: { by: "staff" } });
  return json({ ok: true });
}
