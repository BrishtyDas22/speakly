"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { LuArrowRight } from "react-icons/lu";
import { AuthLayout } from "@/components/auth-layout";
import { JobRoleSelect } from "@/components/job-role-select";
import { Button, inputClass } from "@/components/ui/primitives";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

// Signup is for Users only: the admin account is made by a command on the server.
export default function SignupPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const { signup } = useAuth();
  const invite = useSearchParams().get("invite") ?? "";
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [role, setRole] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // An invitation link locks the email to the invited one; a bad link shows why.
  useEffect(() => {
    if (!invite) return;
    api<{ email: string }>("/auth/invite/check", { method: "POST", body: { token: invite } })
      .then((r) => {
        setForm((f) => ({ ...f, email: r.email }));
        setInviteOk(true);
      })
      .catch((err: Error) => setError(err.message));
  }, [invite]);

  const [inviteOk, setInviteOk] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await signup(form.name, form.email, form.password, invite || undefined, role);
      router.replace("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed.");
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="font-display text-2xl font-semibold tracking-tight">Create your account</h2>
      <p className="mt-1.5 text-ink-soft">Start practising in under a minute.</p>

      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Full name</span>
          <input
            required
            autoComplete="name"
            className={inputClass}
            placeholder="Your name"
            value={form.name}
            onChange={set("name")}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <input
            type="email"
            required
            autoComplete="email"
            className={inputClass}
            placeholder="you@example.com"
            readOnly={inviteOk}
            value={form.email}
            onChange={set("email")}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Password</span>
          <input
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className={inputClass}
            placeholder="8 to 128 characters"
            value={form.password}
            onChange={set("password")}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Your role</span>
          <JobRoleSelect value={role} onChange={setRole} required />
        </label>
        {error && (
          <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 ring-1 ring-rose-100">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" loading={loading}>
          Create account {!loading && <LuArrowRight className="size-4" />}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
