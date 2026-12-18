// Calls to the admin-users API.
import type { Team } from "./team-list";
import type { Report } from "./types";
import type { UserListRow } from "./user-list";

// Same origin through the /api rewrite, so the admin's session cookie goes along.
const API = "/api";

async function load<T>(path: string, message: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { cache: "no-store" }).catch(() => null);
  if (!res?.ok) throw new Error(message);
  return res.json() as Promise<T>;
}

export function listUsers() {
  return load<{ users: UserListRow[]; teams: { id: string; name: string }[] }>("/admin/users", "Couldn't load users.");
}

export function listTeamsAction() {
  return load<{ teams: Team[]; users: UserListRow[] }>("/admin/teams", "Couldn't load teams.");
}

/** Like `load`, but "no such row" is null, so the page can say so. */
async function find<T>(path: string, message: string): Promise<T | null> {
  const res = await fetch(`${API}${path}`, { cache: "no-store" }).catch(() => null);
  if (res?.status === 404) return null;
  if (!res?.ok) throw new Error(message);
  return res.json() as Promise<T>;
}

export function getUserDetailAction(id: string) {
  return find<{
    user: UserListRow & { joinedAt: string };
    teams: { id: string; name: string }[];
    reports: Report[]; // oldest first
    courses: { id: string; name: string; total: number; done: number }[];
  }>(`/admin/users/${encodeURIComponent(id)}`, "Couldn't load this user.");
}

export function getUserReportAction(userId: string, reportId: string) {
  const path = `/admin/users/${encodeURIComponent(userId)}/reports/${encodeURIComponent(reportId)}`;
  return find<Report>(path, "Couldn't load this report.");
}

type Failure = { ok: false; error: string; field?: "name" | "description" };

const FAILED: Failure = { ok: false, error: "Something went wrong. Please try again." };

/** Resolves with the API's own message for a refused change, so it never throws. */
async function write(method: string, path: string, body?: object): Promise<{ ok: true; res: Response } | Failure> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  }).catch(() => null);
  if (!res) return FAILED;
  if (res.ok) return { ok: true, res };
  const data = (await res.json().catch(() => null)) as { error?: { message: string; field?: Failure["field"] } } | null;
  return data?.error ? { ok: false, error: data.error.message, field: data.error.field } : FAILED;
}

async function saveTeam(method: string, path: string, name: string, description: string) {
  const r = await write(method, path, { name, description });
  if (!r.ok) return r;
  const team = (await r.res.json()) as { id: string; name: string };
  return { ok: true as const, id: team.id, name: team.name };
}

export function createTeamAction(name: string, description: string) {
  return saveTeam("POST", "/admin/teams", name, description);
}

export function updateTeamAction(id: string, name: string, description: string) {
  return saveTeam("PUT", `/admin/teams/${id}`, name, description);
}

export async function deleteTeamAction(id: string) {
  const r = await write("DELETE", `/admin/teams/${id}`);
  return r.ok ? { ok: true as const } : r;
}

async function saveMembers(userIds: string[], teamId: string | null) {
  const r = await write("PUT", "/admin/users/team", { userIds, teamId });
  return r.ok ? { ok: true as const } : r;
}

export function setTeamAction(id: string, teamId: string | null) {
  return saveMembers([id], teamId);
}

export function addMembersAction(userIds: string[], teamId: string) {
  return saveMembers(userIds, teamId);
}
