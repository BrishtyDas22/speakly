"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { xpOf } from "./mock/api";
import { subscribeDb } from "./mock/db";

export interface QueryState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setData: (d: T) => void;
}

/** Tiny data-fetching hook: loading / error / data / reload. */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fnRef
      .current()
      .then((d) => {
        if (!alive) return;
        setData(d);
        setLoading(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Something went wrong.");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, reload, setData };
}

/** Live total XP for the header — updates whenever the mock DB changes. */
export function useLiveXp(userId: string | undefined) {
  const [xp, setXp] = useState(0);
  useEffect(() => {
    if (!userId) return;
    const update = () => setXp(xpOf(userId));
    update();
    return subscribeDb(update);
  }, [userId]);
  return xp;
}

/** Read a query-string param on the client without needing a Suspense boundary. */
export function useSearchParam(name: string): string | null | undefined {
  const [value, setValue] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    setValue(new URLSearchParams(window.location.search).get(name));
  }, [name]);
  return value; // undefined = not read yet
}

/** false on first paint, true right after — lets CSS transitions animate from 0. */
export function useMounted(delay = 60) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setM(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return m;
}
