"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LuArrowRight } from "react-icons/lu";
import { AuthLayout } from "@/components/auth-layout";
import { Button, inputClass } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { homeFor, useAuth } from "@/lib/auth";

export default function AdminLoginPage() {
  const { login, user, ready } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user?.role === "admin") router.replace(homeFor(user));
  }, [ready, user, router]);

  const forgot = async () => {
    setError(null);
    setNotice(null);
    if (!email.trim()) return setError("Enter your email first, then choose Forgot password.");
    try {
      await api("/auth/password/forgot", { method: "POST", body: { email } });
      setNotice(`If an account exists for ${email.trim()}, we've sent a password reset link.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const u = await login(email, password, true);
      router.replace(homeFor(u));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="font-display text-2xl font-semibold tracking-tight">Admin log in</h2>
      <p className="mt-1.5 text-ink-soft">For administrators only.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            className={inputClass}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 flex items-center justify-between text-sm font-semibold">
            Password
            <button type="button" onClick={forgot} className="font-semibold text-brand-700 hover:underline">
              Forgot password?
            </button>
          </span>
          <input
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {notice && (
          <p
            role="status"
            className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-sm font-medium text-brand-700 ring-1 ring-brand-100"
          >
            {notice}
          </p>
        )}
        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 ring-1 ring-rose-100">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Log in {!loading && <LuArrowRight className="size-4" />}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        Not an administrator?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Go to user login
        </Link>
      </p>
    </AuthLayout>
  );
}
