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
  LuUserPlus,
  LuUsers,
} from "react-icons/lu";
import { LevelBadge } from "@/components/level-badge";
import { InviteModal, RowMenu, useChangeTeam, useManageUser } from "@/components/user-actions";
import { Avatar, Button, Chip, inputClass, PageHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { formatDate } from "@/lib/level";
import {
  DEFAULT_SORT,
  filterAndSort,
  STATUS_LABELS,
  STATUS_TONES,
  type Sort,
  type SortKey,
  type UserFilters,
} from "@/lib/user-list";
import { listUsers } from "@/lib/admin-api";

const PAGE_SIZE = 20;

const COLUMNS: { key: SortKey; label: string; className?: string }[] = [
  { key: "name", label: "User" },
  { key: "team", label: "Team" },
  { key: "level", label: "Current level" },
  { key: "improvement", label: "Improvement" },
  { key: "activities", label: "Activities", className: "text-right" },
  { key: "xp", label: "Total XP", className: "text-right" },
  { key: "lastActive", label: "Last active" },
];

export default function AdminUsersPage() {
  const { data, loading, error, reload } = useQuery(() => listUsers(), []);
  const [filters, setFilters] = useState<UserFilters>({ q: "", team: "all", status: "all" });
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [page, setPage] = useState(0);
  const changeTeam = useChangeTeam(data?.teams ?? [], reload);
  const manage = useManageUser(reload);
  const [inviting, setInviting] = useState(false);

  const rows = useMemo(() => (data ? filterAndSort(data.users, filters, sort) : []), [data, filters, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  const filter = (change: Partial<UserFilters>) => {
    setFilters((f) => ({ ...f, ...change }));
    setPage(0);
  };

  const toggleSort = (key: SortKey) => {
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "name" || key === "team" ? 1 : -1 },
    );
    setPage(0);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Users"
        subtitle="Every learner's progress in one place."
        actions={
          <Button onClick={() => setInviting(true)}>
            <LuUserPlus className="size-4" /> Invite user
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs font-semibold text-ink-soft">
          Search
          <span className="relative mt-1 block">
            <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input
              type="search"
              className={cn(inputClass, "pl-10 font-normal")}
              placeholder="Search by name or email…"
              value={filters.q}
              onChange={(e) => filter({ q: e.target.value })}
            />
          </span>
        </label>
        <label className="text-xs font-semibold text-ink-soft sm:w-44">
          Status
          <select
            className={cn(inputClass, "mt-1 font-normal")}
            value={filters.status}
            onChange={(e) => filter({ status: e.target.value as UserFilters["status"] })}
          >
            <option value="all">All statuses</option>
            {(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-soft sm:w-52">
          Team
          <select
            className={cn(inputClass, "mt-1 font-normal")}
            value={filters.team}
            onChange={(e) => filter({ team: e.target.value })}
          >
            <option value="all">All teams</option>
            {data?.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
            <option value="none">No team</option>
          </select>
        </label>
      </div>

      {loading && !data && <TableSkeleton />}
      {error && (
        <div className="card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      )}
      {data && (
        <div className="card overflow-hidden">
          {data.users.length === 0 ? (
            <EmptyState icon={LuUsers} title="No users yet" />
          ) : rows.length === 0 ? (
            <EmptyState icon={LuUsers} title="No users found" description="Try a different search or filter." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] text-sm">
                  <thead>
                    <tr className="border-b border-line bg-canvas/60 text-left">
                      {COLUMNS.map((c) => {
                        const { key, label } = c;
                        return (
                          <th
                            key={label}
                            aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
                            className={cn("px-4 py-3 font-semibold whitespace-nowrap text-ink-soft", c.className)}
                          >
                            <button
                              onClick={() => toggleSort(key)}
                              className={cn(
                                "inline-flex items-center gap-1 hover:text-ink",
                                sort.key === key && "text-ink",
                              )}
                            >
                              {label}
                              {sort.key === key ? (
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
                        );
                      })}
                      <th className="px-4 py-3 font-semibold whitespace-nowrap text-ink-soft">Status</th>
                      <th className="px-4 py-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr key={r.id} className="border-b border-line/70 transition last:border-0 hover:bg-brand-50/40">
                        <td className="px-4 py-3">
                          <Link href={`/admin/users/${r.id}`} className="group flex items-center gap-3">
                            <Avatar name={r.name ?? r.email} color={r.avatarColor} size={36} />
                            <span>
                              <span
                                className={cn(
                                  "block group-hover:text-brand-700 group-hover:underline",
                                  r.name ? "font-semibold" : "text-ink-faint",
                                )}
                              >
                                {r.name ?? "—"}
                              </span>
                              <span className={cn("block text-xs", r.name ? "text-ink-faint" : "font-bold")}>
                                {r.email}
                              </span>
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          {r.team ? (
                            <Chip tone="blue">{r.team.name}</Chip>
                          ) : (
                            <span className="whitespace-nowrap text-ink-faint">No team</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {r.level ? (
                            <span className="inline-flex items-center gap-2">
                              <LevelBadge level={r.level.cefr} size="xs" />
                              <span className="font-semibold tabular-nums">{r.level.ielts.toFixed(1)}</span>
                            </span>
                          ) : (
                            <Dash />
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Improvement value={r.improvement} />
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">{r.activities ?? <Dash />}</td>
                        <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums">
                          {r.xp?.toLocaleString() ?? <Dash />}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {r.lastActive ? formatDate(r.lastActive) : <Dash />}
                        </td>
                        <td className="px-4 py-3">
                          <Chip tone={STATUS_TONES[r.status]}>{STATUS_LABELS[r.status]}</Chip>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <RowMenu
                            user={r}
                            onChangeTeam={() => changeTeam.open(r)}
                            onManage={(a) => manage.act(a, r)}
                          />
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
      {changeTeam.dialogs}
      {manage.dialogs}
      <InviteModal open={inviting} teams={data?.teams ?? []} onClose={() => setInviting(false)} onInvited={reload} />
    </div>
  );
}

function Dash() {
  return <span className="text-ink-faint">—</span>;
}

function Improvement({ value }: { value: number | null }) {
  if (value === null) return <Dash />;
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
