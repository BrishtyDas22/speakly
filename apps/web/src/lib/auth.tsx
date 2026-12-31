"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import { LATER_KEY } from "./first-assessment-api";
import { adoptUser } from "./mock/db";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string, admin?: boolean) => Promise<User>;
  signup: (name: string, email: string, password: string, invite?: string, jobRole?: string) => Promise<User>;
  setJobRole: (jobRole: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function homeFor(user: User) {
  return user.role === "admin" ? "/admin/users" : "/app";
}

/** Mirrors the server session (an httpOnly cookie). Nothing about it is stored in the browser. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();

  const accept = useCallback((u: User | null) => {
    if (u?.role === "user") adoptUser(u);
    setUser(u);
  }, []);

  // Asked again on every page change, so a deactivated user is signed out on their next click.
  useEffect(() => {
    let current = true;
    api<{ user: User }>("/auth/me")
      .then((r) => current && accept(r.user))
      .catch((e: { status?: number }) => {
        if (current && e.status === 401) accept(null); // any other failure (server down): keep what we have
      })
      .finally(() => current && setReady(true));
    return () => {
      current = false;
    };
  }, [pathname, accept]);

  const enter = useCallback(
    async (path: string, body: object) => {
      const { user: u } = await api<{ user: User }>(path, { method: "POST", body });
      accept(u);
      return u;
    },
    [accept],
  );

  const login = useCallback(
    (email: string, password: string, admin?: boolean) =>
      enter(admin ? "/auth/admin/login" : "/auth/login", { email, password }),
    [enter],
  );
  const signup = useCallback(
    (name: string, email: string, password: string, invite?: string, jobRole?: string) =>
      enter("/auth/signup", { name, email, password, invite, jobRole }),
    [enter],
  );
  const setJobRole = useCallback(
    async (jobRole: string) => {
      const { user: u } = await api<{ user: User }>("/auth/me/job-role", { method: "PATCH", body: { jobRole } });
      accept(u);
    },
    [accept],
  );
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    sessionStorage.removeItem(LATER_KEY); // the next login is asked for the first assessment again
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, login, signup, setJobRole, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** The logged-in user inside a RoleGuard — always present there. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error("useCurrentUser called outside a guarded route");
  return user;
}
