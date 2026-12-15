"use client";

import { useEffect, useMemo, useState } from "react";
import { LuCheck, LuSearch, LuUsers } from "react-icons/lu";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { courseAdminApi } from "@/lib/courses-api";
import { Modal } from "./ui/modal";
import { Avatar, Button, inputClass } from "./ui/primitives";
import { ErrorState, Skeleton } from "./ui/states";
import { useToast } from "./ui/toast";

/** AssignModal — assign a course to users and/or whole teams. */
export function AssignModal({
  courseId,
  courseName,
  onClose,
  onAssigned,
}: {
  courseId: string | null;
  courseName?: string;
  onClose: () => void;
  onAssigned?: () => void;
}) {
  const open = courseId !== null;
  const [tab, setTab] = useState<"users" | "teams">("users");
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<Set<string>>(new Set());
  const [teams, setTeams] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const data = useQuery(async () => {
    if (!open) return null;
    const [u, t] = await Promise.all([courseAdminApi.allUsers(), courseAdminApi.teams()]);
    return { users: u, teams: t };
  }, [open]);

  useEffect(() => {
    if (open) {
      setUsers(new Set());
      setTeams(new Set());
      setQ("");
      setTab("users");
    }
  }, [open]);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!data.data) return [];
    if (tab === "users")
      return data.data.users
        .filter((u) => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term))
        .map((u) => ({ id: u.id, title: u.name, sub: u.email, avatar: u }));
    return data.data.teams
      .filter((t) => t.team.name.toLowerCase().includes(term))
      .map((t) => ({ id: t.team.id, title: t.team.name, sub: `${t.members.length} members`, avatar: null }));
  }, [data.data, q, tab]);

  const selected = tab === "users" ? users : teams;
  const toggle = (id: string) => {
    const set = new Set(selected);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    if (tab === "users") setUsers(set);
    else setTeams(set);
  };

  const assign = async () => {
    if (!courseId) return;
    setSaving(true);
    try {
      const n = await courseAdminApi.assign(courseId, [...users], [...teams]);
      toast(`Assigned to ${n} user${n === 1 ? "" : "s"}`);
      onAssigned?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Couldn't assign the course.", "error");
    } finally {
      setSaving(false);
    }
  };

  const total = users.size + teams.size;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign course"
      description={
        courseName ? (
          <>
            Choose who should see <b className="text-ink">{courseName}</b> in My Courses.
          </>
        ) : undefined
      }
      footer={
        <>
          <span className="mr-auto self-center text-sm text-ink-soft">
            {users.size} user{users.size === 1 ? "" : "s"} · {teams.size} team{teams.size === 1 ? "" : "s"} selected
          </span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={assign} disabled={total === 0} loading={saving}>
            Assign
          </Button>
        </>
      }
    >
      <div className="mb-3 flex rounded-full bg-ink/5 p-1">
        {(["users", "teams"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "flex-1 rounded-full py-1.5 text-sm font-semibold capitalize transition",
              tab === t ? "bg-white shadow-soft" : "text-ink-soft",
            )}
          >
            {t}
            {(t === "users" ? users.size : teams.size) > 0 && (
              <span className="ml-1.5 rounded-full bg-brand-600 px-1.5 text-xs text-white">
                {t === "users" ? users.size : teams.size}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className="relative mb-3">
        <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" />
        <input
          className={cn(inputClass, "pl-10")}
          placeholder={`Search ${tab}…`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="max-h-80 space-y-1 overflow-y-auto pb-2">
        {data.loading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
        {data.error && <ErrorState message={data.error} onRetry={data.reload} />}
        {!data.loading && !data.error && list.length === 0 && (
          <p className="py-8 text-center text-sm text-ink-soft">No matches.</p>
        )}
        {list.map((item) => {
          const on = selected.has(item.id);
          return (
            <button
              key={item.id}
              onClick={() => toggle(item.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition",
                on ? "bg-brand-50" : "hover:bg-ink/[0.03]",
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-md ring-1",
                  on ? "bg-brand-600 text-white ring-brand-600" : "bg-white ring-ink/20",
                )}
              >
                {on && <LuCheck className="size-3.5" />}
              </span>
              {item.avatar ? (
                <Avatar name={item.avatar.name} color={item.avatar.avatarColor} size={32} />
              ) : (
                <span className="flex size-8 items-center justify-center rounded-full bg-ink/[0.05] text-ink-soft">
                  <LuUsers className="size-4" />
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{item.title}</span>
                <span className="block truncate text-xs text-ink-faint">{item.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
