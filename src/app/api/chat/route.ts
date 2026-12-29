import { z } from "zod";
import { runAgent } from "@/lib/agent/run";
import type { Ctx } from "@/lib/reservations";
import { cleanSource, clientIp, json, rateLimited } from "@/lib/http";
import { logEvent } from "@/lib/store";
import { CURRENCIES } from "@/lib/currency";
import { adminSupabaseEnabled } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/supabase/server";

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(1500) }))
    .min(1)
    .max(40),
  sessionId: z.string().max(64).optional(),
  source: z.string().max(40).optional(),
  currency: z.enum(CURRENCIES.map((c) => c.code) as [string, ...string[]]).optional(),
});

export async function POST(req: Request) {
  if (rateLimited(`chat:${clientIp(req)}`, 30, 10 * 60_000)) {
    return json({ reply: "You're sending messages very quickly. Please wait a few minutes, or call us." }, 429);
  }

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const { messages, sessionId } = parsed.data;
  if (messages[messages.length - 1].role !== "user") return json({ error: "Last message must be from the user" }, 400);

  // A logged-in customer's chat bookings go into their account too; guests can still book.
  const me = adminSupabaseEnabled() ? await currentUser() : null;
  const ctx: Ctx = { channel: "chat", source: cleanSource(parsed.data.source), sessionId, currency: parsed.data.currency as Ctx["currency"], customerId: me?.user.id };
  const userTurns = messages.filter((m) => m.role === "user").length;
  if (userTurns === 1) {
    await logEvent({ type: "chat_started", sessionId, source: ctx.source, channel: "chat", meta: { firstQuestion: messages[0].content.slice(0, 140) } });
  }

  try {
    const result = await runAgent(messages, ctx);
    await logEvent({
      type: "chat_turn",
      sessionId,
      source: ctx.source,
      channel: "chat",
      meta: { tools: result.toolsUsed, latencyMs: result.latencyMs, booked: Boolean(result.reservation), handoff: Boolean(result.handoff) },
    });
    return json(result);
  } catch (err) {
    console.error("chat failed", err);
    await logEvent({ type: "chat_error", sessionId, source: ctx.source, channel: "chat" });
    const quota = String(err).includes("429") || String(err).toLowerCase().includes("quota");
    return json(
      {
        reply: quota
          ? "Our assistant is very busy right now. Please try again in a minute, or book on the Reserve page."
          : "Sorry, something went wrong on our side. Please try again, or book on the Reserve page.",
        toolsUsed: [],
        error: true,
      },
      200,
    );
  }
}
