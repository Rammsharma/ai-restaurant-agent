import { fieldErrors, registerInput } from "@/lib/accounts";
import { takenBy } from "@/lib/accountsServer";
import { clientIp, json, rateLimited, siteOrigin } from "@/lib/http";
import { serverSupabase } from "@/lib/supabase/server";

// Creates the account with Supabase Auth. The profile row is created by a database
// trigger from the details sent as user metadata, so it always uses the same UUID.
export async function POST(req: Request) {
  const supabase = await serverSupabase();
  if (!supabase) return json({ ok: false, error: "Accounts aren't set up on this site." }, 404);
  const parsed = registerInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ ok: false, error: "Please fix the highlighted fields.", fields: fieldErrors(parsed.error.issues) }, 422);
  const v = parsed.data;
  // Counted after validation, so fixing typos in the form doesn't lock anyone out.
  if (rateLimited(`register:${clientIp(req)}`, 8, 10 * 60_000)) return json({ ok: false, error: "Too many attempts. Please try again in a few minutes." }, 429);

  const taken = await takenBy(v.email, v.mobile).catch(() => null);
  if (taken?.email || taken?.mobile) {
    const fields: Record<string, string> = {};
    if (taken.email) fields.email = "An account with this email already exists. Log in instead.";
    if (taken.mobile) fields.mobile = "This mobile number is already registered to another account.";
    return json({ ok: false, error: "You may already have an account.", fields }, 409);
  }

  const { data, error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      data: { full_name: v.fullName, mobile_number: v.mobile, age: v.age, gender: v.gender },
      emailRedirectTo: `${siteOrigin(req)}/account`,
    },
  });
  if (error) {
    const msg = /already registered|exists/i.test(error.message)
      ? "An account with this email already exists. Log in instead."
      : /database error/i.test(error.message)
        ? "This email or mobile number is already registered."
        : error.message;
    return json({ ok: false, error: msg }, 400);
  }
  // With email confirmation on, Supabase returns no session until the link is clicked.
  // (It also hides whether the email existed, by returning a user with no identities.)
  if (data.user && data.user.identities?.length === 0) return json({ ok: false, error: "An account with this email already exists. Log in instead.", fields: { email: "Already registered." } }, 409);
  return json({ ok: true, needsConfirmation: !data.session }, 201);
}
