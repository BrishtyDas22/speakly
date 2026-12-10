"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi } from "./mock/api";
import { getDb } from "./mock/db";
import type { User } from "./types";

const SESSION_KEY = "speakly.session";

interface AuthContextValue {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (name: string, email: string, password: string) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function homeFor(user: User) {
  return user.role === "admin" ? "/admin/users" : "/app";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const id = window.localStorage.getItem(SESSION_KEY);
    if (id) setUser(getDb().users.find((u) => u.id === id) ?? null);
    setReady(true);
  }, []);

  const persist = (u: User | null) => {
    if (u) window.localStorage.setItem(SESSION_KEY, u.id);
    else window.localStorage.removeItem(SESSION_KEY);
    setUser(u);
  };

  const login = useCallback(async (email: string, password: string) => {
    const u = await authApi.login(email, password);
    persist(u);
    return u;
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const u = await authApi.signup(name, email, password);
    persist(u);
    return u;
  }, []);

  const logout = useCallback(() => persist(null), []);

  return <AuthContext.Provider value={{ user, ready, login, signup, logout }}>{children}</AuthContext.Provider>;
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
