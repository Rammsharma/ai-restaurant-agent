"use client";

import type { SweetAlertIcon, SweetAlertOptions } from "sweetalert2";
import { SITE_ID } from "./theme";

// Every popup on the site goes through SweetAlert2. Popups are mounted inside the
// site wrapper, so they use the same colour variables and follow the light/dark
// theme live (styles in globals.css under .oe-popup). Loaded only when needed.

const swal = () => import("sweetalert2").then((m) => m.default);

function base(): SweetAlertOptions {
  const site = typeof document !== "undefined" ? document.getElementById(SITE_ID) : null;
  return {
    target: site ?? "body",
    buttonsStyling: false,
    reverseButtons: true,
    focusCancel: false,
    customClass: {
      container: "oe-popup-container",
      popup: "oe-popup",
      title: "oe-popup-title",
      htmlContainer: "oe-popup-text",
      actions: "oe-popup-actions",
      confirmButton: "oe-btn oe-btn-primary",
      denyButton: "oe-btn oe-btn-danger",
      cancelButton: "oe-btn oe-btn-ghost",
      icon: "oe-popup-icon",
      timerProgressBar: "oe-popup-timer",
    },
  };
}

/** Asks before doing something. Resolves true when the guest confirms. */
export async function confirmPopup(opts: { title: string; text?: string; confirmText?: string; cancelText?: string; danger?: boolean }): Promise<boolean> {
  const Swal = await swal();
  const b = base();
  const res = await Swal.fire({
    ...b,
    icon: opts.danger ? "warning" : "question",
    title: opts.title,
    text: opts.text,
    showCancelButton: true,
    confirmButtonText: opts.confirmText ?? "Yes, continue",
    cancelButtonText: opts.cancelText ?? "Keep it",
    customClass: { ...(b.customClass as object), confirmButton: `oe-btn ${opts.danger ? "oe-btn-danger" : "oe-btn-primary"}` },
  });
  return res.isConfirmed;
}

/** A message the guest closes with OK (success, error, info). */
export async function alertPopup(icon: SweetAlertIcon, title: string, text?: string): Promise<void> {
  const Swal = await swal();
  await Swal.fire({ ...base(), icon, title, text, confirmButtonText: "OK" });
}

/** A small message in the corner that goes away on its own. */
export async function toast(icon: SweetAlertIcon, title: string): Promise<void> {
  const Swal = await swal();
  const b = base();
  await Swal.fire({
    ...b,
    toast: true,
    position: "top-end",
    icon,
    title,
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true,
    customClass: { ...(b.customClass as object), popup: "oe-popup oe-toast" },
  });
}
