"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { GENDERS, PASSWORD_RULES, fieldErrors, registerInput } from "@/lib/accounts";
import { safeNext } from "@/lib/nextPath";
import { browserSupabase } from "@/lib/supabase/client";
import { FieldError, authInput } from "./AuthShell";

const empty = { fullName: "", mobile: "", email: "", age: "", gender: "", password: "", confirmPassword: "" };

export default function RegisterForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [v, setV] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [sent, setSent] = useState(false);
  const supabase = browserSupabase();

  if (!supabase) return <p className="text-muted">Customer accounts aren&apos;t switched on for this demo. You can still <Link href="/reserve" className="text-gold underline">book a table</Link>.</p>;

  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setV({ ...v, [k]: e.target.value });
    if (errors[k]) setErrors({ ...errors, [k]: "" });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = registerInput.safeParse(v);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) });
      const d = (await res.json()) as { ok: boolean; error?: string; fields?: Record<string, string>; needsConfirmation?: boolean };
      if (!d.ok) {
        setErrors(d.fields ?? {});
        setError(d.error ?? "Couldn't create the account.");
        return;
      }
      if (d.needsConfirmation) {
        setSent(true);
        return;
      }
      // The server set the session cookies; let the browser client pick them up.
      window.location.assign(next);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div>
        <p className="font-display text-3xl font-medium">Check your inbox</p>
        <p className="mt-2 text-muted">We sent a confirmation link to <span className="font-semibold text-fg">{v.email}</span>. Open it, then log in.</p>
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase">Go to log in</Link>
      </div>
    );
  }

  const field = (k: keyof typeof empty) => ({ "aria-invalid": Boolean(errors[k]), "aria-describedby": errors[k] ? `${k}-err` : undefined });

  return (
    <form onSubmit={submit} noValidate>
      {params.get("reason") === "book" && <p className="mb-5 rounded-xl bg-surface-2 px-4 py-3 text-sm">Create an account to finish your booking. Your date, time and guests are saved.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium sm:col-span-2">
          Full name
          <input autoComplete="name" value={v.fullName} onChange={set("fullName")} className={`${authInput} mt-1`} {...field("fullName")} />
          <FieldError id="fullName-err" message={errors.fullName} />
        </label>
        <label className="text-sm font-medium">
          Mobile number
          <input type="tel" autoComplete="tel" placeholder="+91 98765 43210" value={v.mobile} onChange={set("mobile")} className={`${authInput} mt-1`} {...field("mobile")} />
          <FieldError id="mobile-err" message={errors.mobile} />
        </label>
        <label className="text-sm font-medium">
          Email
          <input type="email" autoComplete="email" value={v.email} onChange={set("email")} className={`${authInput} mt-1`} {...field("email")} />
          <FieldError id="email-err" message={errors.email} />
        </label>
        <label className="text-sm font-medium">
          Age
          <input type="number" inputMode="numeric" min={18} max={120} value={v.age} onChange={set("age")} className={`${authInput} mt-1`} {...field("age")} />
          <FieldError id="age-err" message={errors.age} />
        </label>
        <label className="text-sm font-medium">
          Gender
          <select value={v.gender} onChange={set("gender")} className={`${authInput} mt-1`} {...field("gender")}>
            <option value="">Choose…</option>
            {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
          <FieldError id="gender-err" message={errors.gender} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Password
          <div className="relative mt-1">
            <input type={show ? "text" : "password"} autoComplete="new-password" value={v.password} onChange={set("password")} className={`${authInput} pr-16`} {...field("password")} />
            <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-3 text-xs font-semibold text-muted uppercase hover:text-fg">{show ? "Hide" : "Show"}</button>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs" aria-label="Password rules">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(v.password);
              return (
                <li key={r.label} className={ok ? "text-emerald-700 dark:text-emerald-400" : "text-muted"}>
                  <span aria-hidden="true">{ok ? "✓" : "○"}</span> {r.label}
                  <span className="sr-only">{ok ? " (done)" : " (needed)"}</span>
                </li>
              );
            })}
          </ul>
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Confirm password
          <input type={show ? "text" : "password"} autoComplete="new-password" value={v.confirmPassword} onChange={set("confirmPassword")} className={`${authInput} mt-1`} {...field("confirmPassword")} />
          <FieldError id="confirmPassword-err" message={errors.confirmPassword} />
        </label>
      </div>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
      <button disabled={busy} className="mt-6 w-full rounded-full bg-primary py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase transition hover:opacity-90 disabled:opacity-40">
        {busy ? "Creating account…" : "Create account"}
      </button>
      <p className="mt-5 text-center text-sm text-muted">
        Already have an account? <Link href={`/login?next=${encodeURIComponent(next)}${params.get("reason") ? `&reason=${params.get("reason")}` : ""}`} className="font-semibold text-gold underline underline-offset-4">Log in</Link>
      </p>
    </form>
  );
}
