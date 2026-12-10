import type { Db } from "../types";
import { buildSeed } from "./seed";

/*
 * In-browser mock database. Seeded on first load, then persisted to
 * localStorage so changes (new sessions, teams, courses) survive reloads.
 * Replace the api.ts layer with real fetch calls when the backend is ready.
 */

const KEY = "speakly.mockdb.v3";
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
