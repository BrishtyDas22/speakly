"use client";

import { usePathname } from "next/navigation";
import { LuLibrary, LuUsers, LuUsersRound } from "react-icons/lu";
import { AppShell, type NavItem } from "@/components/app-shell";
import { RoleGuard } from "@/components/role-guard";

const NAV: NavItem[] = [
  { href: "/admin/users", label: "Users", icon: LuUsers },
  { href: "/admin/teams", label: "Teams", icon: LuUsersRound },
  { href: "/admin/courses", label: "Courses", icon: LuLibrary },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  // The admin login page is the one admin page open to signed-out visitors.
  if (usePathname() === "/admin/login") return <>{children}</>;
  return (
    <RoleGuard role="admin">
      <AppShell nav={NAV} area="admin">
        {children}
      </AppShell>
    </RoleGuard>
  );
}
