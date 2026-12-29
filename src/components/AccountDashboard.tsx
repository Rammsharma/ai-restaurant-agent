"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { GENDERS, fieldErrors, profileInput, type Profile } from "@/lib/accounts";
import { saveBooking } from "@/lib/myBookings";
import { alertPopup, confirmPopup, toast } from "@/lib/popup";
import { browserSupabase } from "@/lib/supabase/client";
import { FieldError, authInput } from "./AuthShell";
import { convertText, formatPrice } from "@/lib/currency";
import { useCurrency } from "@/lib/useCurrency";
import { Price, PriceText } from "./Price";

type Me = { enabled: boolean; user: { id: string; email?: string; pendingEmail: string | null } | null; profile?: (Profile & { customerCode: string }) | null };
interface Booking {
  code: string;
  dateLabel: string;
  date: string;
  time: string;
  timeLabel: string;
  partySize: number;
  table?: string;
  tableRoom?: string;
  occasion?: string;
  notes?: string;
  preorder: { id: string; name: string; qty: number; priceUsd: number }[];
  preorderTotalUsd: number;
  paidUsd: number;
  refundDueUsd: number;
  coupon?: { code: string; title: string; label: string };
  status: "pending_payment" | "confirmed" | "cancelled" | "seated" | "no_show";
  createdAt: string;
  channel: string;
  payPath: string | null;
  phoneLast4: string;
}

const FILTERS = ["All", "Upcoming", "Completed", "Cancelled"] as const;
type Filter = (typeof FILTERS)[number];

