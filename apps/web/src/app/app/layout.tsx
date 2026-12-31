"use client";

import { usePathname } from "next/navigation";
import { LuBookOpen, LuLayoutDashboard, LuMessagesSquare, LuMic, LuUser } from "react-icons/lu";
import { AppShell, type NavItem } from "@/components/app-shell";
import { ASSESSMENT_PATH, AssessmentGate } from "@/components/assessment-gate";
import { RoleGuard } from "@/components/role-guard";

const NAV: NavItem[] = [
  { href: "/app", label: "Dashboard", icon: LuLayoutDashboard, exact: true },
  { href: "/app/speech", label: "Speech Analyzer", icon: LuMic },
  { href: "/app/roleplay", label: "Role Play", icon: LuMessagesSquare },
  { href: "/app/courses", label: "My Courses", icon: LuBookOpen },
  { href: "/app/profile", label: "Profile", icon: LuUser },
];

export default function UserLayout({ children }: { children: React.ReactNode }) {
  // The first assessment is shown without the menu, so there is nowhere else to go.
  const assessing = usePathname() === ASSESSMENT_PATH;
  return (
    <RoleGuard role="user">
      <AssessmentGate>
        {assessing ? (
          children
        ) : (
          <AppShell nav={NAV} area="user">
            {children}
          </AppShell>
        )}
      </AssessmentGate>
    </RoleGuard>
  );
}
