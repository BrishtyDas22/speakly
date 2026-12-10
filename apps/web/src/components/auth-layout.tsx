"use client";

import Link from "next/link";
import { LuArrowLeft, LuMic, LuZap } from "react-icons/lu";
import { Logo } from "./app-shell";
import { LevelBadge } from "./level-badge";

/** Split-screen layout for Login / Signup with an animated brand panel. */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col overflow-hidden bg-brand-700 p-10 text-white lg:flex">
        <div className="animate-blob pointer-events-none absolute -top-32 -left-24 size-[420px] rounded-full bg-brand-500/60 blur-3xl" />
        <div className="animate-blob pointer-events-none absolute -right-20 -bottom-32 size-[380px] rounded-full bg-sun-400/30 blur-3xl [animation-delay:-6s]" />

        <Link href="/" className="relative">
          <Logo inverted />
        </Link>

        <div className="relative my-auto max-w-md">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight">
            Speak English with <span className="text-sun-300">confidence</span> — one fun session at a time.
          </h1>
          <p className="mt-3 text-sm text-white/70">
            Answer real questions out loud and get IELTS-style scores with word-level feedback.
          </p>

          <div className="relative mt-10 h-56">
            <div className="animate-float absolute top-0 left-0 w-60 rounded-2xl bg-white p-4 text-ink shadow-lift">
              <div className="flex items-center justify-between">
                <span className="text-xs text-ink-faint">Overall band</span>
                <LevelBadge level="B2" size="xs" />
              </div>
              <div className="mt-1 text-2xl font-semibold">6.5</div>
              <div className="mt-3 space-y-2">
                {[
                  ["Fluency", 72],
                  ["Pronunciation", 64],
                  ["Grammar", 80],
                ].map(([l, v]) => (
                  <div key={l as string}>
                    <div className="flex justify-between text-[11px] text-ink-soft">
                      <span>{l}</span>
                      <span className="tabular-nums">{v}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-ink/[0.07]">
                      <div className="h-full rounded-full bg-brand-600" style={{ width: `${v}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="animate-float absolute top-20 right-4 flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/20 backdrop-blur [animation-delay:1.5s]">
              <span className="flex size-9 items-center justify-center rounded-full bg-white text-brand-600">
                <LuMic className="size-4" />
              </span>
              <span className="flex h-6 items-center gap-[3px]">
                {Array.from({ length: 12 }).map((_, i) => (
                  <span
                    key={i}
                    className="animate-wave h-full w-[3px] origin-center rounded-full bg-white"
                    style={{ animationDelay: `${i * 0.08}s` }}
                  />
                ))}
              </span>
            </div>
            <div className="animate-pop absolute bottom-0 left-32 flex items-center gap-1.5 rounded-full bg-sun-400 px-3.5 py-1.5 text-sm font-semibold text-ink shadow-lift [animation-delay:0.6s]">
              <LuZap className="size-4 fill-ink" /> +130 XP
            </div>
          </div>
        </div>

        <p className="relative text-xs text-white/50">
          © {new Date().getFullYear()} Speakly · Learn English the fun way
        </p>
      </div>

      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link
          href="/"
          className="mb-10 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-brand-600"
        >
          <LuArrowLeft className="size-3.5" /> Back to home
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">{children}</div>
      </div>
    </div>
  );
}
