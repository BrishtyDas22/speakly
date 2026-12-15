"use client";

// The row menu on a user and the "Change team" dialogs behind it.
import { useId, useRef, useState } from "react";
import { LuEllipsis } from "react-icons/lu";
import { setTeamAction } from "@/lib/admin-api";
import { NO_USER, type UserListRow } from "@/lib/user-list";
import { ConfirmDialog, Modal } from "./ui/modal";
import { Button, inputClass } from "./ui/primitives";
import { useToast } from "./ui/toast";

type Team = { id: string; name: string };
type Target = Pick<UserListRow, "id" | "name" | "email" | "team">;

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

/** The "⋯" menu. A native popover, so Escape, outside click and focus return come with it. */
export function RowMenu({ user, onChangeTeam }: { user: Target; onChangeTeam: () => void }) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);

  // Popovers sit above the page, so the table can't clip them; place this one by its button.
  const place = (e: React.MouseEvent<HTMLButtonElement>) => {
    const button = e.currentTarget.getBoundingClientRect();
    const height = 46;
    const below = button.bottom + 4;
    menu.current!.style.top = `${below + height > window.innerHeight ? button.top - height - 4 : below}px`;
    menu.current!.style.left = `${button.right - 176}px`;
  };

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
        <button
          onClick={() => {
            menu.current!.hidePopover(); // first, so focus is back on "⋯" when the dialog opens
            onChangeTeam();
          }}
          className="block h-9 w-full rounded-lg px-3 text-left text-sm font-medium hover:bg-ink/5"
        >
          Change team
        </button>
      </div>
    </>
  );
}
