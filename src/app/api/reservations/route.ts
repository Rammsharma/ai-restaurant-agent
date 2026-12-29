import { createReservation } from "@/lib/reservations";
import { cleanSource, clientIp, json, rateLimited } from "@/lib/http";

// Booking from the Reserve page form (the chat agent books through its own tool).
export async function POST(req: Request) {
  if (rateLimited(`book:${clientIp(req)}`, 10, 10 * 60_000)) return json({ ok: false, error: "Too many attempts. Please try again later." }, 429);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ ok: false, error: "Invalid request" }, 400);

  const { sessionId, source, ...input } = body as Record<string, unknown>;
  const result = await createReservation(input, {
    channel: "form",
    source: cleanSource(typeof source === "string" ? source : undefined),
    sessionId: typeof sessionId === "string" ? sessionId.slice(0, 64) : undefined,
  });
  return json(result, result.ok ? 201 : 422);
}
