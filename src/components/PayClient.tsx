"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Price, PriceText } from "./Price";

interface Summary {
  id: string;
  code: string;
  kind: "booking" | "change";
  lines: { label: string; amountUsd: number }[];
  amountUsd: number;
  inrAmount: number;
  status: "pending" | "paid" | "expired";
  outcome?: string;
  gateways: ("razorpay" | "stripe")[];
  testUpi: { success: string; failure: string } | null;
  paidWith?: string;
  booking: {
    name?: string; dateLabel: string; timeLabel: string; partySize: number; table?: string; tableRoom?: string; status?: string; holdUntil?: string;
    preorder: { id: string; name: string; qty: number; priceUsd: number }[];
  } | null;
}

type RazorpayStart = { gateway: "razorpay"; keyId: string; orderId: string; amount: number; currency: string; name: string; description: string; prefill: Record<string, string | undefined> };
type RazorpayResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: { error?: { description?: string } }) => void) => void };
  }
}

/** Loads Razorpay's checkout script once. */
function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Razorpay"));
    document.body.appendChild(s);
  });
}

export default function PayClient() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const sessionId = params.get("session_id");
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [upiId, setUpiId] = useState("");
  const confirmedOnce = useRef(false);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);

  const load = useCallback(async () => {
    const res = await fetch(`/api/payments/${id}`, { cache: "no-store" });
    const d = (await res.json()) as { ok: boolean; data?: Summary; error?: string };
    if (d.ok && d.data) setData(d.data);
    else setError(d.error ?? "Payment not found.");
  }, [id]);

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch(`/api/payments/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        const d = (await res.json()) as { ok: boolean; data?: { url?: string } | RazorpayStart; error?: string };
        if (!d.ok) return setError(d.error ?? "Something went wrong.");
        if (d.data && "url" in d.data && d.data.url) return void (window.location.href = d.data.url);
        if (d.data && "gateway" in d.data && d.data.gateway === "razorpay") return openRazorpay(d.data);
        await load();
      } finally {
        setBusy(false);
      }
    },
    // openRazorpay is defined below and only uses stable values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, load],
  );

  async function openRazorpay(o: RazorpayStart) {
    try {
      await loadRazorpay();
    } catch {
      return setError("Couldn't open UPI / Razorpay. Check your connection and try again.");
    }
    const rzp = new window.Razorpay!({
      key: o.keyId,
      order_id: o.orderId,
      amount: o.amount,
      currency: o.currency,
      name: o.name,
      description: o.description,
      prefill: o.prefill,
      theme: { color: "#9a7a44" },
      // The server checks Razorpay's signature before confirming anything.
      handler: (r: RazorpayResponse) => void act({ action: "confirm", razorpay: { orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature } }),
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", (r) => setError(r.error?.description ?? "The payment failed. Please try again."));
    rzp.open();
  }

  useEffect(() => {
    const t = setTimeout(() => {
      // Back from Stripe: check the payment with the server, which asks Stripe.
      if (sessionId && !confirmedOnce.current) {
        confirmedOnce.current = true;
        void act({ action: "confirm", sessionId });
      } else void load();
    }, 0);
    return () => clearTimeout(t);
  }, [sessionId, act, load]);

  if (error && !data) return <p className="mt-10 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-600"><PriceText text={error} /></p>;
  if (!data) return <div className="mt-10 h-80 animate-pulse rounded-[28px] border border-line bg-surface" />;

  const b = data.booking;
  const paid = data.status === "paid";
  const minutesLeft = b?.holdUntil && now ? Math.max(0, Math.round((Date.parse(b.holdUntil) - now) / 60_000)) : null;

  return (
    <div className="mt-10 rounded-[28px] border border-line bg-surface p-7 shadow-xl shadow-black/5 sm:p-9">
      {b && (
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-muted uppercase">{data.kind === "change" ? "Updated booking" : "Booking"} · <span className="font-mono">{data.code}</span></p>
          <p className="mt-2 font-display text-3xl font-medium">{b.dateLabel} at {b.timeLabel}</p>
          <p className="mt-1 text-muted">Table for {b.partySize}{b.name ? ` under ${b.name}` : ""}{b.table ? ` · ${b.table}` : ""}</p>
          {b.preorder.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-line pt-4 text-sm">
              {b.preorder.map((l) => (
                <li key={l.id} className="flex justify-between gap-4"><span>{l.qty} × {l.name}</span><Price usd={l.qty * l.priceUsd} className="text-muted" /></li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-6 rounded-xl border border-gold/40 bg-surface-2 px-4 py-3 text-sm">
        {data.lines.map((l) => (
          <p key={l.label} className="flex justify-between gap-4 text-muted"><span><PriceText text={l.label} /></span><Price usd={l.amountUsd} /></p>
        ))}
        <p className="mt-2 flex justify-between gap-4 border-t border-line pt-2 font-semibold"><span>{paid ? "Paid" : "Token to pay"}</span><Price usd={data.amountUsd} className="text-gold" /></p>
        <p className="mt-1 text-xs text-muted">
          {data.gateways.includes("razorpay") || data.testUpi ? <>UPI charges ₹{data.inrAmount.toLocaleString("en-IN")}. </> : null}
          {data.gateways.includes("stripe") ? <>International cards are charged in USD. </> : null}Credited to your bill.
        </p>
      </div>

      {paid ? (
        <div className="mt-6">
          <p className="rounded-xl bg-emerald-500/10 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300">{data.outcome}</p>
          <Link href={`/manage?code=${data.code}`} className="mt-5 inline-block font-semibold text-gold underline underline-offset-4">View or change your booking</Link>
        </div>
      ) : (
        <div className="mt-6">
          {data.kind === "booking" && minutesLeft !== null && (
            <p className="mb-3 text-sm text-muted">{minutesLeft > 0 ? `We're holding your table for ${minutesLeft} more minute${minutesLeft === 1 ? "" : "s"}.` : "The hold has run out. You can still pay; we'll check the table is free."}</p>
          )}
          {data.testUpi && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act({ action: "confirm", testUpi: upiId });
              }}
              className="mb-5 rounded-2xl border border-line bg-bg p-4"
            >
              <label htmlFor="upi-id" className="text-sm font-semibold">Pay with UPI ID</label>
              <div className="mt-2 flex gap-2">
                <input
                  id="upi-id"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okbank"
                  autoComplete="off"
                  spellCheck={false}
                  className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 py-3 text-fg outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                />
                <button disabled={busy || !upiId.includes("@")} className="shrink-0 rounded-xl bg-primary px-5 text-xs font-semibold tracking-[0.15em] text-primary-fg uppercase disabled:opacity-40">
                  {busy ? "Paying…" : <>Pay ₹{data.inrAmount.toLocaleString("en-IN")}</>}
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                <b className="text-fg">Test mode:</b> use{" "}
                <button type="button" onClick={() => setUpiId(data.testUpi!.success)} className="font-mono text-gold underline underline-offset-2">{data.testUpi.success}</button>{" "}
                to pay, or{" "}
                <button type="button" onClick={() => setUpiId(data.testUpi!.failure)} className="font-mono text-gold underline underline-offset-2">{data.testUpi.failure}</button>{" "}
                to see a failed payment. No money moves.
              </p>
            </form>
          )}
          {data.gateways.length > 0 ? (
            <div className="space-y-3">
              {data.testUpi && <p className="text-center text-xs font-semibold tracking-[0.2em] text-muted uppercase">or</p>}
              {data.gateways.includes("razorpay") && (
                <button disabled={busy} onClick={() => act({ action: "checkout", gateway: "razorpay" })} className="flex w-full items-center justify-center gap-3 rounded-full bg-primary py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase transition hover:opacity-90 disabled:opacity-40">
                  {busy ? "Opening…" : <>Pay ₹{data.inrAmount.toLocaleString("en-IN")} · UPI QR, card, netbanking</>}
                </button>
              )}
              {data.gateways.includes("stripe") && (
                <button disabled={busy} onClick={() => act({ action: "checkout", gateway: "stripe" })} className={`w-full rounded-full py-4 text-xs font-semibold tracking-[0.2em] uppercase transition disabled:opacity-40 ${data.gateways.includes("razorpay") ? "border border-line hover:border-gold" : "bg-primary text-primary-fg hover:opacity-90"}`}>
                  {busy ? "Opening…" : <>Pay ${data.amountUsd} by international card</>}
                </button>
              )}
              <p className="text-center text-xs text-muted">Payments are handled by {data.gateways.map((g) => (g === "razorpay" ? "Razorpay" : "Stripe")).join(" and ")}. We never see your card or UPI details.</p>
            </div>
          ) : data.testUpi ? null : (
            <>
              <p className="mb-3 rounded-xl border border-dashed border-line px-4 py-3 text-xs leading-relaxed text-muted">
                <b className="text-fg">Demo mode.</b> No payment gateway is connected on this demo site, so no card or UPI is needed and no money moves. With Razorpay keys added, this opens UPI, cards and netbanking.
              </p>
              <button disabled={busy} onClick={() => act({ action: "confirm", demo: true })} className="w-full rounded-full bg-primary py-4 text-xs font-semibold tracking-[0.2em] text-primary-fg uppercase transition hover:opacity-90 disabled:opacity-40">
                {busy ? "Confirming…" : <>Simulate paying <Price usd={data.amountUsd} /></>}
              </button>
            </>
          )}
          {error && <p className="mt-3 text-sm text-red-600"><PriceText text={error} /></p>}
        </div>
      )}
    </div>
  );
}
