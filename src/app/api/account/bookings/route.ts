import { z } from "zod";
import { clientIp, json, rateLimited } from "@/lib/http";
import { cancelCustomerReservation, publicView } from "@/lib/reservations";
import { fromRow, type BookingRow } from "@/lib/storeSupabase";
import { findPendingPayment } from "@/lib/store";
import { currentUser } from "@/lib/supabase/server";

// The signed-in customer's booking history. Read with their own session, so Row Level
// Security returns only their rows even if this code had a bug.
export async function GET() {
  const me = await currentUser();
  if (!me) return json({ ok: false, error: "Please log in." }, 401);
  const { data, error } = await me.supabase
    .from("bookings")
    .select("*")
    .order("booking_date", { ascending: false })
    .order("booking_time", { ascending: false })
    .limit(200);
  if (error) return json({ ok: false, error: "Couldn't load your bookings." }, 500);
  const rows = (data as BookingRow[]).map(fromRow);
  const bookings = await Promise.all(
    rows.map(async (r) => {
      const pending = r.status === "pending_payment" ? await findPendingPayment(r.id) : null;
      return { ...publicView(r), createdAt: r.createdAt, channel: r.channel, payPath: pending ? `/pay?id=${pending.id}` : null, phoneLast4: r.phone.replace(/\D/g, "").slice(-4) };
    }),
  );
  return json({ ok: true, bookings });
}

const action = z.object({ action: z.literal("cancel"), code: z.string().trim().min(4).max(20) });

export async function POST(req: Request) {
  const me = await currentUser();
  if (!me) return json({ ok: false, error: "Please log in." }, 401);
  if (rateLimited(`account:${clientIp(req)}`, 30, 10 * 60_000)) return json({ ok: false, error: "Too many attempts. Please wait a few minutes." }, 429);
  const parsed = action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Invalid request" }, 400);
  const res = await cancelCustomerReservation(me.user.id, parsed.data.code.toUpperCase(), { channel: "form", source: "Account" });
  return json(res, res.ok ? 200 : 422);
}
