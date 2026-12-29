"use client";

/**
 * Bookings made on this device, so "My booking" can open them without retyping.
 * Only the code and the last 4 phone digits are kept (the same two things the
 * guest types to look a booking up); details always come fresh from the server.
 */
export interface SavedBooking {
  code: string;
  last4: string;
  label?: string;
  savedAt: number;
}

const KEY = "my-bookings";
const MAX = 6;

export function savedBookings(): SavedBooking[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as SavedBooking[];
    return Array.isArray(list) ? list.filter((b) => b && typeof b.code === "string" && /^\d{4}$/.test(b.last4)) : [];
  } catch {
    return [];
  }
}

export function saveBooking(code: string, phoneOrLast4: string, label?: string) {
  const last4 = phoneOrLast4.replace(/\D/g, "").slice(-4);
  if (!code || last4.length !== 4) return;
  try {
    const rest = savedBookings().filter((b) => b.code !== code);
    localStorage.setItem(KEY, JSON.stringify([{ code, last4, label, savedAt: Date.now() }, ...rest].slice(0, MAX)));
  } catch {
    // Private mode or storage full: the guest can still type the code.
  }
}

export function forgetBooking(code: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(savedBookings().filter((b) => b.code !== code)));
  } catch {}
}
