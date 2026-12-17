import type { Db, User } from "../types";
import { buildSeed } from "./seed";

/*
 * In-browser mock database. Seeded on first load, then persisted to
 * localStorage so changes (new sessions, teams, courses) survive reloads.
 * Replace the api.ts layer with real fetch calls when the backend is ready.
 */

const KEY = "speakly.mockdb.v4";
let cache: Db | null = null;
const listeners = new Set<() => void>();

export function getDb(): Db {
  if (cache) return cache;
  if (typeof window !== "undefined") {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        cache = JSON.parse(raw) as Db;
        return cache;
      }
    } catch {
      /* ignore corrupt storage */
    }
  }
  cache = buildSeed();
  saveDb();
  return cache;
}

export function saveDb() {
  if (typeof window !== "undefined" && cache) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      /* storage full — keep in memory */
    }
  }
  listeners.forEach((l) => l());
}

export function resetDb() {
  cache = buildSeed();
  saveDb();
}

export function subscribeDb(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Temporary bridge until the learner pages read from the API: the browser demo data learns the real user id.
 * A demo learner keeps their history (matched by email).
 */
export function adoptUser(user: User) {
  const db = getDb();
  if (db.users.some((u) => u.id === user.id)) return;
  const old = db.users.find((u) => u.email.toLowerCase() === user.email.toLowerCase());
  if (!old) db.users.push({ ...user, teamId: null });
  else {
    const swap = (id: string) => (id === old.id ? user.id : id);
    db.reports.forEach((r) => (r.userId = swap(r.userId)));
    db.chats.forEach((c) => (c.userId = swap(c.userId)));
    db.courses.forEach((c) => (c.assignedUserIds = c.assignedUserIds.map(swap)));
    old.id = user.id;
  }
  saveDb();
}
