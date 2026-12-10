import type { Report } from "@/lib/types";
import { Skeleton } from "./ui/states";

export function tryAgainHref(r: Report) {
  if (r.type === "roleplay") return "/app/roleplay";
  if (r.type === "course" && r.courseId && r.topicId) return `/app/speech?course=${r.courseId}&topic=${r.topicId}`;
  return "/app/speech";
}

export function ReportSkeleton() {
  return (
    <div className="space-y-6" aria-busy aria-label="Loading report">
      <Skeleton className="h-44 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
