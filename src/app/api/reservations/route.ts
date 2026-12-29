import { createReservation } from "@/lib/reservations";
import { cleanSource, clientIp, json, rateLimited } from "@/lib/http";
import { adminSupabaseEnabled } from "@/lib/supabase/admin";
import { accountsEnabled } from "@/lib/supabase/config";
import { currentUser } from "@/lib/supabase/server";

// Booking from the Reserve page form (the chat agent books through its own tool).
// With preview: true nothing is saved; the answer says what token (if any) is due.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return json({ ok: false, error: "Invalid request" }, 400);
  const { sessionId, source, preview, ...input } = body as Record<string, unknown>;

  const [key, limit] = preview === true ? [`quote:${clientIp(req)}`, 60] : [`book:${clientIp(req)}`, 10];
  if (rateLimited(key, limit, 10 * 60_000)) return json({ ok: false, error: "Too many attempts. Please try again later." }, 429);

  // With customer accounts on, website bookings belong to a logged-in customer.
  // (Checking prices with preview works without an account.)
  const me = accountsEnabled() && adminSupabaseEnabled() ? await currentUser() : null;
  if (accountsEnabled() && adminSupabaseEnabled() && !me && preview !== true) {
    return json({ ok: false, error: "Please log in or create an account to book.", needsLogin: true }, 401);
  }

  const result = await createReservation(
    input,
    {
      channel: "form",
      source: cleanSource(typeof source === "string" ? source : undefined),
      sessionId: typeof sessionId === "string" ? sessionId.slice(0, 64) : undefined,
      customerId: me?.user.id,
    },
    { preview: preview === true },
  );
  return json(result, result.ok ? (preview ? 200 : 201) : 422);
}