const STATUS: Record<Booking["status"], { label: string; cls: string }> = {
  pending_payment: { label: "Awaiting token", cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  confirmed: { label: "Confirmed", cls: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
  seated: { label: "Completed", cls: "bg-surface-2 text-fg" },
  cancelled: { label: "Cancelled", cls: "bg-red-500/10 text-red-700 dark:text-red-300" },
  no_show: { label: "No-show", cls: "bg-surface-2 text-muted" },
};

function todayIn(tz: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

const genderLabel = (g: string) => GENDERS.find((x) => x.value === g)?.label ?? g;

export default function AccountDashboard({ timezone }: { timezone: string }) {
  const router = useRouter();
  const currency = useCurrency();
  const [me, setMe] = useState<Me | null>(null);
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [filter, setFilter] = useState<Filter>("All");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [today, setToday] = useState("");

  const load = useCallback(async () => {
    const m = (await fetch("/api/account/me", { cache: "no-store" }).then((r) => r.json())) as Me;
    setMe(m);
    if (!m.user) return;
    const b = (await fetch("/api/account/bookings", { cache: "no-store" }).then((r) => r.json())) as { ok: boolean; bookings?: Booking[] };
    setBookings(b.bookings ?? []);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setToday(todayIn(timezone));
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load, timezone]);

  useEffect(() => {
    if (me?.enabled && !me.user) router.replace("/login?next=/account");
  }, [me, router]);

  async function logout() {
    await browserSupabase()?.auth.signOut();
    // A full load so pages kept from while logged in don't show stale data.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  async function cancel(b: Booking) {
    const refundNote = b.paidUsd > 0 ? " Tokens are refunded when you cancel at least 2 hours before." : "";
    const sure = await confirmPopup({ title: "Cancel this booking?", text: `${b.dateLabel} at ${b.timeLabel}, ${b.partySize} ${b.partySize === 1 ? "guest" : "guests"} (${b.code}).${refundNote}`, confirmText: "Yes, cancel it", danger: true });
    if (!sure) return;
    const d = (await fetch("/api/account/bookings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "cancel", code: b.code }) }).then((r) => r.json())) as {
      ok: boolean;
      error?: string;
      data?: { refundUsd: number };
    };
    if (d.ok) void alertPopup("success", "Booking cancelled", `${b.code} is cancelled.${d.data?.refundUsd ? ` A refund of ${formatPrice(d.data.refundUsd, currency)} is on its way.` : ""}`);
    else void alertPopup("error", "Couldn't cancel", convertText(d.error ?? "Please try again.", currency));
    void load();
  }

  function manage(b: Booking) {
    saveBooking(b.code, b.phoneLast4, `${b.dateLabel}, ${b.timeLabel}`);
    router.push(`/manage?code=${b.code}`);
  }

  if (!me || (me.user && !bookings)) return <div className="h-96 animate-pulse rounded-[28px] border border-line bg-surface" />;
  if (!me.enabled) return <p className="text-muted">Customer accounts aren&apos;t switched on for this demo.</p>;
  if (!me.user || !me.profile) return <p className="text-muted">Taking you to log in…</p>;

  const p = me.profile;
  const upcoming = (b: Booking) => (b.status === "confirmed" || b.status === "pending_payment") && b.date >= today;
  const completed = (b: Booking) => b.status === "seated" || (b.status === "confirmed" && b.date < today);
  const shown = (bookings ?? []).filter((b) =>
    filter === "All" ? true : filter === "Upcoming" ? upcoming(b) : filter === "Completed" ? completed(b) : b.status === "cancelled",
  );
  const count = (f: Filter) => (bookings ?? []).filter((b) => (f === "All" ? true : f === "Upcoming" ? upcoming(b) : f === "Completed" ? completed(b) : b.status === "cancelled")).length;

  return (
    <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
      {/* Profile */}
      <section id="profile" className="min-w-0 scroll-mt-28 self-start rounded-[28px] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-7">
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-gold/60 bg-surface-2 font-display text-2xl font-semibold text-gold">
            {p.full_name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-medium">{p.full_name}</p>
            <p className="text-xs text-muted">Member since {new Date(p.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</p>
          </div>
        </div>
        <div className="mt-5 rounded-xl border border-gold/40 bg-surface-2 px-4 py-2.5">
          <p className="text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Customer ID</p>
          <p className="font-mono text-lg font-semibold text-gold">{p.customerCode}</p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted" title={p.id}>{p.id}</p>
        </div>

        {editing ? (
          <ProfileForm
            profile={p}
            onCancel={() => setEditing(false)}
            onSaved={(note) => {
              setEditing(false);
              if (note) void alertPopup("info", "Confirm your new email", note);
              else void toast("success", "Profile saved");
              void load();
            }}
          />
        ) : (
          <>
            <dl className="mt-5 space-y-3 text-sm">
              {[
                ["Email", p.email],
                ["Mobile", p.mobile_number],
                ["Age", String(p.age)],
                ["Gender", genderLabel(p.gender)],
              ].map(([k, val]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-line/60 pb-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="truncate text-right font-medium">{val}</dd>
                </div>
              ))}
            </dl>
            {me.user.pendingEmail && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">Waiting for you to confirm {me.user.pendingEmail}.</p>}
            <div className="mt-6 flex gap-3">
              <button onClick={() => setEditing(true)} className="flex-1 rounded-full border border-line py-3 text-xs font-semibold tracking-[0.16em] uppercase transition hover:border-gold">
                Edit profile
              </button>
              <button onClick={logout} className="flex-1 rounded-full border border-line py-3 text-xs font-semibold tracking-[0.16em] text-muted uppercase transition hover:border-gold hover:text-fg">
                Log out
              </button>
            </div>
          </>
        )}
      </section>

      {/* Bookings */}
      <section id="bookings" className="min-w-0 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-medium">Your bookings</h2>
          <Link href="/reserve" className="rounded-full bg-primary px-5 py-2.5 text-xs font-semibold tracking-[0.16em] text-primary-fg uppercase transition hover:opacity-90">
            Book a table
          </Link>
        </div>
        <div role="tablist" aria-label="Filter bookings" className="mt-5 flex gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold tracking-[0.12em] uppercase transition ${filter === f ? "border-primary bg-primary text-primary-fg" : "border-line text-muted hover:border-gold hover:text-fg"}`}
            >
              {f} <span className="opacity-70">{count(f)}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <div className="mt-5 rounded-[24px] border border-dashed border-line px-6 py-12 text-center">
            <p className="font-display text-2xl">{filter === "All" ? "No bookings yet" : `No ${filter.toLowerCase()} bookings`}</p>
            <p className="mt-1 text-sm text-muted">Bookings you make while logged in, on the site or with Olive, show up here.</p>
          </div>
        ) : (
          <ul className="mt-5 space-y-3">
            {shown.map((b) => {
              const s = b.status === "confirmed" && b.date < today ? STATUS.seated : STATUS[b.status];
              const isOpen = open === b.code;
              const live = upcoming(b);
              return (
                <li key={b.code} className="rounded-[22px] border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-xl font-medium">{b.dateLabel} · {b.timeLabel}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {b.partySize} {b.partySize === 1 ? "guest" : "guests"} · <span className="font-mono">{b.code}</span>
                        {b.table && b.status !== "cancelled" && <> · Table {b.table}</>}
                      </p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.cls}`}>{s.label}</span>
                  </div>
                  {isOpen && (
                    <dl className="mt-4 grid gap-x-6 gap-y-2 rounded-xl bg-surface-2 p-4 text-sm sm:grid-cols-2">
                      <div><dt className="text-xs text-muted">Table</dt><dd>{b.table ? `${b.table}${b.tableRoom ? `, ${b.tableRoom}` : ""}` : "Assigned on arrival"}</dd></div>
                      <div><dt className="text-xs text-muted">Booked</dt><dd>{new Date(b.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} {b.channel === "chat" ? "with Olive" : "online"}</dd></div>
                      {b.occasion && <div><dt className="text-xs text-muted">Occasion</dt><dd>{b.occasion}</dd></div>}
                      {b.notes && <div className="sm:col-span-2"><dt className="text-xs text-muted">Special requests</dt><dd>{b.notes}</dd></div>}
                      {b.preorder.length > 0 && (
                        <div className="sm:col-span-2">
                          <dt className="text-xs text-muted">Food pre-order</dt>
                          <dd>{b.preorder.map((l) => `${l.qty} × ${l.name}`).join(", ")} (<Price usd={b.preorderTotalUsd} />)</dd>
                        </div>
                      )}
                      {b.paidUsd > 0 && <div><dt className="text-xs text-muted">Tokens paid</dt><dd><Price usd={b.paidUsd} /> (off your bill)</dd></div>}
                      {b.coupon && <div><dt className="text-xs text-muted">Promo code</dt><dd><span className="font-mono font-semibold text-gold">{b.coupon.code}</span> · <PriceText text={b.coupon.label} /></dd></div>}
                      {b.refundDueUsd > 0 && <div><dt className="text-xs text-muted">Refund</dt><dd><Price usd={b.refundDueUsd} /> on its way</dd></div>}
                    </dl>
                  )}
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                    <button onClick={() => setOpen(isOpen ? null : b.code)} className="text-gold underline underline-offset-4">{isOpen ? "Hide details" : "View details"}</button>
                    {b.payPath && b.status === "pending_payment" && <Link href={b.payPath} className="text-gold underline underline-offset-4">Pay token</Link>}
                    {live && b.status === "confirmed" && <button onClick={() => manage(b)} className="text-muted underline underline-offset-4 hover:text-fg">Change or add food</button>}
                    {live && <button onClick={() => cancel(b)} className="text-red-600 underline underline-offset-4 dark:text-red-300">Cancel</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function ProfileForm({ profile, onCancel, onSaved }: { profile: Profile; onCancel: () => void; onSaved: (note: string | null) => void }) {
  const [v, setV] = useState({ fullName: profile.full_name, mobile: profile.mobile_number, email: profile.email, age: String(profile.age), gender: profile.gender as string });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileInput.safeParse(v);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error.issues));
    setBusy(true);
    setError(null);
    const d = (await fetch("/api/account/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) }).then((r) => r.json())) as {
      ok: boolean;
      error?: string;
      fields?: Record<string, string>;
      emailNote?: string | null;
    };
    setBusy(false);
    if (!d.ok) {
      setErrors(d.fields ?? {});
      setError(d.error ?? "Couldn't save.");
      return;
    }
    onSaved(d.emailNote ?? null);
  }

  const row = "mt-3 block text-sm font-medium";
  return (
    <form onSubmit={save} noValidate className="mt-5">
      <label className={row}>Full name<input value={v.fullName} onChange={set("fullName")} aria-invalid={!!errors.fullName} className={`${authInput} mt-1`} /><FieldError id="pf-name" message={errors.fullName} /></label>
      <label className={row}>Email<input type="email" value={v.email} onChange={set("email")} aria-invalid={!!errors.email} className={`${authInput} mt-1`} /><FieldError id="pf-email" message={errors.email} /></label>
      <label className={row}>Mobile<input type="tel" value={v.mobile} onChange={set("mobile")} aria-invalid={!!errors.mobile} className={`${authInput} mt-1`} /><FieldError id="pf-mobile" message={errors.mobile} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className={row}>Age<input type="number" value={v.age} onChange={set("age")} aria-invalid={!!errors.age} className={`${authInput} mt-1`} /><FieldError id="pf-age" message={errors.age} /></label>
        <label className={row}>Gender
          <select value={v.gender} onChange={set("gender")} className={`${authInput} mt-1`}>
            {GENDERS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </label>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-300">{error}</p>}
      <div className="mt-5 flex gap-3">
        <button disabled={busy} className="flex-1 rounded-full bg-primary py-3 text-xs font-semibold tracking-[0.16em] text-primary-fg uppercase disabled:opacity-40">{busy ? "Saving…" : "Save"}</button>
        <button type="button" onClick={onCancel} className="flex-1 rounded-full border border-line py-3 text-xs font-semibold tracking-[0.16em] uppercase">Cancel</button>
      </div>
    </form>
  );
}
