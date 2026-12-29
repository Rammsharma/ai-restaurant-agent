import { z } from "zod";
import { adminAllowed, json } from "@/lib/http";
import { deleteTable, listTables, logEvent, reservationsBetween, saveTable } from "@/lib/store";
import { restaurantNow } from "@/lib/availability";

const table = z.object({
  id: z.string().trim().toUpperCase().regex(/^R\d{1,2} T\d{1,3}$/, 'Use the format "R1 T4".'),
  room: z.string().trim().min(2).max(60),
  seats: z.coerce.number().int().min(1).max(20),
  active: z.boolean().default(true),
});

export async function GET(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  return json({ tables: await listTables() });
}

/** Add a table or update one (same id). */
export async function PUT(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const parsed = table.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.issues[0]?.message ?? "Invalid table" }, 400);
  await saveTable(parsed.data);
  await logEvent({ type: "table_saved", meta: { id: parsed.data.id, seats: parsed.data.seats, active: parsed.data.active } });
  return json({ ok: true, tables: await listTables() });
}

/** Remove a table, unless upcoming bookings still hold it (deactivate it instead). */
export async function DELETE(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const id = new URL(req.url).searchParams.get("id")?.toUpperCase() ?? "";
  const today = restaurantNow().date;
  const held = (await reservationsBetween(today, "9999-12-31")).some((r) => r.table === id && r.status === "confirmed");
  if (held) return json({ error: `${id} has upcoming bookings. Mark it inactive instead, or move those bookings first.` }, 409);
  await deleteTable(id);
  await logEvent({ type: "table_deleted", meta: { id } });
  return json({ ok: true, tables: await listTables() });
}
