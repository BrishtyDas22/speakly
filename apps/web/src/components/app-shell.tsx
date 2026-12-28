"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { IconType } from "react-icons";
import { LuLogOut, LuMenu, LuRotateCcw, LuX, LuZap } from "react-icons/lu";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { useLiveXp } from "@/lib/hooks";
import { resetDb } from "@/lib/mock/db";
import { Avatar } from "./ui/primitives";

export interface NavItem {
  href: string;
  label: string;
  icon: IconType;
  exact?: boolean;
}

export function Logo({
  className,
  inverted,
  textClassName,
}: {
  className?: string;
  inverted?: boolean;
  textClassName?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative flex size-8 items-center justify-center rounded-lg bg-brand-600 shadow-brand">
        <span className="flex h-4 items-end gap-[3px]">
          {[55, 100, 70, 40].map((h, i) => (
            <span
              key={i}
              className={i === 1 ? "w-[3px] rounded-full bg-sun-400" : "w-[3px] rounded-full bg-white"}
              style={{ height: `${h}%` }}
            />
          ))}
        </span>
      </span>
      <span
        className={cn(
          "font-display text-lg font-semibold tracking-tight",
          inverted ? "text-white" : "text-ink",
          textClassName,
        )}
      >
        Speakly
      </span>
    </span>
  );
}

export function AppShell({
  nav,
  area,
  children,
}: {
  nav: NavItem[];
  area: "user" | "admin";
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const xp = useLiveXp(area === "user" ? user?.id : undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

  const [logoutError, setLogoutError] = useState<string | null>(null);
  const onLogout = async () => {
    setLogoutError(null);
    try {
      await logout();
      router.replace("/login");
    } catch (e) {
      // Still signed in (the server never answered): stay here and say so.
      setLogoutError(e instanceof Error ? e.message : "Could not log out. Please try again.");
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Link href={area === "admin" ? "/admin/users" : "/app"}>
          <Logo />
        </Link>
        <button
          className="rounded-full p-2 text-ink-soft hover:bg-ink/5 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close menu"
        >
          <LuX className="size-5" />
        </button>
      </div>
      {area === "admin" && (
        <div className="mx-5 mb-2 rounded-lg bg-ink px-2.5 py-1 text-center text-[11px] font-semibold tracking-widest text-white uppercase">
          Admin panel
        </div>
      )}
      <nav className="mt-3 flex-1 space-y-1 px-3">
        {nav.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition",
                active ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-ink/[0.03] hover:text-ink",
              )}
            >
              <span
                className={cn(
                  "flex size-6 items-center justify-center transition",
                  active ? "text-brand-600" : "text-ink-faint group-hover:text-brand-600",
                )}
              >
                <item.icon className="size-4" />
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="p-4">
        <button
          onClick={() => {
            resetDb();
            window.location.reload();
          }}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium text-ink-faint hover:bg-ink/5 hover:text-ink-soft"
          title="Restore the mock seed data"
        >
          <LuRotateCcw className="size-3" /> Reset demo data
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-canvas/70 backdrop-blur lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <aside className="animate-rise absolute inset-y-0 left-0 w-72 bg-canvas shadow-lift">{sidebar}</aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line/60 bg-canvas/80 px-4 backdrop-blur-md sm:px-6 lg:px-10">
        <button
          className="-ml-1 rounded-full p-2 text-ink hover:bg-ink/5 lg:hidden"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
        >
          <LuMenu className="size-5" />
        </button>
        <Link href={area === "admin" ? "/admin/users" : "/app"} className="lg:hidden">
          <Logo textClassName="hidden sm:inline" />
        </Link>
        <div className="flex-1" />
        {area === "user" && (
          <div className="flex items-center gap-1.5 rounded-lg bg-sun-100 px-2.5 py-1.5 text-[13px] font-semibold text-ink ring-1 ring-sun-300">
            <LuZap className="size-3.5 fill-sun-500 text-sun-600" />
            <span className="tabular-nums">{xp.toLocaleString()}</span>
            <span className="font-medium text-sun-700">XP</span>
          </div>
        )}
        {user && (
          <div className="flex items-center gap-2.5 sm:pl-2">
            <Avatar name={user.name} color={user.avatarColor} size={32} />
            <div className="hidden leading-tight md:block">
              <div className="text-sm font-semibold">{user.name}</div>
              <div className="text-xs text-ink-faint capitalize">{user.role}</div>
            </div>
          </div>
        )}
        <button
          onClick={onLogout}
          className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition hover:bg-ink/5 hover:text-ink"
        >
          <LuLogOut className="size-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </header>

      {logoutError && (
        <p
          role="alert"
          className="fixed top-20 right-4 z-50 max-w-sm rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 shadow-lift ring-1 ring-rose-100"
        >
          {logoutError} You are still signed in.
        </p>
      )}

      <main className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">{children}</main>
    </div>
  );
}
