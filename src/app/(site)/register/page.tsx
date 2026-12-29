import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/AuthShell";
import RegisterForm from "@/components/RegisterForm";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function RegisterPage() {
  return (
    <AuthShell eyebrow="Join Olive & Ember" title={<>Create an <span className="italic text-gold">account</span></>}>
      <Suspense fallback={<div className="h-[520px] animate-pulse rounded-xl bg-surface-2" />}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  );
}
