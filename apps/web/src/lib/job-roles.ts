/*
 * Job roles at Brain Station 23 and how strong their spoken English should be.
 * The ids must stay in step with apps/api/src/modules/auth/job-roles.ts (job-roles.test.ts checks it).
 */

export type RoleGroup =
  | "engineering"
  | "quality"
  | "business"
  | "leadership"
  | "security"
  | "design"
  | "people"
  | "operations";

export type TargetLevel = "Basic" | "Working" | "Advanced";

export interface LevelTarget {
  /** Lowest fluency band (see services/ai/app/core/fluency_band.py). */
  fluencyBand: number;
  /** Lowest pronunciation score in percent. */
  pronunciation: number;
  /** Most long pauses, fillers, repeats and self-fixes per 100 words that still reaches the band. */
  maxHesitations: number;
}

export const LEVEL_TARGETS: Record<TargetLevel, LevelTarget> = {
  Basic: { fluencyBand: 5, pronunciation: 70, maxHesitations: 11 },
  Working: { fluencyBand: 6, pronunciation: 75, maxHesitations: 7 },
  Advanced: { fluencyBand: 7, pronunciation: 85, maxHesitations: 4 },
};

export interface JobRole {
  id: string;
  label: string;
  /** Null: only the topics for everyone. */
  group: RoleGroup | null;
  level: TargetLevel;
}

export const JOB_ROLES: JobRole[] = [
  { id: "accounts-finance", label: "Accounts & Finance", group: "operations", level: "Basic" },
  { id: "admin", label: "Admin", group: "operations", level: "Basic" },
  { id: "business-analyst", label: "Business Analyst", group: "business", level: "Advanced" },
  { id: "business-development", label: "Business Development", group: "business", level: "Advanced" },
  { id: "consultant", label: "Consultant", group: "business", level: "Advanced" },
  { id: "cxo", label: "CXO", group: "leadership", level: "Advanced" },
  { id: "cybersecurity", label: "Cybersecurity Services", group: "security", level: "Working" },
  { id: "designer", label: "Designer", group: "design", level: "Working" },
  { id: "development", label: "Development", group: "engineering", level: "Basic" },
  { id: "growth", label: "Growth Team", group: "business", level: "Advanced" },
  { id: "hr", label: "Happiness & Success (HR)", group: "people", level: "Working" },
  { id: "it", label: "IT", group: "engineering", level: "Basic" },
  { id: "learning-development", label: "L&D", group: "people", level: "Working" },
  { id: "office-staff", label: "Office Staff", group: "operations", level: "Basic" },
  { id: "project-management", label: "Project Management", group: "leadership", level: "Advanced" },
  { id: "quality-compliance", label: "Quality & Compliance", group: "quality", level: "Basic" },
  { id: "sqa", label: "SQA", group: "quality", level: "Basic" },
  { id: "ux-ui", label: "UX-UI", group: "design", level: "Working" },
  { id: "other", label: "Other", group: null, level: "Basic" },
];

export const jobRole = (id: string | null | undefined): JobRole | undefined => JOB_ROLES.find((r) => r.id === id);

/** What a report keeps, so a later change of the targets does not change old reports. */
export interface RoleTarget {
  role: string;
  level: TargetLevel;
  fluencyBand: number;
  pronunciation: number;
}

export function roleTargetOf(id: string | null | undefined): RoleTarget | undefined {
  const role = jobRole(id);
  if (!role) return undefined;
  const { fluencyBand, pronunciation } = LEVEL_TARGETS[role.level];
  return { role: role.label, level: role.level, fluencyBand, pronunciation };
}
