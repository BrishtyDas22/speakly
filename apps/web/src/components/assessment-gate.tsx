"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCurrentUser } from "@/lib/auth";
import { assessmentApi, LATER_KEY } from "@/lib/first-assessment-api";
import { Spinner } from "./ui/primitives";

export const ASSESSMENT_PATH = "/app/assessment";

/**
 * A learner who has not finished the first assessment can only see the assessment page.
 * If the check itself fails (our system), they are let in and asked again next time.
 */
export function AssessmentGate({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser();
  const pathname = usePathname();
  const router = useRouter();
  const [check, setCheck] = useState<{ path: string; needed: boolean } | null>(null);
  // Once finished it stays finished; otherwise the answer counts only for the page it was asked on.
  const needed = check && (!check.needed || check.path === pathname) ? check.needed : null;

  useEffect(() => {
    if (check && !check.needed) return;
    let current = true;
    const done = (value: boolean) => current && setCheck({ path: pathname, needed: value });
    const later = sessionStorage.getItem(LATER_KEY) === user.id;
    (later ? Promise.resolve(false) : assessmentApi.me().then((s) => !s.done)).then(done).catch(() => done(false));
    return () => {
      current = false;
    };
  }, [pathname, user.id, check]);

  const redirect = needed === true && pathname !== ASSESSMENT_PATH;
  useEffect(() => {
    if (redirect) router.replace(ASSESSMENT_PATH);
  }, [redirect, router]);

  if (pathname !== ASSESSMENT_PATH && (needed === null || redirect)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-brand-600">
        <Spinner className="size-7" />
      </div>
    );
  }
  return <>{children}</>;
}
