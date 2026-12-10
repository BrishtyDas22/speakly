"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  LuArrowDown,
  LuArrowUp,
  LuChevronLeft,
  LuChevronRight,
  LuChevronsUpDown,
  LuSearch,
  LuUsers,
} from "react-icons/lu";
import { LevelBadge } from "@/components/level-badge";
import { Avatar, Chip, inputClass, PageHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { adminApi, type Snapshot, type UserRow } from "@/lib/mock/api";

type SortKey = "name" | "team" | "first" | "current" | "improvement" | "activities" | "xp";
const PAGE_SIZE = 20;

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "name", label: "User name" },
  { key: "team", label: "Team" },
  { key: "first", label: "Previous progress" },
  { key: "current", label: "Current progress" },
  { key: "improvement", label: "Improvement" },
  { key: "activities", label: "Total activities", className: "text-right" },
  { key: "xp", label: "Total XP", className: "text-right" },
];

function sortValue(r: UserRow, k: SortKey): string | number {
  switch (k) {
    case "name":
      return r.user.name.toLowerCase();
    case "team":
      return r.team?.name.toLowerCase() ?? "~";
    case "first":
      return r.first?.ielts ?? -1;
    case "current":
      return r.current?.ielts ?? -1;
    case "improvement":
      return r.improvement ?? -99;
    case "activities":
      return r.activities;
    case "xp":
      return r.xp;
  }
}

export default function AdminUsersPage() {
  const { data, loading, error, reload } = useQuery(() => adminApi.users(), []);
  const teams = useQuery(() => adminApi.teams(), []);
  const [q, setQ] = useState("");
  const [team, setTeam] = useState("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "xp", dir: -1 });
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    if (!data) return [];
    const term = q.trim().toLowerCase();
    return data
      .filter((r) => r.user.name.toLowerCase().includes(term))
      .filter((r) => (team === "all" ? true : team === "none" ? !r.team : r.team?.id === team))
      .sort((a, b) => {
        const va = sortValue(a, sort.key);
        const vb = sortValue(b, sort.key);
        return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
      });
  }, [data, q, team, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "name" || key === "team" ? 1 : -1 },
    );
    setPage(0);
  };

  return (
    <div>
      <PageHeader eyebrow="Admin" title="Users" subtitle="Every learner's progress in one place." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" />
          <input
            className={cn(inputClass, "pl-10")}
            placeholder="Search by name…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <select
          className={cn(inputClass, "sm:w-56")}
          value={team}
          onChange={(e) => {
            setTeam(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">All teams</option>
          {teams.data?.map((t) => (
            <option key={t.team.id} value={t.team.id}>
              {t.team.name}
            </option>
          ))}
          <option value="none">No team</option>
        </select>
      </div>

      {loading && <TableSkeleton />}
      {error && (
        <div className="card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      )}
      {data && (
        <div className="card overflow-hidden">
          {rows.length === 0 ? (
            <EmptyState icon={LuUsers} title="No users found" description="Try a different name or team filter." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas/60 text-left">
                      {COLUMNS.map((c) => (
                        <th key={c.key} className={cn("px-4 py-3 font-semibold text-ink-soft", c.className)}>
                          <button
                            onClick={() => toggleSort(c.key)}
                            className={cn(
                              "inline-flex items-center gap-1 hover:text-ink",
                              sort.key === c.key && "text-ink",
                            )}
                          >
                            {c.label}
                            {sort.key === c.key ? (
                              sort.dir === 1 ? (
                                <LuArrowUp className="size-3.5" />
                              ) : (
                                <LuArrowDown className="size-3.5" />
                              )
                            ) : (
                              <LuChevronsUpDown className="size-3.5 opacity-40" />
                            )}
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr
                        key={r.user.id}
                        className="border-b border-line/70 transition last:border-0 hover:bg-brand-50/40"
                      >
                        <td className="px-4 py-3">
                          <Link href={`/admin/users/${r.user.id}`} className="group flex items-center gap-3">
                            <Avatar name={r.user.name} color={r.user.avatarColor} size={36} />
                            <span>
                              <span className="block font-semibold group-hover:text-brand-700 group-hover:underline">
                                {r.user.name}
                              </span>
                              <span className="block text-xs text-ink-faint">{r.user.email}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          {r.team ? (
                            <Chip tone="blue">{r.team.name}</Chip>
                          ) : (
                            <span className="text-ink-faint">No team</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <SnapshotCell s={r.first} />
                        </td>
                        <td className="px-4 py-3">
                          <SnapshotCell s={r.current} />
                        </td>
                        <td className="px-4 py-3">
                          <Improvement value={r.improvement} />
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">{r.activities}</td>
                        <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums">
                          {r.xp.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-ink-soft">
                <span>
                  {current * PAGE_SIZE + 1}–{Math.min(rows.length, (current + 1) * PAGE_SIZE)} of {rows.length} users
                </span>
                <div className="flex items-center gap-1">
                  <button
                    disabled={current === 0}
                    onClick={() => setPage(current - 1)}
                    className="rounded-full p-2 hover:bg-ink/5 disabled:opacity-30"
                    aria-label="Previous page"
                  >
                    <LuChevronLeft className="size-4" />
                  </button>
                  {Array.from({ length: pages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setPage(i)}
                      className={cn(
                        "size-8 rounded-full text-sm font-semibold",
                        i === current ? "bg-ink text-white" : "hover:bg-ink/5",
                      )}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    disabled={current >= pages - 1}
                    onClick={() => setPage(current + 1)}
                    className="rounded-full p-2 hover:bg-ink/5 disabled:opacity-30"
                    aria-label="Next page"
                  >
                    <LuChevronRight className="size-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function SnapshotCell({ s }: { s: Snapshot | null }) {
  if (!s) return <span className="text-ink-faint">—</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <LevelBadge level={s.level} size="xs" />
      <span className="font-semibold tabular-nums">{s.ielts.toFixed(1)}</span>
    </span>
  );
}

function Improvement({ value }: { value: number | null }) {
  if (value === null) return <span className="text-ink-faint">—</span>;
  if (value === 0) return <span className="font-semibold text-ink-faint">±0.0</span>;
  const up = value > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular-nums",
        up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700",
      )}
    >
      {up ? <LuArrowUp className="size-3.5" /> : <LuArrowDown className="size-3.5" />}
      {up ? "+" : ""}
      {value.toFixed(1)}
    </span>
  );
}
