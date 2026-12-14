"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { LuArrowLeft, LuClipboardList, LuEye } from "react-icons/lu";
import { FeedbackReport } from "@/components/feedback-report";
import { ReportSkeleton } from "@/components/report-utils";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useQuery } from "@/lib/hooks";
import { getUserReportAction } from "@/lib/admin-api";

// Admin's read-only view of a user's Feedback Report.
export default function AdminReportPage() {
  const { id, reportId } = useParams<{ id: string; reportId: string }>();
  const { data, loading, error, reload } = useQuery(async () => {
    const report = await getUserReportAction(id, reportId);
    if (!report) throw new Error("This report doesn't exist.");
    return report;
  }, [id, reportId]);
  const empty = data && data.ielts === null && !data.questions.length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/admin/users/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <LuArrowLeft className="size-4" /> Back to user
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink-soft">
          <LuEye className="size-3.5" /> Read-only
        </span>
      </div>
      {loading && <ReportSkeleton />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {empty && (
        <div className="card">
          <EmptyState icon={LuClipboardList} title="No data yet" />
        </div>
      )}
      {/* The shared view needs a TOEFL score whenever it draws the score cards. */}
      {data && !empty && <FeedbackReport report={data.toefl === null ? { ...data, criteria: null } : data} readOnly />}
    </div>
  );
}
