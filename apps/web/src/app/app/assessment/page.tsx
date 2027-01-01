"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LuArrowRight, LuMic, LuSquare } from "react-icons/lu";
import { Logo } from "@/components/app-shell";
import { LevelBadge } from "@/components/level-badge";
import { ScaleLine } from "@/components/score-card";
import { MicHelp, RecDot, useRecorder, Waveform } from "@/components/mic-recorder";
import { Button, ButtonLink, ProgressBar, Spinner } from "@/components/ui/primitives";
import { useAuth, useCurrentUser } from "@/lib/auth";
import { AssessmentError, assessmentApi, LATER_KEY, type AssessmentState } from "@/lib/first-assessment-api";
import { formatClock } from "@/lib/level";
import { scaleOf } from "@/lib/scoring";

export default function FirstAssessmentPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const { logout } = useAuth();
  const [state, setState] = useState<AssessmentState | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; down: boolean } | null>(null);
  const [retry, setRetry] = useState<(() => void) | null>(null);

  const index = state ? state.answered.indexOf(false) : -1;

  /** Runs one server step. When our system fails, the same step can be tried again. */
  const run = async (step: () => Promise<AssessmentState>) => {
    setBusy(true);
    setProblem(null);
    try {
      let next = await step();
      if (!next.done && next.answered.every(Boolean)) next = await assessmentApi.finish();
      setState(next);
    } catch (e) {
      const down = e instanceof AssessmentError ? e.down : true;
      setProblem({ message: e instanceof Error ? e.message : "Something went wrong.", down });
      setRetry(() => () => void run(step));
    } finally {
      setBusy(false);
    }
  };

  const recorder = useRecorder((r) => {
    if (!r.url) return;
    const url = r.url;
    const question = index;
    void run(async () => assessmentApi.answer(question, await fetch(url).then((res) => res.blob())));
  });

  useEffect(() => {
    // All four may already be answered (the last step failed last time): then finish.
    void run(() => assessmentApi.me());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { status, elapsed, stop } = recorder;
  const limit = state?.seconds ?? 40;
  useEffect(() => {
    if (status === "recording" && elapsed >= limit) stop();
  }, [status, elapsed, limit, stop]);

  const later = () => {
    sessionStorage.setItem(LATER_KEY, user.id);
    router.push("/app");
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between">
        <Logo />
        <button onClick={() => void logout()} className="text-sm font-semibold text-ink-soft hover:text-ink">
          Logout
        </button>
      </div>

      {problem && (
        <div role="alert" className="card mb-5 p-5">
          <p className="text-sm font-semibold text-rose-700">{problem.message}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {problem.down && retry && <Button onClick={retry}>Try again</Button>}
            {problem.down && (
              <Button variant="secondary" onClick={later}>
                Continue for now
              </Button>
            )}
          </div>
          {problem.down && <p className="mt-2 text-xs text-ink-faint">We will ask you again next time you log in.</p>}
        </div>
      )}

      {busy && (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <Spinner className="size-7 text-brand-600" />
          <p className="text-sm text-ink-soft">Checking your answer. This can take a minute.</p>
        </div>
      )}

      {!busy && state && !state.done && index >= 0 && !problem?.down && (
        <div className="card p-6">
          <p className="text-xs font-semibold tracking-wide text-ink-faint uppercase">
            First assessment · question {index + 1} of {state.questions.length}
          </p>
          <ProgressBar value={(index / state.questions.length) * 100} className="mt-2 h-1.5" />
          <h1 className="mt-5 font-display text-xl font-semibold">{state.questions[index]}</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Answer out loud in English. You have {limit} seconds. Your voice is not saved.
          </p>
          <div className="mt-6">
            {status === "denied" || status === "unsupported" ? (
              <MicHelp status={status} />
            ) : status === "recording" ? (
              <div className="flex items-center gap-3">
                <Button onClick={stop}>
                  <LuSquare className="size-4" /> Stop
                </Button>
                <RecDot />
                <span className="text-sm font-semibold tabular-nums">
                  {formatClock(elapsed)} / {formatClock(limit)}
                </span>
                <Waveform analyser={recorder.analyser} className="min-w-0 flex-1" />
              </div>
            ) : (
              <Button size="lg" onClick={recorder.start} loading={status === "requesting"}>
                <LuMic className="size-5" /> Start speaking
              </Button>
            )}
            {recorder.tooShort && <p className="mt-2 text-sm text-amber-700">Please say a bit more.</p>}
          </div>
        </div>
      )}

      {state?.done && state.result && (
        <div className="space-y-5">
          <div className="card p-6 text-center">
            <h1 className="font-display text-xl font-semibold">Your result</h1>
            <div className="mt-4 flex items-center justify-center gap-4">
              <LevelBadge level={scaleOf(state.result.summary.score).cefr} size="lg" />
              <div className="text-left">
                <div className="text-2xl font-semibold tabular-nums">{state.result.summary.score} / 100</div>
                <ScaleLine score={state.result.summary.score} />
              </div>
            </div>
            {!state.result.summary.sure && (
              <p className="mt-3 text-sm text-amber-700">You did not say much, so we are not sure about this level.</p>
            )}
            <p className="mt-3 text-xs text-ink-faint">
              This level is a rough guess from four short answers, not an official test.
            </p>
            <ButtonLink href="/app" className="mt-4" size="lg">
              Go to my dashboard <LuArrowRight className="size-4" />
            </ButtonLink>
          </div>

          <div className="card p-6">
            <h2 className="font-display text-base font-semibold">Why you got these scores</h2>
            <div className="mt-3 space-y-3">
              {state.result.reasons.map((r) => (
                <div key={r.area}>
                  <div className="flex justify-between text-sm font-semibold">
                    <span>{r.area}</span>
                    <span className="tabular-nums">{r.score} / 100</span>
                  </div>
                  <ProgressBar value={r.score} className="mt-1 h-1.5" />
                  {r.why.map((w) => (
                    <p key={w} className="mt-1 text-[13px] text-ink-soft">
                      {w}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <h2 className="font-display text-base font-semibold">What we heard</h2>
            {state.result.answers.map((a) => (
              <div key={a.question} className="mt-4">
                <p className="text-sm font-semibold">{a.question}</p>
                <p className="mt-1 text-sm text-ink-soft">{a.text}</p>
                {a.corrections.map((c, i) => (
                  <p key={i} className="mt-1 text-[13px]">
                    <span className="text-rose-700 line-through">{c.said}</span>{" "}
                    <span className="font-semibold text-emerald-700">{c.better}</span>
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
