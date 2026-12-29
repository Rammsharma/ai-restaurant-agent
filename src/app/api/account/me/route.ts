import { customerCode } from "@/lib/accounts";
import { ownProfile } from "@/lib/accountsServer";
import { json } from "@/lib/http";
import { accountsEnabled } from "@/lib/supabase/config";
import { currentUser } from "@/lib/supabase/server";

// Who is signed in, and their profile (for pre-filling the booking form).
export async function GET() {
  if (!accountsEnabled()) return json({ enabled: false, user: null });
  const me = await currentUser();
  if (!me) return json({ enabled: true, user: null });
  const profile = await ownProfile(me.supabase, me.user.id);
  return json({
    enabled: true,
    user: { id: me.user.id, email: me.user.email, pendingEmail: me.user.new_email ?? null },
    profile: profile && { ...profile, customerCode: customerCode(profile.id) },
  });
}
