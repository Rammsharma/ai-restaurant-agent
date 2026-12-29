import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, accountsEnabled } from "@/lib/supabase/config";

// Keeps the customer's Supabase session fresh: an expired access token is refreshed
// here and the new cookies go back to the browser.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!accountsEnabled()) return response;
  // Only visitors who have a session need the refresh.
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|images/|favicon.ico|robots.txt|sitemap.xml|llms.txt).*)"],
};
