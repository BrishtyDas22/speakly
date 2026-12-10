"use client";

import { useParams, useRouter } from "next/navigation";
import { Confetti } from "@/components/confetti";
import { FeedbackReport } from "@/components/feedback-report";
import { ReportSkeleton, tryAgainHref } from "@/components/report-utils";
import { ErrorState } from "@/components/ui/states";
import { useCurrentUser } from "@/lib/auth";
import { useQuery, useSearchParam } from "@/lib/hooks";
import { userApi } from "@/lib/mock/api";

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const user = useCurrentUser();
  const router = useRouter();
  const isNew = useSearchParam("new") === "1"; // just finished → celebrate
  const { data, loading, error, reload } = useQuery(() => userApi.report(id, user.id), [id, user.id]);

  if (loading) return <ReportSkeleton />;
  if (error || !data) return <ErrorState message={error ?? "Report not found."} onRetry={reload} />;

  return (
    <>
      <Confetti fire={isNew} />
      <FeedbackReport
        report={data}
        onTryAgain={() => router.push(tryAgainHref(data))}
        onBack={() => router.push("/app")}
      />
    </>
  );
}
