"use client";

// The row menu on a user and the "Change team" dialogs behind it.
import Link from "next/link";
import { useId, useRef, useState } from "react";
import { LuEllipsis } from "react-icons/lu";
import { deactivateUser, inviteUser, reactivateUser, resendInvite, revokeInvite, setTeamAction } from "@/lib/admin-api";
import { NO_USER, type UserListRow } from "@/lib/user-list";
import { ConfirmDialog, Modal } from "./ui/modal";
import { Button, inputClass } from "./ui/primitives";
import { useToast } from "./ui/toast";

type Team = { id: string; name: string };
type Target = Pick<UserListRow, "id" | "name" | "email" | "team" | "status">;
export type ManageAction = "resend" | "revoke" | "deactivate" | "reactivate";

/** `onChanged` runs after every attempt, so the page shows what is really saved. */
export function useChangeTeam(teams: Team[], onChanged: () => void) {
  const toast = useToast();
  const [user, setUser] = useState<Target | null>(null);
  const [teamId, setTeamId] = useState("");
  const [moving, setMoving] = useState(false); // the "Move to …?" step
  const [busy, setBusy] = useState(false);

  const open = (target: Target) => {
    setTeamId(target.team?.id ?? "");
    setUser(target);
  };

  const close = () => {
    setUser(null);
    setMoving(false);
  };

  const who = user ? (user.name ?? user.email) : "";
  const newTeam = teams.find((t) => t.id === teamId);

  const save = async () => {
    if (!user) return;
    setBusy(true);
    const r = await setTeamAction(user.id, teamId || null);
    setBusy(false);
    if (r.ok) toast(newTeam ? `${who} moved to ${newTeam.name}` : `${who} removed from ${user.team?.name}`);
    else toast(r.error, "error");
    // A failure keeps the dialog open to retry, unless the user is gone.
    if (r.ok || r.error === NO_USER) close();
    else setMoving(false);
    onChanged();
  };

  const dialogs = user && (
    <>
      <Modal
        open={!moving}
        onClose={close}
        title="Change team"
        description={who}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button
              loading={busy}
              onClick={() => {
                if (teamId === (user.team?.id ?? "")) return close();
                if (user.team && teamId) return setMoving(true);
                save();
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <label className="block pb-2">
          <span className="mb-1.5 block text-sm font-semibold">Team</span>
          <select className={inputClass} value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">No team</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      </Modal>
      <ConfirmDialog
        open={moving}
        title={`Move to ${newTeam?.name}?`}
        message={`${who} is currently in ${user.team?.name}. Move them to ${newTeam?.name}?`}
        confirmLabel="Move"
        loading={busy}
        onConfirm={save}
        onCancel={close}
      />
    </>
  );

  return { open, dialogs };
}

/** Resend, revoke, deactivate and reactivate. Revoke and deactivate ask first. `onChanged` runs after every attempt. */
export function useManageUser(onChanged: () => void) {
  const toast = useToast();
  const [ask, setAsk] = useState<{ action: "revoke" | "deactivate"; user: Target } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: ManageAction, user: Target) => {
    const who = user.name ?? user.email;
    setBusy(true);
    const r = await {
      resend: () => resendInvite(user.id),
      revoke: () => revokeInvite(user.id),
      deactivate: () => deactivateUser(user.id),
      reactivate: () => reactivateUser(user.id),
    }[action]();
    setBusy(false);
    setAsk(null);
    if (!r.ok) toast(r.error, "error");
    else if ("emailSent" in r && !r.emailSent)
      toast(`New link made, but the email to ${who} failed. Try again.`, "error");
    else
      toast(
        {
          resend: `Invitation sent to ${who}`,
          revoke: `Invitation for ${who} revoked`,
          deactivate: `${who} deactivated`,
          reactivate: `${who} reactivated`,
        }[action],
      );
    onChanged();
  };

  const act = (action: ManageAction, user: Target) =>
    action === "revoke" || action === "deactivate" ? setAsk({ action, user }) : run(action, user);

  const who = ask ? (ask.user.name ?? ask.user.email) : "";
  const dialogs = (
    <ConfirmDialog
      open={!!ask}
      title={ask?.action === "revoke" ? "Revoke invitation?" : "Deactivate user?"}
      message={
        ask?.action === "revoke"
          ? `${who} will be removed and their invitation link stops working.`
          : `${who} will be logged out at once and cannot log in until you reactivate them.`
      }
      confirmLabel={ask?.action === "revoke" ? "Revoke" : "Deactivate"}
      tone="danger"
      loading={busy}
      onConfirm={() => ask && run(ask.action, ask.user)}
      onCancel={() => setAsk(null)}
    />
  );
  return { act, dialogs };
}

/** Invite by email, into a team or none. A duplicate links to the learner it matches. */
export function InviteModal({
  open,
  teams,
  onClose,
  onInvited,
}: {
  open: boolean;
  teams: Team[];
  onClose: () => void;
  onInvited: () => void;
}) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [teamId, setTeamId] = useState("");
  const [error, setError] = useState<{ message: string; userId?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setEmail("");
    setTeamId("");
    setError(null);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await inviteUser(email, teamId || null);
    setBusy(false);
    if (!r.ok) return setError({ message: r.error, userId: r.userId });
    toast(
      r.emailSent ? `Invitation sent to ${r.email}` : `${r.email} is invited, but the email failed. Use Resend invite.`,
      r.emailSent ? "success" : "error",
    );
    onInvited();
    close();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Invite a user"
      description="They get an email with a link to create their account. It works once and lasts 7 days."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="invite-form" loading={busy}>
            Send invitation
          </Button>
        </>
      }
    >
      <form id="invite-form" onSubmit={submit} className="space-y-4 pb-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <input
            type="email"
            required
            autoFocus
            className={inputClass}
            placeholder="name@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Team</span>
          <select className={inputClass} value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">No team</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 ring-1 ring-rose-100"
          >
            {error.message}{" "}
            {error.userId && (
              <Link href={`/admin/users/${error.userId}`} className="underline">
                View this user
              </Link>
            )}
          </p>
        )}
      </form>
    </Modal>
  );
}

