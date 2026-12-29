import { z } from "zod";
import { addDays, isValidDate, restaurantNow } from "@/lib/availability";
import { cleanSource, clientIp, json, rateLimited } from "@/lib/http";
import { insertHandoff, logEvent, newId } from "@/lib/store";

// Rooftop / private event enquiries. They land in the owner dashboard as a handoff
// for the events team (big parties aren't auto-booked).
const input = z.object({
  space: z.enum(["rooftop", "olive-room"]),
  eventType: z.enum(["birthday", "anniversary", "engagement", "corporate", "other"]),
  packageId: z.string().max(40).optional(),
  date: z.string().refine(isValidDate, "Please choose a valid date."),
  guests: z.coerce.number().int().min(2, "At least 2 guests.").max(150, "For more than 150 guests, please call us."),
  name: z.string().trim().min(2, "Please share your name.").max(80),
  phone: z.string().trim().refine((p) => p.replace(/\D/g, "").length >= 10, "Please share a valid phone number."),
  email: z.string().trim().email("Please check the email address.").max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(600).optional(),
  sessionId: z.string().max(64).optional(),
  source: z.string().max(40).optional(),
});

export async function POST(req: Request) {
  if (rateLimited(`event:${clientIp(req)}`, 5, 10 * 60_000)) return json({ ok: false, error: "Too many requests. Please try again later or call us." }, 429);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: parsed.error.issues[0]?.message ?? "Some details are missing." }, 422);
  const e = parsed.data;

  const today = restaurantNow().date;
  if (e.date < addDays(today, 2) || e.date > addDays(today, 365)) {
    return json({ ok: false, error: "Private events need at least 2 days' notice and can be booked up to a year ahead." }, 422);
  }

  const space = e.space === "rooftop" ? "Rooftop" : "Olive Room";
  const summary = `${space} enquiry: ${e.eventType}${e.packageId ? ` (${e.packageId} package)` : ""}, ${e.guests} guests on ${e.date}.${e.notes ? ` Notes: ${e.notes}` : ""}`;
  await insertHandoff({
    id: newId(),
    reason: "private_event",
    summary,
    name: e.name,
    contact: [e.phone, e.email].filter(Boolean).join(" · "),
    channel: "form",
    sessionId: e.sessionId,
    status: "open",
    createdAt: new Date().toISOString(),
  });
  await logEvent({ type: "handoff_created", sessionId: e.sessionId, source: cleanSource(e.source), channel: "form", meta: { reason: "private_event", space: e.space, guests: e.guests } });
  return json({ ok: true }, 201);
}
