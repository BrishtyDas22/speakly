"use client";

import { roleVerdict } from "@/lib/role-target";
import type { Report } from "@/lib/types";

/** How this report compares with what the learner's job role needs. Shown only for "My role" reports. */
export function RoleTargetCard({ report }: { report: Report }) {
  const verdict = roleVerdict(report);
  if (!verdict || !report.roleTarget) return null;
  const { role, level } = report.roleTarget;

  return (
    <section className="card p-5">
      <p className="text-[11px] uppercase text-ink-faint">
        Target for {role} · {level}
      </p>
      <p
        className={`mt-1 text-base font-semibold ${verdict.met ? "text-emerald-700" : verdict.met === false ? "text-amber-800" : "text-ink-soft"}`}
      >
        {verdict.met ? "Ready for your role" : verdict.met === false ? "Practise more for your role" : "Not judged yet"}
      </p>
      <p className="mt-1 text-[13px] text-ink-soft">
        Yours: <b>{verdict.yours}</b> · Target: <b>{verdict.target}</b>
      </p>
      {verdict.advice.map((line) => (
        <p key={line} className="mt-2 text-[13px] text-ink-soft">
          {line}
        </p>
      ))}
      <p className="mt-2 text-[11px] text-ink-faint">An estimate to guide practice, not a job assessment.</p>
    </section>
  );
}
