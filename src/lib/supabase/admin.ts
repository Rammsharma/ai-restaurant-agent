import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";

// The service role key bypasses Row Level Security. It is read only on the server
// (this file imports "server-only") and never sent to the browser.
const g = globalThis as unknown as { __supabaseAdmin?: SupabaseClient };

export const adminSupabaseEnabled = () => Boolean(SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export function adminSupabase(): SupabaseClient {
  if (!adminSupabaseEnabled()) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  g.__supabaseAdmin ??= createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return g.__supabaseAdmin;
}
