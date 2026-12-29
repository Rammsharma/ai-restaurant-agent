import { adminAllowed, json } from "@/lib/http";
import { resolveHandoff } from "@/lib/store";

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/handoffs/[id]">) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const { id } = await ctx.params;
  await resolveHandoff(id);
  return json({ ok: true });
}
