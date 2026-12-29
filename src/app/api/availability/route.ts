import type { NextRequest } from "next/server";
import { availability } from "@/lib/availability";
import { RESERVATION_RULES } from "@/lib/restaurant";
import { json } from "@/lib/http";

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get("date") ?? "";
  const party = Number(req.nextUrl.searchParams.get("party") ?? "2");
  if (!Number.isInteger(party) || party < 1) return json({ error: "Invalid party size" }, 400);
  if (party > RESERVATION_RULES.maxPartyOnline) {
    return json({ date, partySize: party, open: false, slots: [], reason: `For ${party} or more guests, please call us so our events team can arrange it.` });
  }
  return json(await availability(date, party));
}
