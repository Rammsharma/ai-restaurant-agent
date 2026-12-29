import { overview } from "@/lib/analytics";
import { adminAllowed, json } from "@/lib/http";

export async function GET(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  return json(await overview(30));
}
