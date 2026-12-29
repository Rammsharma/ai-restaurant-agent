import { customerCode, type Profile } from "@/lib/accounts";
import { adminAllowed, json } from "@/lib/http";
import { publicView } from "@/lib/reservations";
import { fromRow, type BookingRow } from "@/lib/storeSupabase";
import { adminSupabase, adminSupabaseEnabled } from "@/lib/supabase/admin";

// Owner dashboard: registered customers with their booking history.
// Runs on the server with the service role key, behind the admin password.
export async function GET(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  if (!adminSupabaseEnabled()) return json({ enabled: false, customers: [] });

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  const db = adminSupabase();
  let query = db.from("profiles").select("*").order("created_at", { ascending: false }).limit(200);
  if (q) {
    // Search by name, email, mobile, the UUID, or the short customer ID (CUS-XXXXXXXX).
    const safe = q.replace(/[%_\\,()"']/g, "");
    const idPart = safe.replace(/^CUS-/i, "").toLowerCase();
    const ors = [`full_name.ilike.%${safe}%`, `email.ilike.%${safe}%`, `mobile_number.ilike.%${safe.replace(/[^\d+]/g, "") || safe}%`];
    if (/^[0-9a-f-]{8,36}$/.test(idPart)) {
      // uuid columns can't be ILIKE'd; match on the prefix range instead.
      const hex = idPart.replace(/-/g, "").padEnd(32, "0");
      const hexHi = idPart.replace(/-/g, "").padEnd(32, "f");
      const uuid = (h: string) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
      ors.push(`and(id.gte.${uuid(hex)},id.lte.${uuid(hexHi)})`);
    }
    query = query.or(ors.join(","));
  }
  const { data: profiles, error } = await query;
  if (error) return json({ error: "Couldn't load customers" }, 500);

  const ids = (profiles as Profile[]).map((p) => p.id);
  const { data: rows, error: bErr } = ids.length
    ? await db.from("bookings").select("*").in("customer_id", ids).order("booking_date", { ascending: false }).order("booking_time", { ascending: false })
    : { data: [], error: null };
  if (bErr) return json({ error: "Couldn't load bookings" }, 500);

  const byCustomer = new Map<string, ReturnType<typeof view>[]>();
  const view = (b: BookingRow) => {
    const r = fromRow(b);
    return { id: r.id, ...publicView(r), phone: r.phone, channel: r.channel, createdAt: r.createdAt };
  };
  for (const b of rows as BookingRow[]) {
    const list = byCustomer.get(b.customer_id!) ?? [];
    list.push(view(b));
    byCustomer.set(b.customer_id!, list);
  }

  const customers = (profiles as Profile[]).map((p) => {
    const bookings = byCustomer.get(p.id) ?? [];
    const kept = bookings.filter((b) => b.status !== "cancelled");
    return {
      ...p,
      customerCode: customerCode(p.id),
      bookings,
      bookingCount: bookings.length,
      // A returning customer has more than one booking that wasn't cancelled.
      returning: kept.length > 1,
      lastBooking: bookings[0] ? `${bookings[0].date} ${bookings[0].time}` : null,
    };
  });
  return json({ enabled: true, customers, total: customers.length, returning: customers.filter((c) => c.returning).length });
}
