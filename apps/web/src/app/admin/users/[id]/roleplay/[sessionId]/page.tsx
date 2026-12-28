"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { LuArrowLeft } from "react-icons/lu";
import { AssessmentPanel } from "@/components/assessment-panel";
import { getUserRoleplayResult } from "@/lib/admin-api";

/** The panel waits for a missing report, which fits the learner's own page only; here it says so and stops. */
async function loadReport(userId: string, sessionId: string) {
  const result = await getUserRoleplayResult(userId, sessionId);
  if (!result.report) throw new Error("No report yet for this session.");
  return result;
}

/** One learner's Role Play feedback report, for the admin. Real data only. */
export default function AdminRoleplayReportPage() {
  const { id, sessionId } = useParams<{ id: string; sessionId: string }>();
  return (
    <div className="space-y-6">
      <Link
        href={`/admin/users/${id}`}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <LuArrowLeft className="size-4" /> Back to user
      </Link>
      <header>
        <p className="text-xs font-semibold tracking-wide text-ink-soft uppercase">Role Play</p>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Feedback report</h1>
      </header>
      <AssessmentPanel chatId={sessionId} load={() => loadReport(id, sessionId)} />
    </div>
  );
}
