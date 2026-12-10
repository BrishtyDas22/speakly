"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LuArrowRight, LuShieldCheck, LuUser } from "react-icons/lu";
import { AuthLayout } from "@/components/auth-layout";
import { Button, inputClass } from "@/components/ui/primitives";
import { homeFor, useAuth } from "@/lib/auth";
import { DEMO_ADMIN_EMAIL, DEMO_USER_EMAIL } from "@/lib/mock/seed";

export default function LoginPage() {
  const { login, user, ready } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && user) router.replace(homeFor(user));
  }, [ready, user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const u = await login(email, password);
      router.replace(homeFor(u)); // Users → /app, Admins → /admin/users
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
      setLoading(false);
    }
  };

  const fill = (e: string) => {
    setEmail(e);
    setPassword("demo1234");
    setError(null);
  };

  return (
    <AuthLayout>
      <h2 className="font-display text-2xl font-semibold tracking-tight">Welcome back</h2>
      <p className="mt-1.5 text-ink-soft">Log in to keep practising.</p>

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
          <span className="mb-1.5 block text-sm font-semibold">Password</span>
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
        New here?{" "}
        <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>

      <div className="mt-10 rounded-2xl border border-dashed border-ink/15 p-4">
        <p className="mb-3 text-xs font-semibold tracking-wide text-ink-faint uppercase">Demo accounts (mock data)</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => fill(DEMO_USER_EMAIL)}
            className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-left text-sm font-semibold shadow-soft ring-1 ring-ink/5 hover:ring-brand-300"
          >
            <LuUser className="size-4 text-brand-600" /> User
          </button>
          <button
            onClick={() => fill(DEMO_ADMIN_EMAIL)}
            className="flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-left text-sm font-semibold shadow-soft ring-1 ring-ink/5 hover:ring-brand-300"
          >
            <LuShieldCheck className="size-4 text-ink" /> Admin
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
