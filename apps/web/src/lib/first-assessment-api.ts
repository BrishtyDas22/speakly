// The first assessment (apps/api/src/modules/first-assessment). Real API only: it needs the speech services.

export interface AssessmentResult {
  summary: {
    level: string;
    score: number;
    fluency: number;
    grammar: number;
    vocabulary: number;
    sure: boolean;
  };
  reasons: { area: string; score: number; why: string[] }[];
  answers: { question: string; text: string; corrections: { said: string; better: string }[] }[];
}

export interface AssessmentState {
  done: boolean;
  seconds: number;
  questions: string[];
  answered: boolean[];
  result: AssessmentResult | null;
}

/** `down` is true when the problem is on our side, so the learner must not be locked out for it. */
export class AssessmentError extends Error {
  constructor(
    message: string,
    readonly down: boolean,
  ) {
    super(message);
  }
}

async function call(path: string, init?: RequestInit): Promise<AssessmentState> {
  const res = await fetch(`/api/assessment${path}`, { cache: "no-store", credentials: "same-origin", ...init }).catch(
    () => null,
  );
  if (!res) throw new AssessmentError("Couldn't reach the server.", true);
  if (res.ok) return (await res.json()) as AssessmentState;
  const data = (await res.json().catch(() => null)) as { message?: string; error?: { message?: string } } | null;
  const message = data?.error?.message ?? data?.message ?? "Something went wrong. Please try again.";
  throw new AssessmentError(message, res.status >= 500);
}

export const assessmentApi = {
  me: () => call("/me"),
  answer: (index: number, audio: Blob) => {
    const form = new FormData();
    form.append("audio", audio, "answer.webm");
    return call(`/answers/${index}`, { method: "POST", body: form });
  },
  finish: () => call("/finish", { method: "POST" }),
};

/** "Continue for now", offered only when our system failed. Cleared at logout, so the next login asks again. */
export const LATER_KEY = "speakly.assessment.later";
