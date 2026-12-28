"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LuArrowRight } from "react-icons/lu";
import { AuthLayout } from "@/components/auth-layout";
import { Button, inputClass, Spinner } from "@/components/ui/primitives";
import { api, ApiClientError } from "@/lib/api";
import type { Role } from "@/lib/types";

const linkClass = "mt-6 inline-block font-semibold text-brand-700 hover:underline";

type Link = "checking" | "ok" | "bad";

// Plain <a>, not <Link>: a reset ends every session, and a full load makes the app notice.
export function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [link, setLink] = useState<Link>(token ? "checking" : "bad");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Role | null>(null);

  useEffect(() => {
    if (!token) return;
    api("/auth/password/reset/check", { method: "POST", body: { token } })
      .then(() => setLink("ok"))
      .catch((e: ApiClientError) =>
        e.code === "link_invalid" ? setLink("bad") : (setError(e.message), setLink("ok")),
      );
  }, [token]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const r = await api<{ role: Role }>("/auth/password/reset", { method: "POST", body: { token, password } });
      setDone(r.role);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "link_invalid") setLink("bad");
      else setError(err instanceof Error ? err.message : "Something went wrong.");
    }
    setLoading(false);
  };

  if (link === "checking") {
    return (
      <AuthLayout>
        <Spinner className="size-6 text-brand-600" />
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout>
        <p role="status" className="font-display text-2xl font-semibold tracking-tight">
          Password updated.
        </p>
        <a href={done === "admin" ? "/admin/login" : "/login"} className={linkClass}>
          Go to log in
        </a>
      </AuthLayout>
    );
  }

  if (link === "bad") {
    return (
      <AuthLayout>
        <p role="alert" className="font-display text-2xl font-semibold tracking-tight">
          This reset link is not valid or has expired.
        </p>
        <p className="mt-3 text-ink-soft">
          Enter your email on the log in page and choose &ldquo;Forgot password?&rdquo;.
        </p>
        <a href="/login" className={linkClass}>
          Request a new link
        </a>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h2 className="font-display text-2xl font-semibold tracking-tight">Set a new password</h2>
      <p className="mt-1.5 text-ink-soft">Use 8 to 128 characters.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">New password</span>
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className={inputClass}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 ring-1 ring-rose-100"
          >
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Update password {!loading && <LuArrowRight className="size-4" />}
        </Button>
      </form>
    </AuthLayout>
  );
}
