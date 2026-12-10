"use client";

import { useEffect, useState } from "react";
import { LuCheck } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { Spinner } from "./ui/primitives";

const STEPS = ["Processing audio", "Checking pronunciation", "Calculating scores"];

/** Full-screen loader shown while a session is analysed. */
export function AnalyzingLoader({ open, stepMs = 1150 }: { open: boolean; stepMs?: number }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!open) return;
    setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(STEPS.length - 1, s + 1)), stepMs);
    return () => clearInterval(t);
  }, [open, stepMs]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/85 p-6 backdrop-blur-md"
      role="alert"
      aria-live="polite"
    >
      <div className="animate-rise w-full max-w-sm text-center">
        <div className="relative mx-auto mb-6 size-16">
          <div className="animate-pulse-ring absolute inset-0 rounded-full bg-brand-300" />
          <div className="animate-pulse-ring absolute inset-0 rounded-full bg-sun-300 [animation-delay:0.8s]" />
          <div className="relative flex size-16 items-center justify-center rounded-full bg-brand-600 shadow-brand">
            <div className="flex h-6 items-end gap-1">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="w-1 animate-pulse rounded-full bg-white"
                  style={{ height: `${[40, 75, 100, 65, 45][i]}%`, animationDelay: `${i * 0.12}s` }}
                />
              ))}
            </div>
          </div>
        </div>
        <h2 className="font-display text-xl font-semibold">Analysing your answers</h2>
        <p className="mt-1 text-sm text-ink-soft">This usually takes a few seconds.</p>
        <ol className="mx-auto mt-7 w-fit space-y-3 text-left">
          {STEPS.map((s, i) => (
            <li
              key={s}
              className={cn(
                "flex items-center gap-3 text-sm transition",
                i > step ? "text-ink-faint" : "font-semibold text-ink",
              )}
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center rounded-full",
                  i < step ? "bg-emerald-500 text-white" : i === step ? "bg-brand-100 text-brand-700" : "bg-ink/5",
                )}
              >
                {i < step ? <LuCheck className="size-3.5" /> : i === step ? <Spinner className="size-3.5" /> : null}
              </span>
              {s}
              {i === step && "…"}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
