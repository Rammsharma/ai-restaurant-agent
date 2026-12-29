import { createReservation } from "@/lib/reservations";
import { cleanSource, clientIp, json, rateLimited } from "@/lib/http";

// Booking from the Reserve page form (the chat agent books through its own tool).
// With preview: true nothing is saved; the answer says what token (if any) is due.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ ok: false, error: "Invalid request" }, 400);
  const { sessionId, source, preview, ...input } = body as Record<string, unknown>;

  const [key, limit] = preview === true ? [`quote:${clientIp(req)}`, 60] : [`book:${clientIp(req)}`, 10];
  if (rateLimited(key, limit, 10 * 60_000)) return json({ ok: false, error: "Too many attempts. Please try again later." }, 429);

  const result = await createReservation(
    input,
    {
      channel: "form",
      source: cleanSource(typeof source === "string" ? source : undefined),
      sessionId: typeof sessionId === "string" ? sessionId.slice(0, 64) : undefined,
    },
    { preview: preview === true },
  );
  return json(result, result.ok ? (preview ? 200 : 201) : 422);
}
