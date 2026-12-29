"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { PublicOffer } from "@/lib/offersPublic";
import { alertPopup, confirmPopup, toast } from "@/lib/popup";
import { BANNER_IMAGES, type Offer, type OfferTheme } from "@/lib/restaurant";
import { PromoCard } from "../PromoBanner";

type AdminOffer = Offer & { uses: number };
type ApiReply = { offers?: AdminOffer[]; error?: string; field?: string; needsMigration?: boolean };

/** Reads a reply even when the server sent no JSON (crash, proxy error). */
async function reply(res: Response): Promise<ApiReply> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as ApiReply) : {};
  } catch {
    return { error: `The server answered ${res.status}. Please try again.` };
  }
}

const THEMES: { id: OfferTheme; label: string; swatch: string }[] = [
  { id: "gold", label: "Gold", swatch: "bg-gradient-to-br from-[#1a140a] to-[#cfae74]" },
  { id: "ember", label: "Ember", swatch: "bg-gradient-to-br from-[#2a0f04] to-[#e2703a]" },
  { id: "olive", label: "Olive", swatch: "bg-gradient-to-br from-[#141a0b] to-[#5b6b2f]" },
  { id: "night", label: "Night", swatch: "bg-gradient-to-br from-[#07080c] to-[#3b4a6b]" },
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

const blank = (sort: number): Offer => ({
  id: "",
  title: "",
  when: "",
  detail: "",
  banner: "",
  badge: "",
  image: "/images/nye.jpg",
  active: true,
  showOnHome: true,
  theme: "gold",
  sort,
});

function toPublic(o: Offer): PublicOffer {
  const { coupon, ...rest } = o;
  return {
    ...rest,
    title: o.title || "Your offer title",
    when: o.when || "When it runs",
    detail: o.detail || "A short line about the offer.",
    badge: o.badge || undefined,
    coupon: coupon?.code
      ? { code: coupon.code.toUpperCase(), label: coupon.percentOff ? `${coupon.percentOff}% off your bill` : `$${coupon.amountOffUsd ?? 0} off your bill`, newCustomersOnly: coupon.newCustomersOnly, minGuests: coupon.minGuests }
      : undefined,
  };
}

const status = (o: Offer, today: string) =>
  !o.active ? ["Off", "bg-stone-100 text-stone-600"] : o.endsOn && today > o.endsOn ? ["Ended", "bg-stone-100 text-stone-600"] : o.startsOn && today < o.startsOn ? ["Scheduled", "bg-sky-100 text-sky-800"] : ["Live", "bg-emerald-100 text-emerald-800"];

export default function OffersPanel({ headers }: { headers: () => HeadersInit }) {
  const [offers, setOffers] = useState<AdminOffer[] | null>(null);
  const [edit, setEdit] = useState<Offer | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [today, setToday] = useState("");
  const [setupNote, setSetupNote] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/offers", { headers: headers(), cache: "no-store" });
      const d = await reply(res);
      if (res.ok && d.offers) {
        setOffers(d.offers);
        setLoadError(null);
      } else setLoadError(d.error ?? `Couldn't load offers (${res.status}).`);
      setSetupNote(d.needsMigration ? (d.error ?? null) : null);
    } catch {
      setLoadError("Couldn't reach the server. Check your connection.");
    }
  }, [headers]);

  useEffect(() => {
    const t = setTimeout(() => {
      setToday(new Date().toISOString().slice(0, 10));
      void load();
    }, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function save(o: Offer) {
    setSaving(true);
    setError(null);
    let id = o.id;
    if (!id) {
      const base = slug(o.title) || "offer";
      id = base;
      for (let n = 2; offers?.some((x) => x.id === id); n++) id = `${base}-${n}`;
    }
    const body = { ...o, id };
    let res: Response, d: ApiReply;
    try {
      res = await fetch("/api/admin/offers", { method: "PUT", headers: headers(), body: JSON.stringify(body) });
      d = await reply(res);
    } catch {
      setSaving(false);
      setError({ msg: "Couldn't reach the server. Check your connection." });
      return false;
    }
    setSaving(false);
    if (!res.ok) {
      setError({ msg: d.error ?? "Couldn't save.", field: d.field });
      return false;
    }
    void toast("success", isNew ? "Offer published" : "Offer saved");
    setEdit(null);
    void load();
    return true;
  }

  async function quickToggle(o: AdminOffer, patch: Partial<Offer>) {
    const { uses, ...rest } = o;
    void uses;
    const res = await fetch("/api/admin/offers", { method: "PUT", headers: headers(), body: JSON.stringify({ ...rest, ...patch }) });
    if (!res.ok) void alertPopup("error", "Couldn't update", (await reply(res)).error);
    void load();
  }

  async function remove(o: AdminOffer) {
    const sure = await confirmPopup({ title: `Delete "${o.title}"?`, text: o.coupon ? `Its code ${o.coupon.code} stops working. Bookings that already used it keep their discount.` : "It disappears from the website.", confirmText: "Delete offer", danger: true });
    if (!sure) return;
    const res = await fetch(`/api/admin/offers?id=${encodeURIComponent(o.id)}`, { method: "DELETE", headers: headers() });
    if (!res.ok) {
      void alertPopup("error", "Couldn't delete", (await reply(res)).error);
      return;
    }
    void toast("success", "Offer deleted");
    void load();
  }

  if (edit) return <OfferEditor offer={edit} isNew={isNew} saving={saving} error={error} onCancel={() => { setEdit(null); setError(null); }} onSave={save} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">Offers &amp; promo codes</h2>
          <p className="text-sm text-stone-500">Banners, the announcement bar and promo codes on the website all come from here.</p>
        </div>
        <button
          onClick={() => { setIsNew(true); setEdit(blank((offers?.length ?? 0) + 1)); }}
          className="rounded-full bg-olive-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-olive-900"
        >
          + New offer
        </button>
      </div>

      {setupNote && (
        <div role="alert" className="rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <p className="font-semibold">One setup step left</p>
          <p className="mt-1">{setupNote}</p>
          <p className="mt-1 text-amber-800">Until then the website shows the built-in offers below, and promo codes are switched off.</p>
        </div>
      )}

      {loadError && !offers ? (
        <div role="alert" className="rounded-2xl bg-red-50 px-5 py-4 text-sm text-red-800 ring-1 ring-red-200">
          {loadError}{" "}
          <button onClick={() => void load()} className="font-semibold underline">Try again</button>
        </div>
      ) : !offers ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-white ring-1 ring-stone-200" />)}</div>
      ) : offers.length === 0 ? (
        <p className="rounded-2xl bg-white px-5 py-10 text-center text-sm text-stone-500 ring-1 ring-stone-200">No offers yet. Add your first one.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {offers.map((o) => {
            const [label, cls] = status(o, today);
            return (
              <article key={o.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
                <div className="relative h-36">
                  <Image src={o.image.startsWith("/") ? o.image : "/images/interior.jpg"} alt="" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                  <div className="absolute top-3 left-3 flex gap-1.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>
                    {o.showOnHome && <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-stone-800">Home banner</span>}
                  </div>
                  <p className="absolute bottom-3 left-4 right-4 truncate font-display text-2xl text-white">{o.title}</p>
                </div>
                <div className="space-y-3 p-4 text-sm">
                  <p className="line-clamp-2 text-stone-600">{o.detail}</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-stone-100 px-2 py-1 text-stone-700">{o.when}</span>
                    {(o.startsOn || o.endsOn) && <span className="rounded-lg bg-stone-100 px-2 py-1 text-stone-700">{o.startsOn ?? "Now"} → {o.endsOn ?? "no end"}</span>}
                    {o.coupon && (
                      <span className="rounded-lg border border-dashed border-olive-600 bg-olive-50 px-2 py-1 font-mono font-semibold text-olive-800">
                        {o.coupon.code} · {o.coupon.percentOff ? `${o.coupon.percentOff}%` : `$${o.coupon.amountOffUsd}`} off · used {o.uses}
                        {o.coupon.maxUses ? `/${o.coupon.maxUses}` : ""}×
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                      <input type="checkbox" checked={o.active} onChange={(e) => quickToggle(o, { active: e.target.checked })} className="h-4 w-4 accent-olive-700" />
                      On website
                    </label>
                    <div className="flex gap-3 text-xs font-semibold">
                      <button onClick={() => { setIsNew(false); setEdit(o); }} className="text-olive-800 hover:underline">Edit</button>
                      <button onClick={() => remove(o)} className="text-red-700 hover:underline">Delete</button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OfferEditor({ offer, isNew, saving, error, onCancel, onSave }: { offer: Offer; isNew: boolean; saving: boolean; error: { msg: string; field?: string } | null; onCancel: () => void; onSave: (o: Offer) => Promise<boolean> }) {
  const [o, setO] = useState<Offer>(offer);
  const [hasCoupon, setHasCoupon] = useState(!!offer.coupon);
  const [kind, setKind] = useState<"percent" | "amount">(offer.coupon?.amountOffUsd ? "amount" : "percent");
  const set = <K extends keyof Offer>(k: K, v: Offer[K]) => setO((x) => ({ ...x, [k]: v }));
  const coupon = o.coupon ?? { code: "", percentOff: 10, newCustomersOnly: false };
  const setCoupon = (patch: Partial<NonNullable<Offer["coupon"]>>) => setO((x) => ({ ...x, coupon: { ...coupon, ...patch } }));
  const field = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-olive-600 focus:ring-2 focus:ring-olive-600/20";
  const bad = (f: string) => (error?.field === f ? "border-red-500" : "");

  const final = (): Offer => {
    const c = hasCoupon
      ? {
          code: coupon.code.toUpperCase(),
          newCustomersOnly: coupon.newCustomersOnly,
          minGuests: coupon.minGuests || undefined,
          maxUses: coupon.maxUses || undefined,
          ...(kind === "percent" ? { percentOff: coupon.percentOff || undefined } : { amountOffUsd: coupon.amountOffUsd || undefined }),
        }
      : undefined;
    return { ...o, startsOn: o.startsOn || undefined, endsOn: o.endsOn || undefined, coupon: c };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button onClick={onCancel} className="text-sm font-medium text-stone-500 hover:text-ink">← All offers</button>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{isNew ? "New offer" : `Edit: ${offer.title}`}</h2>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel} className="rounded-full px-5 py-2.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-300 hover:text-ink">Cancel</button>
          <button disabled={saving} onClick={() => onSave(final())} className="rounded-full bg-olive-800 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-olive-900 disabled:opacity-50">
            {saving ? "Saving…" : isNew ? "Publish offer" : "Save changes"}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{error.msg}</p>}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
        <div className="space-y-5">
          <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
            <h3 className="font-semibold">Words</h3>
            <label className="block text-sm font-medium text-stone-700">Title<input value={o.title} onChange={(e) => set("title", e.target.value)} placeholder="New Year's Eve: 15% off" className={`${field} ${bad("title")}`} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-stone-700">Badge <span className="font-normal text-stone-400">(optional)</span><input value={o.badge ?? ""} onChange={(e) => set("badge", e.target.value)} placeholder="Limited · New guests" className={field} /></label>
              <label className="block text-sm font-medium text-stone-700">When<input value={o.when} onChange={(e) => set("when", e.target.value)} placeholder="Dec 31 · 5 to 11 pm" className={`${field} ${bad("when")}`} /></label>
            </div>
            <label className="block text-sm font-medium text-stone-700">Description<textarea rows={3} value={o.detail} onChange={(e) => set("detail", e.target.value)} placeholder="What guests get, and any conditions." className={`${field} ${bad("detail")}`} /></label>
            <label className="block text-sm font-medium text-stone-700">Announcement bar line<input value={o.banner} onChange={(e) => set("banner", e.target.value)} placeholder="New Year's Eve: 15% off with code NYE15" className={`${field} ${bad("banner")}`} /></label>
          </section>

          <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
            <h3 className="font-semibold">Look</h3>
            <p className="text-sm font-medium text-stone-700">Photo</p>
            <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
              {BANNER_IMAGES.map((src) => (
                <button key={src} type="button" onClick={() => set("image", src)} aria-pressed={o.image === src} className={`relative aspect-square overflow-hidden rounded-lg ring-2 transition ${o.image === src ? "ring-olive-700" : "ring-transparent hover:ring-stone-300"}`}>
                  <Image src={src} alt={src.slice(8, -4)} fill sizes="80px" className="object-cover" />
                </button>
              ))}
            </div>
            <label className="block text-xs text-stone-500">Or paste an image link (https://)
              <input value={o.image.startsWith("/") ? "" : o.image} onChange={(e) => set("image", e.target.value || "/images/interior.jpg")} placeholder="https://…" className={`${field} ${bad("image")}`} />
            </label>
            <p className="pt-1 text-sm font-medium text-stone-700">Colour</p>
            <div className="flex flex-wrap gap-2">
              {THEMES.map((t) => (
                <button key={t.id} type="button" onClick={() => set("theme", t.id)} aria-pressed={o.theme === t.id} className={`flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm ring-2 transition ${o.theme === t.id ? "ring-olive-700" : "ring-stone-200 hover:ring-stone-300"}`}>
                  <span className={`h-6 w-6 rounded-full ${t.swatch}`} aria-hidden />
                  {t.label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
            <h3 className="font-semibold">Where and when</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm font-medium text-stone-700">Starts<input type="date" value={o.startsOn ?? ""} onChange={(e) => set("startsOn", e.target.value)} className={field} /></label>
              <label className="block text-sm font-medium text-stone-700">Ends<input type="date" value={o.endsOn ?? ""} onChange={(e) => set("endsOn", e.target.value)} className={`${field} ${bad("endsOn")}`} /></label>
              <label className="block text-sm font-medium text-stone-700">Order<input type="number" min={0} value={o.sort} onChange={(e) => set("sort", Number(e.target.value))} className={field} /></label>
            </div>
            <p className="text-xs text-stone-500">Leave dates empty to run it until you switch it off. It hides itself after the end date.</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={o.active} onChange={(e) => set("active", e.target.checked)} className="h-4 w-4 accent-olive-700" /> Show on the website</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={o.showOnHome} onChange={(e) => set("showOnHome", e.target.checked)} className="h-4 w-4 accent-olive-700" /> Big banner on the home page (otherwise it&apos;s an offer card)</label>
          </section>

          <section className="space-y-3 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
            <label className="flex items-center justify-between gap-3">
              <span>
                <span className="block font-semibold">Promo code</span>
                <span className="text-sm text-stone-500">Guests type it on the booking form. Each guest can use it once.</span>
              </span>
              <input type="checkbox" checked={hasCoupon} onChange={(e) => setHasCoupon(e.target.checked)} className="h-5 w-5 accent-olive-700" />
            </label>
            {hasCoupon && (
              <div className="space-y-3 border-t border-stone-100 pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-stone-700">Code<input value={coupon.code} onChange={(e) => setCoupon({ code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} placeholder="NYE15" className={`${field} font-mono tracking-wider ${bad("coupon.code")}`} /></label>
                  <div className="text-sm font-medium text-stone-700">
                    Discount
                    <div className="mt-1 flex">
                      <select value={kind} onChange={(e) => setKind(e.target.value as "percent" | "amount")} className="rounded-l-xl border border-r-0 border-stone-300 bg-stone-50 px-2 text-sm">
                        <option value="percent">% off</option>
                        <option value="amount">$ off</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={kind === "percent" ? 100 : 1000}
                        value={(kind === "percent" ? coupon.percentOff : coupon.amountOffUsd) ?? ""}
                        onChange={(e) => setCoupon(kind === "percent" ? { percentOff: Number(e.target.value) || undefined, amountOffUsd: undefined } : { amountOffUsd: Number(e.target.value) || undefined, percentOff: undefined })}
                        className="w-full rounded-r-xl border border-stone-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-stone-700">Min. guests <span className="font-normal text-stone-400">(optional)</span><input type="number" min={1} value={coupon.minGuests ?? ""} onChange={(e) => setCoupon({ minGuests: Number(e.target.value) || undefined })} className={field} /></label>
                  <label className="block text-sm font-medium text-stone-700">Total uses allowed <span className="font-normal text-stone-400">(optional)</span><input type="number" min={1} value={coupon.maxUses ?? ""} onChange={(e) => setCoupon({ maxUses: Number(e.target.value) || undefined })} placeholder="No limit" className={field} /></label>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={coupon.newCustomersOnly} onChange={(e) => setCoupon({ newCustomersOnly: e.target.checked })} className="h-4 w-4 accent-olive-700" /> Only for first-time guests</label>
              </div>
            )}
          </section>
        </div>

        <div className="xl:sticky xl:top-24 xl:self-start">
          <p className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">Live preview · home page banner</p>
          <div className="font-sans">
            <PromoCard offer={toPublic(final())} />
          </div>
          <p className="mt-4 mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">Announcement bar</p>
          <div className="overflow-hidden rounded-xl bg-[#0e0d0b] px-4 py-2.5 text-[13px] text-[#e9dfcc]">
            <span className="text-gold-400">✦</span> {o.banner || "Your announcement line"}
          </div>
        </div>
      </div>
    </div>
  );
}
