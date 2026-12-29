import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL, accountsEnabled } from "./config";

/**
 * A Supabase client acting as the signed-in visitor (their cookie session), so Row
 * Level Security applies. Null when accounts are off.
 */
export async function serverSupabase(): Promise<SupabaseClient | null> {
  if (!accountsEnabled()) return null;
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** The signed-in user, verified with Supabase Auth (not just read from the cookie). */
export async function currentUser(): Promise<{ supabase: SupabaseClient; user: User } | null> {
  const supabase = await serverSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { supabase, user: data.user };
}
