import { adminAllowed, json } from "@/lib/http";
import { salesReport } from "@/lib/sales";

export async function GET(req: Request) {
  if (!adminAllowed(req)) return json({ error: "Unauthorized" }, 401);
  const n = Number(new URL(req.url).searchParams.get("days"));
  const days = [7, 30, 90].includes(n) ? n : 30;
  return json(await salesReport(days));
}
