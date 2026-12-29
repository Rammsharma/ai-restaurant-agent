import type { Metadata } from "next";
import AccountDashboard from "@/components/AccountDashboard";
import { RESTAURANT } from "@/lib/restaurant";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-20">
      <p className="eyebrow">My account</p>
      <h1 className="mt-4 font-display text-5xl leading-none font-medium sm:text-6xl">
        Your <span className="italic text-gold">table</span>, your way
      </h1>
      <div className="mt-10">
        <AccountDashboard timezone={RESTAURANT.timezone} />
      </div>
    </div>
  );
}
