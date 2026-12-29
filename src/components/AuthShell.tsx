import type { ReactNode } from "react";

export const authInput = "w-full rounded-xl border border-line bg-bg px-3.5 py-3 text-fg outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20 aria-[invalid=true]:border-red-500";

/** The card the login and register forms sit in, matching the booking form. */
export default function AuthShell({ eyebrow, title, children }: { eyebrow: string; title: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-16 lg:py-20">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="mt-4 font-display text-5xl leading-none font-medium sm:text-6xl">{title}</h1>
      <div className="mt-8 rounded-[28px] border border-line bg-surface p-6 shadow-xl shadow-black/5 sm:p-9">{children}</div>
    </div>
  );
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="mt-1 text-xs font-medium text-red-600 dark:text-red-300">{message}</p> : null;
}
