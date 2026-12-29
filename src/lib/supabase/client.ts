"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, accountsEnabled } from "./config";

let client: SupabaseClient | null = null;

/** The browser client (anon key + the visitor's session). Null when accounts are off. */
export function browserSupabase(): SupabaseClient | null {
  if (!accountsEnabled()) return null;
  client ??= createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  return client;
}
