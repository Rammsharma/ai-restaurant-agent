import { fieldErrors, profileInput } from "@/lib/accounts";
import { ownProfile, takenBy } from "@/lib/accountsServer";
import { clientIp, json, rateLimited, siteOrigin } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

// Edits the signed-in customer's own profile. The update runs with their session, so
// RLS limits it to their row, and a trigger stops id/role/email from being changed here.
// A new email goes through Supabase Auth (confirmation link); the trigger then syncs it.
export async function PUT(req: Request) {
  const me = await currentUser();
  if (!me) return json({ ok: false, error: "Please log in again." }, 401);
  if (rateLimited(`profile:${clientIp(req)}`, 20, 10 * 60_000)) return json({ ok: false, error: "Too many changes. Please wait a few minutes." }, 429);

  const parsed = profileInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error.issues) }, 422);
  const v = parsed.data;

  const taken = await takenBy(v.email, v.mobile, me.user.id).catch(() => null);
  if (taken?.mobile) return json({ ok: false, error: "That mobile number belongs to another account.", fields: { mobile: "Already registered to another account." } }, 409);
  if (taken?.email) return json({ ok: false, error: "That email belongs to another account.", fields: { email: "Already registered to another account." } }, 409);

  const { error } = await me.supabase
    .from("profiles")
    .update({ full_name: v.fullName, mobile_number: v.mobile, age: v.age, gender: v.gender })
    .eq("id", me.user.id);
  if (error) {
    const dup = error.code === "23505";
    return json({ ok: false, error: dup ? "That mobile number belongs to another account." : "Couldn't save your profile. Please try again." }, dup ? 409 : 500);
  }

  let emailNote: string | null = null;
  if (v.email !== (me.user.email ?? "").toLowerCase()) {
    const { data, error: emailError } = await me.supabase.auth.updateUser({ email: v.email }, { emailRedirectTo: `${siteOrigin(req)}/account` });
    if (emailError) return json({ ok: false, error: emailError.message, fields: { email: emailError.message } }, 400);
    emailNote = data.user.new_email ? `We sent a confirmation link to ${v.email}. Your email changes once you confirm it.` : "Email updated.";
  }
  return json({ ok: true, profile: await ownProfile(me.supabase, me.user.id), emailNote });
}
