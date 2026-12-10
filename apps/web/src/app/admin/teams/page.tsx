"use client";

import { useMemo, useState } from "react";
import { LuCheck, LuPencil, LuPlus, LuSearch, LuTrash2, LuUserMinus, LuUserPlus, LuUsersRound } from "react-icons/lu";
import { LevelBadge } from "@/components/level-badge";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { Avatar, Button, inputClass, PageHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { adminApi, type TeamSummary } from "@/lib/mock/api";
import type { User } from "@/lib/types";

export default function TeamsPage() {
  const toast = useToast();
  const teams = useQuery(() => adminApi.teams(), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ mode: "create" | "rename"; team?: TeamSummary } | null>(null);
  const [deleting, setDeleting] = useState<TeamSummary | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const selected = teams.data?.find((t) => t.team.id === selectedId) ?? teams.data?.[0] ?? null;

  const removeMember = async (u: User) => {
    await adminApi.setTeam([u.id], null);
    toast(`${u.name} removed from ${selected?.team.name}`);
    teams.reload();
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    await adminApi.deleteTeam(deleting.team.id);
    setBusy(false);
    toast(`Deleted ${deleting.team.name}`);
    setDeleting(null);
    setSelectedId(null);
    teams.reload();
  };

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Teams"
        subtitle="Group learners into teams. Each user belongs to one team."
        actions={
          <Button onClick={() => setEditor({ mode: "create" })}>
            <LuPlus className="size-4" /> Create team
          </Button>
        }
      />

      {teams.loading && !teams.data && (
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
        </div>
      )}
      {teams.error && (
        <div className="card">
          <ErrorState message={teams.error} onRetry={teams.reload} />
        </div>
      )}
      {teams.data && teams.data.length === 0 && (
        <div className="card">
          <EmptyState
            icon={LuUsersRound}
            title="No teams yet"
            description="Create your first team, then add members to it."
            action={
              <Button onClick={() => setEditor({ mode: "create" })}>
                <LuPlus className="size-4" /> Create team
              </Button>
            }
          />
        </div>
      )}

      {teams.data && teams.data.length > 0 && selected && (
        <div className="grid items-start gap-5 lg:grid-cols-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {teams.data.map((t, i) => {
              const active = t.team.id === selected.team.id;
              return (
                <button
                  key={t.team.id}
                  onClick={() => setSelectedId(t.team.id)}
                  className={cn(
                    "card animate-rise p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lift",
                    active && "ring-2 ring-brand-500",
                  )}
                >
                  <div className="flex items-start justify-between">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-ink/[0.05] text-ink">
                      <LuUsersRound className="size-5" />
                    </span>
                    <div className="text-right">
                      <div className="text-[11px] font-semibold tracking-wide text-ink-faint uppercase">Avg level</div>
                      <LevelBadge level={t.avgLevel} size="sm" />
                    </div>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold">{t.team.name}</h3>
                  <p className="line-clamp-1 text-sm text-ink-soft">{t.team.description || "No description"}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex -space-x-2">
                      {t.members.slice(0, 5).map((m) => (
                        <Avatar key={m.id} name={m.name} color={m.avatarColor} size={28} />
                      ))}
                      {t.members.length > 5 && (
                        <span className="flex size-7 items-center justify-center rounded-full bg-ink/5 text-[11px] font-semibold ring-2 ring-white">
                          +{t.members.length - 5}
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-semibold text-ink-soft">{t.members.length} members</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Member panel */}
          <section className="card overflow-hidden lg:sticky lg:top-24 lg:col-span-2">
            <div className="border-b border-line p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-lg font-semibold">{selected.team.name}</h2>
                  <p className="text-sm text-ink-soft">
                    {selected.members.length} members · avg IELTS {selected.avgIelts?.toFixed(1) ?? "—"}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => setEditor({ mode: "rename", team: selected })}
                    className="rounded-full p-2 text-ink-soft hover:bg-ink/5"
                    aria-label="Rename team"
                  >
                    <LuPencil className="size-4" />
                  </button>
                  <button
                    onClick={() => setDeleting(selected)}
                    className="rounded-full p-2 text-rose-500 hover:bg-rose-50"
                    aria-label="Delete team"
                  >
                    <LuTrash2 className="size-4" />
                  </button>
                </div>
              </div>
              <Button className="mt-4 w-full" variant="secondary" onClick={() => setAdding(true)}>
                <LuUserPlus className="size-4" /> Add members
              </Button>
            </div>
            <div className="max-h-[460px] overflow-y-auto p-2">
              {selected.members.length === 0 ? (
                <EmptyState
                  icon={LuUserPlus}
                  title="No members yet"
                  description="Add users to this team."
                  className="py-8"
                />
              ) : (
                selected.members.map((m) => (
                  <div key={m.id} className="group flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-canvas">
                    <Avatar name={m.name} color={m.avatarColor} size={34} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{m.name}</div>
                      <div className="truncate text-xs text-ink-faint">{m.email}</div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeMember(m)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <LuUserMinus className="size-3.5" /> Remove
                    </Button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      <TeamEditor
        state={editor}
        onClose={() => setEditor(null)}
        onSaved={(t, mode) => {
          toast(mode === "create" ? `Created ${t.team.name}` : "Team updated");
          setSelectedId(t.team.id);
          teams.reload();
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete team?"
        message={
          <>
            Deleting <b>{deleting?.team.name}</b> sets its {deleting?.members.length} members to “No team”. This
            can&apos;t be undone.
          </>
        }
        confirmLabel="Delete team"
        tone="danger"
        loading={busy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
      {selected && (
        <AddMembersModal
          open={adding}
          team={selected}
          teams={teams.data ?? []}
          onClose={() => setAdding(false)}
          onDone={(n) => {
            toast(`Added ${n} member${n === 1 ? "" : "s"} to ${selected.team.name}`);
            teams.reload();
          }}
        />
      )}
    </div>
  );
}

function TeamEditor({
  state,
  onClose,
  onSaved,
}: {
  state: { mode: "create" | "rename"; team?: TeamSummary } | null;
  onClose: () => void;
  onSaved: (t: TeamSummary, mode: "create" | "rename") => void;
}) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [lastKey, setLastKey] = useState<string | null>(null);

  // reset fields whenever the modal opens for a different target
  const key = state ? `${state.mode}-${state.team?.team.id ?? "new"}` : null;
  if (key !== lastKey) {
    setLastKey(key);
    setName(state?.team?.team.name ?? "");
    setDesc(state?.team?.team.description ?? "");
  }

  const save = async () => {
    if (!state || !name.trim()) return;
    setSaving(true);
    const t =
      state.mode === "create"
        ? await adminApi.createTeam(name, desc)
        : await adminApi.updateTeam(state.team!.team.id, { name: name.trim(), description: desc.trim() });
    setSaving(false);
    onSaved(t, state.mode);
    onClose();
  };

  return (
    <Modal
      open={!!state}
      onClose={onClose}
      title={state?.mode === "create" ? "Create team" : "Edit team"}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!name.trim()} loading={saving}>
            {state?.mode === "create" ? "Create team" : "Save"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Team name</span>
          <input
            autoFocus
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Team Phoenix"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Description</span>
          <textarea
            className={cn(inputClass, "h-24 resize-none py-3")}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Who is in this team?"
          />
        </label>
      </div>
    </Modal>
  );
}

function AddMembersModal({
  open,
  team,
  teams,
  onClose,
  onDone,
}: {
  open: boolean;
  team: TeamSummary;
  teams: TeamSummary[];
  onClose: () => void;
  onDone: (n: number) => void;
}) {
  const users = useQuery(() => (open ? adminApi.allUsers() : Promise.resolve([] as User[])), [open]);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setPicked(new Set());
      setQ("");
    }
  }

  const teamName = (id: string | null) => teams.find((t) => t.team.id === id)?.team.name;
  const candidates = useMemo(
    () =>
      (users.data ?? []).filter(
        (u) => u.teamId !== team.team.id && u.name.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [users.data, team.team.id, q],
  );
  const moving = (users.data ?? []).filter((u) => picked.has(u.id) && u.teamId && u.teamId !== team.team.id);

  const toggle = (id: string) => {
    const s = new Set(picked);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setPicked(s);
  };

  const apply = async () => {
    setSaving(true);
    await adminApi.setTeam([...picked], team.team.id);
    setSaving(false);
    setConfirm(false);
    onDone(picked.size);
    onClose();
  };

  const moveMessage =
    moving.length === 1
      ? `This user is currently in ${teamName(moving[0].teamId)}. Move them here?`
      : `${moving.length} users are currently in other teams (${Array.from(new Set(moving.map((m) => teamName(m.teamId)))).join(", ")}). Move them here?`;

  return (
    <>
      <Modal
        open={open && !confirm}
        onClose={onClose}
        title={`Add members to ${team.team.name}`}
        description="Select one or more users."
        footer={
          <>
            <span className="mr-auto self-center text-sm text-ink-soft">{picked.size} selected</span>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!picked.size}
              loading={saving}
              onClick={() => (moving.length ? setConfirm(true) : apply())}
            >
              Add {picked.size || ""}
            </Button>
          </>
        }
      >
        <div className="relative mb-3">
          <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" />
          <input
            className={cn(inputClass, "pl-10")}
            placeholder="Search users…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="max-h-80 space-y-1 overflow-y-auto pb-2">
          {users.loading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
          {users.error && <ErrorState message={users.error} onRetry={users.reload} />}
          {!users.loading && candidates.length === 0 && (
            <p className="py-8 text-center text-sm text-ink-soft">No users to add.</p>
          )}
          {candidates.map((u) => {
            const on = picked.has(u.id);
            return (
              <button
                key={u.id}
                onClick={() => toggle(u.id)}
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
                <Avatar name={u.name} color={u.avatarColor} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.name}</span>
                  <span className="block truncate text-xs text-ink-faint">{u.email}</span>
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    u.teamId ? "bg-ink/[0.05] text-ink-soft" : "bg-ink/5 text-ink-faint",
                  )}
                >
                  {teamName(u.teamId) ?? "No team"}
                </span>
              </button>
            );
          })}
        </div>
      </Modal>
      <ConfirmDialog
        open={confirm}
        title="Move to this team?"
        message={moveMessage}
        confirmLabel="Move here"
        loading={saving}
        onConfirm={apply}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
