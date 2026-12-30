"use client";

import { useParams, useRouter } from "next/navigation";
import { LuLayoutDashboard, LuMessageSquareText, LuRotateCcw } from "react-icons/lu";
import { AssessmentPanel } from "@/components/assessment-panel";
import { ReportSkeleton } from "@/components/report-utils";
import { Button } from "@/components/ui/primitives";
import { ErrorState } from "@/components/ui/states";
import { nothingAnswered } from "@/lib/chat-state";
import { useQuery } from "@/lib/hooks";
import { formatDate } from "@/lib/level";
import { roleplayApi } from "@/lib/mock/api";
import { ROLEPLAY_REAL } from "@/lib/roleplay-api";

/**
 * Feedback page of one real Role Play session, opened from the dashboard. It shows only what the assessment
 * service measured (see AssessmentPanel); the sample report of the demo mock lives at /app/report/<id>.
 */
export default function RoleplayFeedbackPage() {
  const { chatId } = useParams<{ chatId: string }>();
  const router = useRouter();
  const { data: chat, loading, error, reload } = useQuery(() => roleplayApi.get(chatId), [chatId]);

  if (!ROLEPLAY_REAL) {
    return <ErrorState message="This page needs the real Role Play backend (NEXT_PUBLIC_ROLEPLAY_API=real)." />;
  }
  if (loading) return <ReportSkeleton />;
  if (error || !chat) return <ErrorState message={error ?? "Chat not found."} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <header className="card animate-rise flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-ink-faint">
            <span className="font-medium text-ink-soft">Role Play</span>·<span>{formatDate(chat.createdAt, true)}</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{chat.scenario}</h1>
          <p className="mt-0.5 text-[13px] text-ink-soft">Feedback report · {chat.questions.length} questions</p>
        </div>
        <Button variant="secondary" onClick={() => router.push(`/app/roleplay?chat=${chat.id}`)}>
          <LuMessageSquareText className="size-3.5" /> View chat
        </Button>
      </header>

      {nothingAnswered(chat) ? (
        <section className="card flex flex-col items-start gap-3 p-5 text-[13px] text-ink-soft">
          No question was answered in this chat, so there is no feedback to show.
          <Button size="sm" onClick={() => router.push(`/app/roleplay?chat=${chat.id}`)}>
            <LuRotateCcw className="size-3.5" /> Open the chat
          </Button>
        </section>
      ) : (
        <AssessmentPanel chatId={chat.id} />
      )}

      <div className="flex flex-col gap-2 pb-4 sm:flex-row sm:justify-center">
        <Button onClick={() => router.push("/app/roleplay")}>
          <LuRotateCcw className="size-3.5" /> Try again
        </Button>
        <Button variant="secondary" onClick={() => router.push("/app")}>
          <LuLayoutDashboard className="size-3.5" /> Back to Dashboard
        </Button>
      </div>
    </div>
  );
}
