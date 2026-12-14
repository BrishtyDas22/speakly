"use client";

import { useId, useMemo, useState } from "react";
import {
  LuCheck,
  LuPencil,
  LuPlus,
  LuSearch,
  LuTrash2,
  LuUserMinus,
  LuUserPlus,
  LuUsersRound,
  LuZap,
} from "react-icons/lu";
import { LevelBadge } from "@/components/level-badge";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { Avatar, Button, inputClass, PageHeader } from "@/components/ui/primitives";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { useQuery } from "@/lib/hooks";
import { searchAndSortTeams, teamCards, type Team, type TeamCard, type TeamSort } from "@/lib/team-list";
import { type UserListRow } from "@/lib/user-list";
import { teamDescriptionError, teamNameError } from "@/lib/validate";
import {
  addMembersAction,
  createTeamAction,
  deleteTeamAction,
  listTeamsAction,
  setTeamAction,
  updateTeamAction,
} from "@/lib/admin-api";

const members = (n: number) => `${n} member${n === 1 ? "" : "s"}`;

export default function TeamsPage() {
  const toast = useToast();
  const { data, loading, error, reload } = useQuery(() => listTeamsAction(), []);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<TeamSort>("name");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ team?: Team } | null>(null);
  const [deleting, setDeleting] = useState<TeamCard | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const cards = useMemo(() => (data ? teamCards(data.teams, data.users) : []), [data]);
  const visible = searchAndSortTeams(cards, q, sort);
  const selected = visible.find((t) => t.id === selectedId) ?? visible[0] ?? null;

  const removeMember = async (u: UserListRow, team: Team) => {
    setBusy(true);
    const r = await setTeamAction(u.id, null);
    setBusy(false);
    if (r.ok) toast(`${u.name ?? u.email} removed from ${team.name}`);
    else toast(r.error, "error");
    reload();
  };

  const confirmDelete = async (team: TeamCard) => {
    setBusy(true);
    const r = await deleteTeamAction(team.id);
    setBusy(false);
    if (!r.ok) {
      toast(r.error, "error"); // the dialog stays open to retry
      return reload();
    }
    toast(`Deleted ${team.name}`);
    setDeleting(null);
    setSelectedId(null);
    reload();
  };

  const createButton = (
    <Button onClick={() => setEditor({})}>
      <LuPlus className="size-4" /> Create team
    </Button>
  );

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Teams"
        subtitle="Group learners into teams. Each user belongs to one team."
        actions={createButton}
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs font-semibold text-ink-soft">
          Search
          <span className="relative mt-1 block">
            <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input
              type="search"
              className={cn(inputClass, "pl-10 font-normal")}
              placeholder="Search by team name…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </span>
        </label>
        <label className="text-xs font-semibold text-ink-soft sm:w-52">
          Sort by
          <select
            className={cn(inputClass, "mt-1 font-normal")}
            value={sort}
            onChange={(e) => setSort(e.target.value as TeamSort)}
          >
            <option value="name">Name</option>
            <option value="members">Members</option>
            <option value="level">Avg level</option>
          </select>
        </label>
      </div>

      {loading && !data && (
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
        </div>
      )}
      {error && (
        <div className="card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      )}
      {data && cards.length === 0 && (
        <div className="card">
          <EmptyState
            icon={LuUsersRound}
            title="No teams yet"
            description="Create your first team, then add members to it."
            action={createButton}
          />
        </div>
      )}
      {cards.length > 0 && !selected && (
        <div className="card">
          <EmptyState icon={LuUsersRound} title="No teams match your search" />
        </div>
      )}

      {selected && (
        <div className="grid items-start gap-5 lg:grid-cols-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-3">
            {visible.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                aria-pressed={t.id === selected.id}
                className={cn(
                  "card animate-rise p-5 text-left transition hover:-translate-y-0.5 hover:shadow-lift",
                  t.id === selected.id && "ring-2 ring-brand-500",
                )}
              >
                <div className="flex items-start justify-between">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-ink/[0.05] text-ink">
                    <LuUsersRound className="size-5" />
                  </span>
                  <div className="text-right">
                    <div className="text-[11px] font-semibold tracking-wide text-ink-faint uppercase">Avg level</div>
                    <span className="inline-flex items-center gap-1.5">
                      <LevelBadge level={t.avg?.cefr ?? null} size="sm" />
                      {t.avg && <span className="text-sm font-semibold tabular-nums">{t.avg.ielts.toFixed(1)}</span>}
                    </span>
                  </div>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold">{t.name}</h3>
                <p className="line-clamp-1 text-sm text-ink-soft">{t.description || "No description"}</p>
                <p className="mt-3 flex items-center gap-1 text-sm font-semibold tabular-nums">
                  <LuZap className="size-4 fill-current" aria-hidden /> {t.xp.toLocaleString()} XP
                </p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex -space-x-2">
                    {t.members.slice(0, 5).map((m) => (
                      <Avatar key={m.id} name={m.name ?? m.email} color={m.avatarColor} size={28} />
                    ))}
                    {t.members.length > 5 && (
                      <span className="flex size-7 items-center justify-center rounded-full bg-ink/5 text-[11px] font-semibold ring-2 ring-white">
                        +{t.members.length - 5}
                      </span>
                    )}
                  </div>
                  <span className="text-right text-sm text-ink-soft">
                    {members(t.active)}
                    {t.inactive > 0 && (
                      <span className="whitespace-nowrap text-ink-faint"> +{t.inactive} inactive</span>
                    )}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Member panel */}
          <section className="card overflow-hidden lg:sticky lg:top-24 lg:col-span-2">
            <div className="border-b border-line p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-display text-lg font-semibold">{selected.name}</h2>
                  <p className="text-sm text-ink-soft">
                    {members(selected.active)} · avg IELTS {selected.avg?.ielts.toFixed(1) ?? "—"}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => setEditor({ team: selected })}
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
                  <div key={m.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-canvas">
                    <Avatar name={m.name ?? m.email} color={m.avatarColor} size={34} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">{m.name ?? m.email}</span>
                      </div>
                      {m.name && <div className="truncate text-xs text-ink-faint">{m.email}</div>}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => removeMember(m, selected)}
                      aria-label={`Remove ${m.name ?? m.email}`}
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

      {editor && (
        <TeamEditor
          team={editor.team}
          onClose={() => setEditor(null)}
          onSaved={(id) => {
            setQ(""); // so a search can't hide the team just saved
            setSelectedId(id);
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete team?"
        message={
          <>
            Deleting <b>{deleting?.name}</b> sets its {members(deleting?.members.length ?? 0)} to “No team”. This
            can&apos;t be undone.
          </>
        }
        confirmLabel="Delete team"
        tone="danger"
        loading={busy}
        onConfirm={() => deleting && confirmDelete(deleting)}
        onCancel={() => setDeleting(null)}
      />
      {adding && selected && (
        <AddMembersModal
          team={selected}
          users={data?.users ?? []}
          onClose={() => setAdding(false)}
          onChanged={reload}
        />
      )}
    </div>
  );
}

/** No `team` means create. Mounted only while open, so the fields start fresh. */
function TeamEditor({ team, onClose, onSaved }: { team?: Team; onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast();
  const [name, setName] = useState(team?.name ?? "");
  const [description, setDescription] = useState(team?.description ?? "");
  const [errors, setErrors] = useState<{ name?: string | null; description?: string | null }>({});
  const [saving, setSaving] = useState(false);
  const nameErrorId = useId();
  const descriptionErrorId = useId();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = { name: teamNameError(name), description: teamDescriptionError(description) };
    setErrors(invalid);
    if (invalid.name || invalid.description) return;
    setSaving(true);
    const r = await (team ? updateTeamAction(team.id, name, description) : createTeamAction(name, description));
    setSaving(false);
    if (!r.ok) return r.field ? setErrors({ [r.field]: r.error }) : toast(r.error, "error");
    toast(team ? "Team updated" : `Created ${r.name}`);
    onSaved(r.id);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={team ? "Edit team" : "Create team"}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="team-editor" loading={saving}>
            {team ? "Save" : "Create team"}
          </Button>
        </>
      }
    >
      <form id="team-editor" onSubmit={save} noValidate className="space-y-4 pb-2">
        <div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Team name</span>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Team Phoenix"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? nameErrorId : undefined}
            />
          </label>
          {errors.name && (
            <p id={nameErrorId} role="alert" className="mt-1.5 text-sm font-medium text-rose-700">
              {errors.name}
            </p>
          )}
        </div>
        <div>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Description</span>
            <textarea
              className={cn(inputClass, "h-24 resize-none py-3")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Who is in this team?"
              aria-invalid={!!errors.description}
              aria-describedby={errors.description ? descriptionErrorId : undefined}
            />
          </label>
          {errors.description && (
            <p id={descriptionErrorId} role="alert" className="mt-1.5 text-sm font-medium text-rose-700">
              {errors.description}
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}

function AddMembersModal({
  team,
  users,
  onClose,
  onChanged,
}: {
  team: TeamCard;
  users: UserListRow[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const term = q.trim().toLowerCase();
  const others = users.filter((u) => u.team?.id !== team.id);
  const candidates = others.filter((u) => u.name?.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
  const chosen = others.filter((u) => picked.has(u.id));
  const moving = chosen.filter((u) => u.team);

  const toggle = (id: string) => {
    const s = new Set(picked);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    setPicked(s);
  };

  const apply = async () => {
    setSaving(true);
    const r = await addMembersAction(
      chosen.map((u) => u.id),
      team.id,
    );
    setSaving(false);
    setConfirm(false);
    onChanged();
    if (!r.ok) return toast(r.error, "error"); // the list stays open to retry
    toast(`Added ${members(chosen.length)} to ${team.name}`);
    onClose();
  };

  const moveMessage =
    moving.length === 1
      ? `This user is currently in ${moving[0].team!.name}. Move them here?`
      : `${moving.length} users are currently in other teams (${[...new Set(moving.map((u) => u.team!.name))].join(", ")}). Move them here?`;

  return (
    <>
      <Modal
        open={!confirm}
        onClose={onClose}
        title={`Add members to ${team.name}`}
        description="Select one or more users."
        footer={
          <>
            <span className="mr-auto self-center text-sm text-ink-soft">{chosen.length} selected</span>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!chosen.length}
              loading={saving}
              onClick={() => (moving.length ? setConfirm(true) : apply())}
            >
              Add {chosen.length || ""}
            </Button>
          </>
        }
      >
        <label className="mb-3 block text-xs font-semibold text-ink-soft">
          Search users
          <span className="relative mt-1 block">
            <LuSearch className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" aria-hidden />
            <input
              type="search"
              className={cn(inputClass, "pl-10 font-normal")}
              placeholder="Name or email…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </span>
        </label>
        <div className="max-h-80 space-y-1 overflow-y-auto pb-2">
          {candidates.length === 0 && <p className="py-8 text-center text-sm text-ink-soft">No users to add.</p>}
          {candidates.map((u) => {
            const on = picked.has(u.id);
            return (
              <button
                key={u.id}
                onClick={() => toggle(u.id)}
                aria-pressed={on}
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
                <Avatar name={u.name ?? u.email} color={u.avatarColor} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{u.name ?? u.email}</span>
                  {u.name && <span className="block truncate text-xs text-ink-faint">{u.email}</span>}
                </span>
                <span
                  className={cn(
                    "rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] font-semibold",
                    u.team ? "text-ink-soft" : "text-ink-faint",
                  )}
                >
                  {u.team?.name ?? "No team"}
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
