import type { Metadata } from "next";
import { Suspense } from "react";
import AuthShell from "@/components/AuthShell";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthShell eyebrow="Welcome back" title={<>Log <span className="italic text-gold">in</span></>}>
      <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-surface-2" />}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