const MENU: Record<UserListRow["status"], { label: string; action: ManageAction }[]> = {
  active: [{ label: "Deactivate", action: "deactivate" }],
  deactivated: [{ label: "Reactivate", action: "reactivate" }],
  invited: [
    { label: "Resend invite", action: "resend" },
    { label: "Revoke invite", action: "revoke" },
  ],
  expired: [
    { label: "Resend invite", action: "resend" },
    { label: "Revoke invite", action: "revoke" },
  ],
};

/** The "⋯" menu. A native popover, so Escape, outside click and focus return come with it. */
export function RowMenu({
  user,
  onChangeTeam,
  onManage,
}: {
  user: Target;
  onChangeTeam: () => void;
  onManage: (action: ManageAction) => void;
}) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const items = MENU[user.status];

  // Popovers sit above the page, so the table can't clip them; place this one by its button.
  const place = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget.getBoundingClientRect();
    const height = 10 + (items.length + 1) * 36;
    const below = button.bottom + 4;
    menu.current!.style.top = `${below + height > window.innerHeight ? button.top - height - 4 : below}px`;
    menu.current!.style.left = `${button.right - 176}px`;
  };

  const item = (label: string, run: () => void) => (
    <button
      key={label}
      onClick={() => {
        menu.current!.hidePopover(); // first, so focus is back on "⋯" when the dialog opens
        run();
      }}
      className="block h-9 w-full rounded-lg px-3 text-left text-sm font-medium hover:bg-ink/5"
    >
      {label}
    </button>
  );

  return (
    <>
      <button
        popoverTarget={id}
        onClick={place}
        aria-label={`Actions for ${user.name ?? user.email}`}
        className="rounded-full p-2 text-ink-soft hover:bg-ink/5 hover:text-ink"
      >
        <LuEllipsis className="size-4" />
      </button>
      <div
        id={id}
        ref={menu}
        popover="auto"
        className="fixed inset-auto m-0 w-44 rounded-xl border border-line bg-white p-1 shadow-lift"
      >
        {item("Change team", onChangeTeam)}
        {items.map((i) => item(i.label, () => onManage(i.action)))}
      </div>
    </>
  );
}
