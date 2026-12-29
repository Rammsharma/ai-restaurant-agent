import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile } from "./accounts";
import { adminSupabase, adminSupabaseEnabled } from "./supabase/admin";

/**
 * Which of these details already belong to another account. Checked before sign-up so
 * the visitor gets a clear message (the unique indexes are the final guard).
 * Mobile numbers match on their last 10 digits, so "+91 98…" and "98…" are the same.
 */
export async function takenBy(email: string, mobile: string, excludeId?: string): Promise<{ email: boolean; mobile: boolean }> {
  if (!adminSupabaseEnabled()) return { email: false, mobile: false };
  const db = adminSupabase();
  const last10 = mobile.replace(/\D/g, "").slice(-10);
  const [byEmail, byMobile] = await Promise.all([
    db.from("profiles").select("id").ilike("email", email.replace(/[%_\\]/g, "\\$&")).limit(2),
    db.from("profiles").select("id").like("mobile_number", `%${last10}`).limit(2),
  ]);
  if (byEmail.error || byMobile.error) throw new Error("Couldn't check existing accounts");
  const other = (rows: { id: string }[]) => rows.some((r) => r.id !== excludeId);
  return { email: other(byEmail.data), mobile: other(byMobile.data) };
}

/** The signed-in customer's profile, read through RLS with their own session. */
export async function ownProfile(supabase: SupabaseClient, id: string): Promise<Profile | null> {
  const { data } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  return (data as Profile | null) ?? null;
}
