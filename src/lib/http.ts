import "server-only";
import { z } from "zod";

// Simple in-memory limiter. Per server instance, which is fine for a demo and
// protects the free Gemini quota from a single visitor hammering the chat.
const hits = new Map<string, number[]>();

export function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > limit;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}

export const contextSchema = z.object({
  sessionId: z.string().max(64).optional(),
  source: z.string().max(40).optional(),
});

export const cleanSource = (s?: string) => (s && s.trim() ? s.trim().slice(0, 40) : "Direct");

export function adminAllowed(req: Request): boolean {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return true; // demo mode: dashboard is open so clients can try it
  return req.headers.get("x-admin-password") === pw;
}

export const json = (data: unknown, status = 200) => Response.json(data, { status });

/** The site's public origin for links (payment return URLs). */
export function siteOrigin(req: Request): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || new URL(req.url).origin;
}
