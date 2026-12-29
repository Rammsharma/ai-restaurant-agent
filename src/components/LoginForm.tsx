"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { safeNext } from "@/lib/nextPath";
import { browserSupabase } from "@/lib/supabase/client";
import { authInput } from "./AuthShell";

export default function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const supabase = browserSupabase();

  if (!supabase) return <p className="text-muted">Customer accounts aren&apos;t switched on for this demo. You can still <Link href="/reserve" className="text-gold underline">book a table</Link> or ask Olive.</p>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase!.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) {
      setError(/confirm/i.test(error.message) ? "Please confirm your email first: open the link we sent you." : /invalid/i.test(error.message) ? "That email and password don't match. Please try again." : error.message);
      return;
    }
    // A full load, so no page kept from before login shows stale "logged out" state.
    window.location.assign(next);
  }

  return (
    <form onSubmit={submit} noValidate>
      {params.get("reason") === "book" && <p className="mb-5 rounded-xl bg-surface-2 px-4 py-3 text-sm">Log in to finish your booking. Your date, time and guests are saved.</p>}
      <label className="block text-sm font-medium">
        Email
        <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={`${authInput} mt-1`} />
      </label>
      <label className="mt-4 block text-sm font-medium">
        Password
        <div className="relative mt-1">
          <input type={show ? "text" : "password"} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${authInput} pr-16`} />
          <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-3 text-xs font-semibold text-muted uppercase hover:text-fg">{show ? "Hide" : "Show"}</button>
        </div>
      </label>
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
      <button disabled={busy || !email || !password} className="mt-6 w-full rounded-full bg-primary py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase transition hover:opacity-90 disabled:opacity-40">
        {busy ? "Logging in…" : "Log in"}
      </button>
      <p className="mt-5 text-center text-sm text-muted">
        New here? <Link href={`/register?next=${encodeURIComponent(next)}${params.get("reason") ? `&reason=${params.get("reason")}` : ""}`} className="font-semibold text-gold underline underline-offset-4">Create an account</Link>
      </p>
    </form>
  );
}
