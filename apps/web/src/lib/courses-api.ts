// Courses: the real API (apps/api/src/modules/courses) or the mock data.
// Off by default, like Role Play. Put NEXT_PUBLIC_COURSES_API=real in .env.local to use the API.
import { listTeamsAction, listUsers } from "./admin-api";
import { adminApi, courseApi as mockCourseApi, type CourseDraft, type CourseProgress } from "./mock/api";
import type { Course, Lesson, User } from "./types";

export const COURSES_API_REAL = process.env.NEXT_PUBLIC_COURSES_API === "real";

type CourseInput = Omit<Course, "id" | "createdAt" | "assignedUserIds" | "assignedTeamIds"> & { id?: string };

/**
 * Calls the API through the same-origin `/api` rewrite (see next.config.ts), so the login cookie is sent.
 * A refused request throws the API's own message.
 * `keepalive` lets a small request finish even if the tab is closed right after (used for video progress).
 */
export async function request<T>(method: string, path: string, body?: object, keepalive = false): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    keepalive,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => null);
  if (!res) throw new Error("Couldn't reach the server. Is the API running?");
  if (!res.ok) {
    // The login part answers { error: { message } }, the rest of the API answers { message }.
    const data = (await res.json().catch(() => null)) as {
      message?: string | string[];
      error?: { message?: string };
    } | null;
    const message = data?.error?.message ?? (Array.isArray(data?.message) ? data.message.join(" ") : data?.message);
    throw new Error(message ?? "Something went wrong. Please try again.");
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

// ---------- learner ----------

const realCourseApi: typeof mockCourseApi = {
  mine: (userId) => request<CourseProgress[]>("GET", `/users/${userId}/courses`),
  detail: (userId, courseId) => request<CourseProgress>("GET", `/users/${userId}/courses/${courseId}`),
};

export const courseApi = COURSES_API_REAL ? realCourseApi : mockCourseApi;

// ---------- admin ----------

/** People and teams an admin can give a course to, in the shape the Assign dialog uses. */
async function realAssignTargets() {
  const [{ users }, { teams }] = await Promise.all([listUsers(), listTeamsAction()]);
  const asUser = (u: (typeof users)[number]): User => ({
    id: u.id,
    name: u.name ?? u.email,
    email: u.email,
    role: "user",
    teamId: u.team?.id ?? null,
    joinedAt: "",
    avatarColor: u.avatarColor,
  });
  return {
    users: users.map(asUser),
    teams: teams.map((team) => ({ team, members: users.filter((u) => u.team?.id === team.id).map(asUser) })),
  };
}

const realAdmin = {
  courses: () => request<{ course: Course; assignees: number }[]>("GET", "/admin/courses"),
  course: (courseId: string) => request<Course>("GET", `/admin/courses/${courseId}`),
  saveCourse: (course: CourseInput) =>
    course.id
      ? request<Course>("PUT", `/admin/courses/${course.id}`, course)
      : request<Course>("POST", "/admin/courses", course),
  deleteCourse: async (courseId: string) => {
    await request<void>("DELETE", `/admin/courses/${courseId}`);
    return true;
  },
  assign: async (courseId: string, userIds: string[], teamIds: string[]) =>
    (await request<{ reached: number }>("POST", `/admin/courses/${courseId}/assign`, { userIds, teamIds })).reached,
  allLessons: () =>
    request<{ courseId: string; courseName: string; lesson: Lesson }[]>("GET", "/admin/courses/lessons"),
  allUsers: async () => (await realAssignTargets()).users,
  teams: async () => (await realAssignTargets()).teams,
  /** The AI drafts the course (or changes the draft on screen). Nothing is saved until the admin presses Save. */
  aiBuild: (prompt: string, draft: CourseDraft | null) =>
    request<{ reply: string; draft: CourseDraft | null }>("POST", "/admin/courses/ai/draft", { prompt, draft }),
};

const mockAdmin: typeof realAdmin = {
  courses: adminApi.courses,
  course: adminApi.course,
  saveCourse: adminApi.saveCourse,
  deleteCourse: adminApi.deleteCourse,
  assign: adminApi.assign,
  allLessons: adminApi.allLessons,
  allUsers: adminApi.allUsers,
  teams: adminApi.teams,
  aiBuild: adminApi.aiBuild,
};

export const courseAdminApi = COURSES_API_REAL ? realAdmin : mockAdmin;
