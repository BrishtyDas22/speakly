"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LuShieldAlert } from "react-icons/lu";
import { homeFor, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import { Logo } from "./app-shell";
import { ButtonLink, Spinner } from "./ui/primitives";

/**
 * Wraps every protected route.
 *  - not logged in → redirect to /login (/admin/login for admin pages)
 *  - wrong role    → "Access denied"
 */
export function RoleGuard({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !user) router.replace(role === "admin" ? "/admin/login" : "/login");
  }, [ready, user, router]);

  if (!ready || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-brand-600">
        <Spinner className="size-7" />
      </div>
    );
  }
  if (user.role !== role) return <AccessDenied home={homeFor(user)} />;
  return <>{children}</>;
}

export function AccessDenied({ home }: { home: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Logo className="mb-12" />
      <div className="mb-6 flex size-20 items-center justify-center rounded-3xl bg-rose-50 text-rose-500 ring-1 ring-rose-100">
        <LuShieldAlert className="size-9" />
      </div>
      <h1 className="font-display text-2xl font-semibold">Access denied</h1>
      <p className="mt-2 max-w-sm text-ink-soft">
        You don&apos;t have permission to view this page. If you think this is a mistake, contact your admin.
      </p>
      <ButtonLink href={home} className="mt-7" size="lg">
        Go to my home
      </ButtonLink>
    </div>
  );
}
