import "server-only";
import { formatDateLong } from "./availability";
import { RESTAURANT, fullAddress, formatTime12 } from "./restaurant";
import type { Reservation } from "./store";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Sends a confirmation email through Resend's free tier (https://resend.com).
 * Skipped silently when RESEND_API_KEY isn't set. On the free tier without a verified
 * domain, Resend only delivers to your own account email, which is fine for a demo.
 */
export async function sendConfirmationEmail(r: Reservation): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key || !r.email) return;

  const when = `${formatDateLong(r.date)} at ${formatTime12(r.time)}`;
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#1c1917">
      <h2 style="margin:0 0 8px">You're booked at ${escape(RESTAURANT.name)}</h2>
      <p>Hi ${escape(r.name)}, we're looking forward to seeing you.</p>
      <table style="border-collapse:collapse;margin:16px 0">
        <tr><td style="padding:4px 16px 4px 0;color:#78716c">When</td><td><b>${escape(when)}</b></td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#78716c">Guests</td><td><b>${r.partySize}</b></td></tr>
        ${r.table ? `<tr><td style="padding:4px 16px 4px 0;color:#78716c">Table</td><td><b>${r.table}</b>${r.tableRoom ? `, ${r.tableRoom}` : ""}</td></tr>` : ""}
        <tr><td style="padding:4px 16px 4px 0;color:#78716c">Code</td><td><b>${escape(r.code)}</b></td></tr>
        <tr><td style="padding:4px 16px 4px 0;color:#78716c">Where</td><td>${escape(fullAddress())}</td></tr>
      </table>
      <p style="color:#57534e">Need to change or cancel? Reply to our assistant on the website with your code, or call ${escape(RESTAURANT.phone)}.
      We hold tables for 15 minutes.</p>
    </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? `${RESTAURANT.name} <onboarding@resend.dev>`,
      to: [r.email],
      subject: `Reservation confirmed: ${when} (${r.code})`,
      html,
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}
