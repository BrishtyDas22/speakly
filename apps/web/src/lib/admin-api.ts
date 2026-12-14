// Calls to the admin-users API.
import type { UserListRow } from "./user-list";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function listUsersAction(): Promise<{ users: UserListRow[]; teams: { id: string; name: string }[] }> {
  const res = await fetch(`${API}/admin/users`, { cache: "no-store" }).catch(() => null);
  if (!res?.ok) throw new Error("Couldn't load users.");
  return res.json();
}
