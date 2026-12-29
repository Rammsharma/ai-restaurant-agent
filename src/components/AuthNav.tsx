"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase/client";

/** "Log in" or the customer's account link. Renders nothing when accounts are off. */
export default function AuthNav({ variant = "header" }: { variant?: "header" | "row" }) {
  const [state, setState] = useState<"loading" | "out" | "in">("loading");
  const [initial, setInitial] = useState("");

  useEffect(() => {
    const supabase = browserSupabase();
    if (!supabase) return;
    const apply = (user: { email?: string; user_metadata?: { full_name?: string } } | null) => {
      setState(user ? "in" : "out");
      setInitial((user?.user_metadata?.full_name || user?.email || "").trim().charAt(0).toUpperCase());
    };
    void supabase.auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, session) => apply(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (state === "loading") return null;

  if (variant === "row") {
    return (
      <Link href={state === "in" ? "/account" : "/login"} className="shrink-0 rounded-full px-3 py-1.5 text-muted transition hover:text-fg">
        {state === "in" ? "Account" : "Log in"}
      </Link>
    );
  }
  return state === "in" ? (
    <Link
      href="/account"
      aria-label="My account"
      title="My account"
      className="hidden h-10 w-10 items-center justify-center rounded-full border border-gold/60 bg-surface-2 font-display text-lg font-semibold text-gold transition hover:border-gold sm:flex"
    >
      {initial || "•"}
    </Link>
  ) : (
    <Link
      href="/login"
      className="hidden h-10 items-center rounded-full border border-line px-3.5 text-[12px] font-semibold tracking-[0.12em] text-fg uppercase transition hover:border-gold sm:flex"
    >
      Log in
    </Link>
  );
}
