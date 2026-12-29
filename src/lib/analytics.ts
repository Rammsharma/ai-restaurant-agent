import "server-only";
import { isAiSource } from "./attribution";
import { addDays, restaurantNow } from "./availability";
import { eventsSince, listHandoffs, reservationsBetween, storageMode } from "./store";

export async function overview(days = 30) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const events = await eventsSince(since);
  const today = restaurantNow().date;

  const sessions = new Set<string>();
  const aiSessions = new Set<string>();
  const bySource = new Map<string, { source: string; ai: boolean; sessions: Set<string>; chats: number; reservations: number }>();
  const row = (source: string) => {
    if (!bySource.has(source)) bySource.set(source, { source, ai: isAiSource(source), sessions: new Set(), chats: 0, reservations: 0 });
    return bySource.get(source)!;
  };

  const tools = new Map<string, number>();
  const daily = new Map<string, { visits: Set<string>; chats: number; reservations: number }>();
  const dayRow = (iso: string) => {
    const d = iso.slice(0, 10);
    if (!daily.has(d)) daily.set(d, { visits: new Set(), chats: 0, reservations: 0 });
    return daily.get(d)!;
  };

  let chats = 0, chatTurns = 0, latencySum = 0, chatBookings = 0, formBookings = 0, aiBookings = 0, handoffs = 0, cancellations = 0, errors = 0;
  const chatSessionsWithHandoff = new Set<string>();
  const chatSessions = new Set<string>();
  const questions: { q: string; source: string; at: string }[] = [];

  for (const e of events) {
    const source = e.source ?? "Direct";
    const sid = e.sessionId ?? e.id;
    switch (e.type) {
      case "page_view":
        sessions.add(sid);
        row(source).sessions.add(sid);
        if (isAiSource(source)) aiSessions.add(sid);
        dayRow(e.createdAt).visits.add(sid);
        break;
      case "chat_started":
        chats++;
        chatSessions.add(sid);
        row(source).chats++;
        dayRow(e.createdAt).chats++;
        if (typeof e.meta?.firstQuestion === "string") questions.push({ q: e.meta.firstQuestion, source, at: e.createdAt });
        break;
      case "chat_turn":
        chatTurns++;
        latencySum += Number(e.meta?.latencyMs ?? 0);
        for (const t of (e.meta?.tools as string[] | undefined) ?? []) tools.set(t, (tools.get(t) ?? 0) + 1);
        break;
      case "reservation_created":
        row(source).reservations++;
        dayRow(e.createdAt).reservations++;
        if (e.channel === "chat") chatBookings++;
        else formBookings++;
        if (isAiSource(source)) aiBookings++;
        break;
      case "reservation_cancelled":
        cancellations++;
        break;
      case "handoff_created":
        handoffs++;
        if (e.sessionId) chatSessionsWithHandoff.add(e.sessionId);
        break;
      case "chat_error":
        errors++;
        break;
    }
  }

  const reservations = chatBookings + formBookings;
  const series = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 86_400_000).toISOString().slice(0, 10);
    const r = daily.get(d);
    return { date: d, visits: r?.visits.size ?? 0, chats: r?.chats ?? 0, reservations: r?.reservations ?? 0 };
  });

  const upcoming = await reservationsBetween(today, addDays(today, 14));
  const allHandoffs = await listHandoffs();

  return {
    rangeDays: days,
    storage: storageMode(),
    aiEnabled: Boolean(process.env.GEMINI_API_KEY),
    totals: {
      visits: sessions.size,
      aiVisits: aiSessions.size,
      chats,
      reservations,
      chatBookings,
      formBookings,
      aiBookings,
      cancellations,
      handoffs,
      errors,
      conversionRate: sessions.size ? reservations / sessions.size : 0,
      chatToBookingRate: chats ? chatBookings / chats : 0,
      automationRate: chatSessions.size ? 1 - chatSessionsWithHandoff.size / chatSessions.size : 0,
      avgLatencyMs: chatTurns ? Math.round(latencySum / chatTurns) : 0,
    },
    bySource: [...bySource.values()]
      .map((r) => ({ source: r.source, ai: r.ai, visits: r.sessions.size, chats: r.chats, reservations: r.reservations }))
      .sort((a, b) => b.visits - a.visits || b.reservations - a.reservations),
    series,
    tools: [...tools.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    recentQuestions: questions.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 10),
    upcoming: upcoming.map((r) => ({
      id: r.id, code: r.code, name: r.name, phone: r.phone, email: r.email, date: r.date, time: r.time,
      partySize: r.partySize, table: r.table, paidUsd: r.paidUsd ?? 0, refundDueUsd: r.refundDueUsd ?? 0,
      preorder: (r.preorder ?? []).map((l) => `${l.qty} × ${l.name}`), occasion: r.occasion, notes: r.notes, status: r.status, channel: r.channel, source: r.source,
      coupon: r.coupon ? { code: r.coupon.code, off: r.coupon.percentOff ? `${r.coupon.percentOff}%` : `$${r.coupon.amountOffUsd ?? 0}` } : undefined,
    })),
    handoffs: allHandoffs.slice(0, 30),
  };
}

export type Overview = Awaited<ReturnType<typeof overview>>;
