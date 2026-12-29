import { z } from "zod";
import { cleanSource, clientIp, json, rateLimited } from "@/lib/http";
import { logEvent } from "@/lib/store";

const body = z.object({
  type: z.enum(["page_view", "chat_opened", "reserve_click", "call_click", "directions_click", "menu_view", "currency_change", "gallery_view", "event_inquiry_click", "diet_filter"]),
  sessionId: z.string().max(64).optional(),
  source: z.string().max(40).optional(),
  medium: z.string().max(20).optional(),
  path: z.string().max(200).optional(),
});

export async function POST(req: Request) {
  if (rateLimited(`track:${clientIp(req)}`, 120, 10 * 60_000)) return new Response(null, { status: 204 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid event" }, 400);
  const { type, sessionId, source, medium, path } = parsed.data;
  await logEvent({ type, sessionId, source: cleanSource(source), meta: { path, medium } });
  return new Response(null, { status: 204 });
}
