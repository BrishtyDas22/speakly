"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  LuArrowRight,
  LuBookOpen,
  LuChartBar,
  LuCheck,
  LuMessagesSquare,
  LuMic,
  LuSparkles,
  LuTarget,
  LuZap,
} from "react-icons/lu";
import { Logo } from "@/components/app-shell";
import { Words } from "@/components/ui/primitives";
import { LevelBadge } from "@/components/level-badge";
import { CountUp, Reveal } from "@/components/reveal";
import { homeFor, useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";

export default function LandingPage() {
  return (
    <div className="overflow-x-hidden bg-white">
      <Nav />
      <Hero />
      <TopicMarquee />
      <Features />
      <HowItWorks />
      <ReportPreview />
      <Stats />
      <FinalCta />
      <Footer />
    </div>
  );
}

/* ---------------- Nav ---------------- */

function Nav() {
  const { user, ready } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-all duration-300",
        scrolled ? "bg-white/80 shadow-soft backdrop-blur-md" : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <Link href="/">
          <Logo />
        </Link>
        <nav className="hidden flex-1 items-center gap-6 text-[13px] font-medium text-ink-soft md:flex">
          <a href="#features" className="transition hover:text-brand-600">
            Features
          </a>
          <a href="#how" className="transition hover:text-brand-600">
            How it works
          </a>
          <a href="#report" className="transition hover:text-brand-600">
            Feedback
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {ready && user ? (
            <Link
              href={homeFor(user)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-[13px] font-medium text-white shadow-brand transition hover:-translate-y-0.5 hover:bg-brand-700"
            >
              Go to {user.role === "admin" ? "Admin panel" : "Dashboard"} <LuArrowRight className="size-3.5" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-medium text-ink transition hover:bg-brand-50 hover:text-brand-700"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-[13px] font-medium text-white shadow-brand transition hover:-translate-y-0.5 hover:bg-brand-700"
              >
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ---------------- Hero ---------------- */

function Hero() {
  return (
    <section className="relative pt-28 pb-16 sm:pt-32 lg:pb-24">
      {/* background */}
      <div className="pointer-events-none absolute inset-0 -z-0 overflow-hidden">
        <div className="animate-blob absolute -top-24 -left-24 size-[460px] rounded-full bg-brand-200/70 blur-3xl" />
        <div className="animate-blob absolute top-20 -right-24 size-[420px] rounded-full bg-sun-200/70 blur-3xl [animation-delay:-5s]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(8_124_145/0.08)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <div className="animate-pop inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-brand-700 shadow-soft ring-1 ring-brand-100">
            <LuSparkles className="size-3.5 text-sun-500" /> Your AI speaking coach
          </div>
          <h1 className="mt-5 text-4xl leading-[1.1] font-semibold tracking-tight sm:text-5xl">
            <Words text="Speak English." delay={100} step={110} />
            <br />
            <Words text="Have fun" delay={330} step={110} />
            <Words text="doing it." delay={560} step={110} className="text-brand-600" />
          </h1>
          <p className="animate-rise mt-5 max-w-md text-[15px] leading-relaxed text-ink-soft [animation-delay:160ms]">
            Pick a topic, answer out loud and get an IELTS-style score in seconds — with every mispronounced word and
            grammar slip pointed out.
          </p>
          <div className="animate-rise mt-8 flex flex-wrap items-center gap-3 [animation-delay:240ms]">
            <Link
              href="/signup"
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-semibold text-white shadow-brand transition hover:-translate-y-0.5 hover:bg-brand-700"
            >
              Start speaking — it&apos;s free
              <LuArrowRight className="size-4 transition group-hover:translate-x-1" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl bg-white px-5 text-sm font-medium text-ink ring-1 ring-ink/10 transition hover:ring-brand-300"
            >
              I already have an account
            </Link>
          </div>
          <div className="animate-rise mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-soft [animation-delay:320ms]">
            {["IELTS-style band score", "Word-by-word feedback", "Earn XP as you learn"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <span className="flex size-4 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                  <LuCheck className="size-2.5" />
                </span>
                {t}
              </span>
            ))}
          </div>
        </div>

        <HeroDemo />
      </div>
    </section>
  );
}

const DEMO = [
  {
    topic: "Your hometown",
    question: "What is your hometown known for?",
    tokens: [
      { t: "My hometown is " },
      { t: "famous", k: "pron", fix: "/ˈfeɪməs/" },
      { t: " for tea gardens and " },
      { t: "it have many hills", k: "gram", fix: "it has many hills" },
      { t: "." },
    ],
  },
  {
    topic: "Job interview",
    question: "Why do you want this job?",
    tokens: [
      { t: "I am " },
      { t: "very much interested for", k: "gram", fix: "very interested in" },
      { t: " this role because I love solving " },
      { t: "problems", k: "pron", fix: "/ˈprɒbləmz/" },
      { t: "." },
    ],
  },
  {
    topic: "Ordering food",
    question: "What would you like to order?",
    tokens: [
      { t: "I'd like the chicken curry and could we see the " },
      { t: "dessert", k: "pron", fix: "/dɪˈzɜːt/" },
      { t: " menu? " },
      { t: "Can you give me water", k: "gram", fix: "Could I have some water" },
      { t: "?" },
    ],
  },
] as { topic: string; question: string; tokens: { t: string; k?: "pron" | "gram"; fix?: string }[] }[];

/** Animated product demo: waveform → typed transcript → highlights → score. */
function HeroDemo() {
  const [idx, setIdx] = useState(0);
  const [chars, setChars] = useState(0);
  const [phase, setPhase] = useState<"typing" | "marked">("typing");
  const demo = DEMO[idx];
  const total = demo.tokens.reduce((s, x) => s + x.t.length, 0);

  useEffect(() => {
    if (phase === "typing") {
      if (chars < total) {
        const t = setTimeout(() => setChars((c) => c + 1), 32);
        return () => clearTimeout(t);
      }
      const t = setTimeout(() => setPhase("marked"), 400);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setIdx((i) => (i + 1) % DEMO.length);
      setChars(0);
      setPhase("typing");
    }, 3800);
    return () => clearTimeout(t);
  }, [chars, phase, total]);

  let left = chars;
  return (
    <div className="relative mx-auto w-full max-w-md lg:max-w-none">
      <div className="animate-morph pointer-events-none absolute -inset-8 bg-brand-100/80" />
      <div className="animate-morph pointer-events-none absolute -right-10 -bottom-10 size-40 bg-sun-200/70 [animation-delay:-4s]" />
      <div className="animate-pop relative rounded-3xl bg-white p-5 shadow-lift ring-1 ring-ink/5 [animation-delay:200ms]">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">Topic</div>
            <div key={demo.topic} className="animate-rise text-sm font-semibold">
              {demo.topic}
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-600">
            <span className="size-1.5 animate-pulse rounded-full bg-rose-500" /> Recording
          </span>
        </div>
        <p key={demo.question} className="animate-rise mt-3 rounded-xl bg-canvas px-3 py-2 text-[13px] text-ink-soft">
          {demo.question}
        </p>

        {/* mic + waveform */}
        <div className="mt-4 flex items-center gap-4">
          <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-brand">
            <span className="animate-pulse-ring absolute inset-0 rounded-full bg-brand-300" />
            <LuMic className="relative size-5" />
          </span>
          <div className="flex h-10 flex-1 items-center gap-[3px]">
            {Array.from({ length: 34 }).map((_, i) => (
              <span
                key={i}
                className={cn(
                  "h-full flex-1 origin-center rounded-full",
                  phase === "typing" ? "animate-wave bg-brand-400" : "scale-y-[0.2] bg-brand-200 transition",
                )}
                style={{ animationDelay: `${(i % 9) * 0.09}s` }}
              />
            ))}
          </div>
        </div>

        {/* transcript */}
        <div className="mt-4 min-h-[88px] rounded-xl border border-dashed border-brand-200 p-3 text-sm leading-7">
          {demo.tokens.map((tok, i) => {
            if (left <= 0) return null;
            const shown = tok.t.slice(0, left);
            left -= tok.t.length;
            const marked = phase === "marked" && tok.k;
            return (
              <span key={i} className="relative">
                <span
                  className={cn(
                    "transition-all duration-500",
                    marked &&
                      tok.k === "pron" &&
                      "underline decoration-rose-400 decoration-wavy decoration-2 underline-offset-4",
                    marked && tok.k === "gram" && "rounded bg-sun-200 px-0.5",
                  )}
                >
                  {shown}
                </span>
                {marked && (
                  <span className="animate-pop ml-1 inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
                    {tok.k === "gram" && <LuArrowRight className="size-2.5" />}
                    {tok.fix}
                  </span>
                )}
              </span>
            );
          })}
          {phase === "typing" && (
            <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-brand-600" />
          )}
        </div>
      </div>

      {/* floating pieces */}
      <div className="animate-float absolute -top-12 right-10 rounded-2xl bg-white p-3 shadow-lift ring-1 ring-ink/5 sm:-top-14 sm:right-16">
        <div className="text-[10px] text-ink-faint">Overall band</div>
        <div className="flex items-center gap-2">
          <span className="text-xl font-semibold">6.5</span>
          <LevelBadge level="B2" size="xs" />
        </div>
      </div>
      {phase === "marked" && (
        <div
          key={idx}
          className="animate-pop absolute -bottom-5 left-6 flex items-center gap-1.5 rounded-full bg-sun-400 px-3.5 py-1.5 text-sm font-semibold text-ink shadow-lift"
        >
          <LuZap className="size-4 fill-ink" /> +130 XP
        </div>
      )}
      <div className="animate-float absolute -bottom-8 -right-2 hidden items-center gap-2 rounded-2xl bg-ink px-3 py-2 text-xs text-white shadow-lift [animation-delay:2s] sm:flex">
        <LuTarget className="size-4 text-sun-300" /> Pronunciation <b className="font-semibold text-sun-300">82</b>
      </div>
    </div>
  );
}

/* ---------------- Topic marquee ---------------- */

const TOPICS = [
  "Job interview",
  "Ordering food",
  "Airport check-in",
  "Your hometown",
  "Small talk",
  "Presentations",
  "Phone calls",
  "Travel plans",
  "Hobbies",
  "Customer support",
  "Technology",
  "Healthy habits",
];

function TopicMarquee() {
  return (
    <div className="relative border-y border-line bg-canvas py-4 [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
      <div className="animate-marquee flex w-max gap-3">
        {[...TOPICS, ...TOPICS].map((t, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-[13px] font-medium text-ink-soft ring-1 ring-ink/5"
          >
            <span className={cn("size-1.5 rounded-full", i % 3 === 0 ? "bg-sun-400" : "bg-brand-400")} />
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Features ---------------- */

function Features() {
  const items = [
    {
      icon: LuMic,
      title: "Speech Analyzer",
      text: "Get a random topic with a few questions. Answer them all in one recording and see your band score, 8 skill scores and every mistake.",
      art: (
        <div className="flex h-14 items-center gap-[3px]">
          {Array.from({ length: 26 }).map((_, i) => (
            <span
              key={i}
              className="animate-wave h-full flex-1 origin-center rounded-full bg-brand-300 group-hover:bg-brand-500"
              style={{ animationDelay: `${(i % 7) * 0.1}s` }}
            />
          ))}
        </div>
      ),
    },
    {
      icon: LuMessagesSquare,
      title: "Role Play",
      text: "Chat with AI in real situations — a job interview, a restaurant, an airport. Reply with your voice and get sample answers.",
      art: (
        <div className="space-y-1.5">
          <div className="w-3/4 rounded-xl rounded-bl-sm bg-canvas px-3 py-1.5 text-[11px] text-ink-soft">
            Where are you flying today?
          </div>
          <div className="ml-auto flex w-2/3 items-center gap-1 rounded-xl rounded-br-sm bg-brand-600 px-3 py-2">
            {Array.from({ length: 14 }).map((_, i) => (
              <span
                key={i}
                className="animate-wave h-3 flex-1 rounded-full bg-white/80"
                style={{ animationDelay: `${i * 0.07}s` }}
              />
            ))}
          </div>
        </div>
      ),
    },
    {
      icon: LuBookOpen,
      title: "Courses",
      text: "Follow lessons your teacher or company assigns. Each topic gives you a report so you can see your progress step by step.",
      art: (
        <div className="space-y-2">
          {[
            ["Introducing yourself", 100],
            ["Talking about work", 60],
            ["Closing the interview", 25],
          ].map(([l, v]) => (
            <div key={l as string}>
              <div className="flex justify-between text-[11px] text-ink-soft">
                <span>{l}</span>
                <span>{v}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-ink/[0.06]">
                <div className="bar-fill h-full rounded-full bg-brand-500" style={{ ["--w" as string]: `${v}%` }} />
              </div>
            </div>
          ))}
        </div>
      ),
    },
  ];
  return (
    <section id="features" className="scroll-mt-20 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="mx-auto max-w-xl text-center">
          <div className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Three ways to practise</div>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Everything you need to speak better</h2>
          <p className="mt-3 text-sm text-ink-soft">Short, playful sessions that fit into a coffee break.</p>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {items.map((it, i) => (
            <Reveal key={it.title} delay={i * 120}>
              <div className="group card tilt h-full p-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition duration-300 group-hover:-rotate-6 group-hover:bg-brand-600 group-hover:text-white">
                  <it.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{it.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{it.text}</p>
                <div className="mt-5 rounded-xl bg-canvas/60 p-3">{it.art}</div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- How it works ---------------- */

function HowItWorks() {
  const steps = [
    { icon: LuSparkles, title: "Pick a topic", text: "AI gives you a fun topic with 3–5 questions." },
    { icon: LuMic, title: "Say it out loud", text: "Answer every question in one recording." },
    { icon: LuChartBar, title: "Get your feedback", text: "See your level, scores and what to fix next." },
  ];
  return (
    <section id="how" className="scroll-mt-20 bg-canvas py-20 sm:py-24">
      <div className="mx-auto max-w-5xl px-5">
        <Reveal className="text-center">
          <div className="text-xs font-semibold tracking-wider text-brand-600 uppercase">How it works</div>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Three steps. About five minutes.</h2>
        </Reveal>
        <div className="relative mt-14 grid gap-10 md:grid-cols-3 md:gap-6">
          <div className="absolute top-7 right-[16%] left-[16%] hidden border-t-2 border-dashed border-brand-200 md:block" />
          {steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 150} className="relative text-center">
              <div className="relative mx-auto flex size-14 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-soft ring-1 ring-brand-100">
                <s.icon className="size-6" />
                <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-sun-400 text-xs font-semibold text-ink">
                  {i + 1}
                </span>
              </div>
              <h3 className="mt-4 text-base font-semibold">{s.title}</h3>
              <p className="mx-auto mt-1 max-w-[220px] text-[13px] text-ink-soft">{s.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Report preview ---------------- */

function ReportPreview() {
  const criteria: [string, number][] = [
    ["Fluency & Coherence", 6.5],
    ["Lexical Resource", 6.0],
    ["Grammar", 5.5],
    ["Pronunciation", 7.0],
  ];
  return (
    <section id="report" className="scroll-mt-20 py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-2">
        <Reveal>
          <div className="text-xs font-semibold tracking-wider text-brand-600 uppercase">Your feedback report</div>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight">Know exactly what to fix</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-soft">
            Every session ends with a clear report: your CEFR level, an estimated IELTS and TOEFL score, four IELTS
            criteria, eight skill scores and tips ordered by what matters most.
          </p>
          <ul className="mt-6 space-y-3 text-[13px]">
            {[
              "Tap any red word to hear the correct pronunciation",
              "Grammar slips come with the corrected sentence",
              "Track your progress from day one on your profile",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-sun-300 text-ink">
                  <LuCheck className="size-3" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal delay={150}>
          <div className="relative">
            <div className="animate-blob absolute -inset-6 -z-0 rounded-[2rem] bg-brand-100/70 blur-2xl" />
            <div className="relative rounded-3xl bg-white p-6 shadow-lift ring-1 ring-ink/5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-ink-faint">Speech Analyzer · Your hometown</div>
                  <div className="text-base font-semibold">Feedback report</div>
                </div>
                <LevelBadge level="B2" size="md" />
              </div>
              <div className="mt-5 grid grid-cols-[auto_1fr] items-center gap-6">
                <div className="relative flex size-24 items-center justify-center">
                  <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
                    <circle cx="50" cy="50" r="44" fill="none" stroke="#d9f5f5" strokeWidth="8" />
                    <circle
                      cx="50"
                      cy="50"
                      r="44"
                      fill="none"
                      stroke="#087c91"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray="276"
                      className="ring-fill"
                      style={{ ["--off" as string]: "92" }}
                    />
                  </svg>
                  <span className="text-2xl font-semibold">
                    <CountUp to={6.5} decimals={1} />
                  </span>
                </div>
                <div className="space-y-3">
                  {criteria.map(([l, v]) => (
                    <div key={l}>
                      <div className="flex justify-between text-xs">
                        <span className="text-ink-soft">{l}</span>
                        <b className="font-semibold">{v.toFixed(1)}</b>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-ink/[0.06]">
                        <div
                          className="bar-fill h-full rounded-full bg-brand-600"
                          style={{ ["--w" as string]: `${(v / 9) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-canvas p-3 text-[13px] leading-7">
                The most memorable trip was to Cox&apos;s Bazar.{" "}
                <span className="rounded bg-sun-200 px-0.5">We goes there</span>
                <span className="ml-1 text-[11px] text-emerald-700">→ We went there</span> and the{" "}
                <span className="underline decoration-rose-400 decoration-wavy underline-offset-4">weather</span> was
                perfect.
              </div>
              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="text-ink-faint">Estimated IELTS 6.5 · TOEFL 79</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-sun-100 px-2 py-0.5 font-semibold text-sun-700">
                  <LuZap className="size-3 fill-sun-500" /> +130 XP
                </span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ---------------- Stats ---------------- */

function Stats() {
  const stats: { to: number; suffix?: string; label: string }[] = [
    { to: 8, label: "skills scored every session" },
    { to: 4, label: "official IELTS criteria" },
    { to: 3, label: "ways to practise" },
    { to: 5, suffix: " min", label: "for a full session" },
  ];
  return (
    <section className="bg-canvas py-14">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-8 px-5 text-center md:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 100}>
            <div className="text-3xl font-semibold text-brand-600">
              <CountUp to={s.to} suffix={s.suffix} />
            </div>
            <div className="mt-1 text-xs text-ink-soft">{s.label}</div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/* ---------------- Final CTA ---------------- */

function FinalCta() {
  return (
    <section className="py-20 sm:py-24">
      <Reveal className="mx-auto max-w-5xl px-5">
        <div className="relative overflow-hidden rounded-3xl bg-brand-600 px-6 py-14 text-center text-white sm:px-12">
          <div className="animate-blob pointer-events-none absolute -top-20 -left-10 size-72 rounded-full bg-brand-400/50 blur-3xl" />
          <div className="animate-blob pointer-events-none absolute -right-10 -bottom-24 size-72 rounded-full bg-sun-400/40 blur-3xl [animation-delay:-7s]" />
          <span className="animate-float relative mx-auto block size-16">
            <span className="animate-morph flex size-16 items-center justify-center bg-brand-400 text-brand-900">
              <LuMic className="size-6" />
            </span>
          </span>
          <h2 className="relative mt-5 text-3xl font-semibold tracking-tight">Ready to hear yourself improve?</h2>
          <p className="relative mx-auto mt-3 max-w-md text-sm text-white/75">
            Create a free account and finish your first session in about five minutes.
          </p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/signup"
              className="group inline-flex h-12 items-center gap-2 rounded-xl bg-sun-400 px-6 text-sm font-semibold text-ink transition hover:-translate-y-0.5 hover:bg-sun-300"
            >
              Register for free <LuArrowRight className="size-4 transition group-hover:translate-x-1" />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 items-center rounded-xl bg-white/10 px-5 text-sm font-medium text-white ring-1 ring-white/25 transition hover:bg-white/20"
            >
              Sign in
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line py-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 text-xs text-ink-faint sm:flex-row">
        <Logo />
        <span>© {new Date().getFullYear()} Speakly · Learn English the fun way</span>
      </div>
    </footer>
  );
}
