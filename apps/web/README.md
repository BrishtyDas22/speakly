# Speakly — ELSA Clone Frontend (v1)

The frontend for the PRD _ELSA Clone – Frontend PRD (v1)_, built with Next.js (App Router), TypeScript and Tailwind CSS v4.
It runs on **mock data only**: there's no backend yet.

> "Speakly" is a placeholder brand name. Change it in `src/components/app-shell.tsx` (`Logo`) and `src/app/layout.tsx`.

## Run it

From the repo root (see the root `README.md` for first-time setup):

```bash
pnpm install
pnpm --filter @speakly/web dev
# open http://localhost:3000
```

Checks: `pnpm --filter @speakly/web lint`, `typecheck`, `test`, `build`.

Demo logins (any password works):

| Role  | Email            |
| ----- | ---------------- |
| User  | `user@demo.com`  |
| Admin | `admin@demo.com` |

You can also fill these in with one click on the login page. Signup creates a new user with no data, which is useful for checking empty states.

Speech Analyzer shows all questions of a topic together; the user answers them in **one recording**. Role Play still records one answer per question.

Mic recording needs **HTTPS or localhost**. If the mic is blocked, the recorder shows instructions and a **"Use demo recording"** button so you can test the flow without a microphone.

## Dev helpers

- **Error states**: add `?mockError=1` to any URL and every API call fails (e.g. `/app?mockError=1`).
- **Reset demo data**: button at the bottom of the sidebar. Mock data persists in `localStorage`.

## Pages (14 + extras)

| Area   | Route                                                                                                                     | File                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Public | `/` animated landing page (Sign in / Register)                                                                            | `src/app/page.tsx`                |
| Public | `/login`, `/signup`                                                                                                       | `src/app/login`, `src/app/signup` |
| User   | `/app` Dashboard                                                                                                          | `src/app/app/page.tsx`            |
| User   | `/app/speech` Speech Analyzer — 20-topic picker → questions → one recording (`?course=&topic=` when opened from a course) | `src/app/app/speech`              |
| User   | `/app/report/:id` Feedback Report                                                                                         | `src/app/app/report/[id]`         |
| User   | `/app/roleplay` Role Play (`?chat=` opens a chat)                                                                         | `src/app/app/roleplay`            |
| User   | `/app/courses`, `/app/courses/:id`                                                                                        | `src/app/app/courses`             |
| User   | `/app/profile`                                                                                                            | `src/app/app/profile`             |
| Admin  | `/admin/users`, `/admin/users/:id`                                                                                        | `src/app/admin/users`             |
| Admin  | `/admin/users/:id/reports/:reportId` read-only report                                                                     |                                   |
| Admin  | `/admin/teams`                                                                                                            | `src/app/admin/teams`             |
| Admin  | `/admin/courses` Course Library                                                                                           | `src/app/admin/courses`           |
| Admin  | `/admin/courses/new` AI Course Builder (`?edit=` to edit)                                                                 |                                   |
| Admin  | `/admin/courses/compose` Compose from existing                                                                            |                                   |

## Theme & motion

- Colors: teal `brand-*` (`#087c91`, action `#29cfca`, mint `#d9f5f5`) + warm amber `sun-*` (`#ffb547`) for XP and rewards — see `src/app/globals.css`.
- Motion utilities: `animate-word` (headline word reveal), `animate-morph` (blob), `tilt` (3D hover), `animate-marquee`, `animate-wave`, `animate-pop`, `animate-float`; bars, rings and numbers animate from 0 on mount.
- `Reveal` / `CountUp` (`components/reveal.tsx`) animate sections on scroll; `Confetti` fires on a freshly finished report (`?new=1`).
- Animations respect `prefers-reduced-motion`.

## Shared components (`src/components`)

| PRD component                               | File                                       |
| ------------------------------------------- | ------------------------------------------ |
| `FeedbackReport`                            | `feedback-report.tsx`                      |
| `MicRecorder` (+ `useRecorder`, `Waveform`) | `mic-recorder.tsx`, `audio-player.tsx`     |
| `LevelBadge`                                | `level-badge.tsx`                          |
| `ScoreBar` (+ `ScoreRing`)                  | `score-bar.tsx`                            |
| `RadarChart`, `ProgressLineChart`           | `charts.tsx` (plain SVG, no chart library) |
| `ChatLayout`                                | `chat-layout.tsx`                          |
| `AssignModal`                               | `assign-modal.tsx`                         |
| `AnalyzingLoader`                           | `analyzing-loader.tsx`                     |
| `EmptyState`, `ErrorState`, skeletons       | `ui/states.tsx`                            |
| `RoleGuard` + "Access denied"               | `role-guard.tsx`                           |

## Mock API → real backend

- `src/lib/types.ts` holds the data shapes. They double as the API contract.
- `src/lib/mock/api.ts` is the only data layer pages call. Every function is `async`, so later you can replace the bodies with `fetch()` calls without changing any page.
- `src/lib/mock/seed.ts` generates 24 users, 3 teams, 3 courses and their reports, including one complete Role Play and one ended early (incomplete).
- `src/lib/level.ts` has the IELTS → CEFR/TOEFL mapping. It is **approximate**: check it against ielts.org. The A1 vs A2 rule is still a TODO.

## Notes

- Auth is mocked: the session is stored in `localStorage`. `RoleGuard` wraps `/app/*` and `/admin/*`.
- XP mock values are 20 per answered question plus 50 for a full session. The backend will decide the real values.
- The mock "AI" course builder understands: _"Build a N-lesson course on X for B1 level"_, _"add 2 more questions to lesson 2"_, _"add a lesson about …"_, _"remove lesson 3"_, _"rename course to …"_.

## Topic pictures

Each Speech Analyzer topic shows an illustration. Drop real photos into `public/topics/<topic-id>.jpg` (see `public/topics/README.txt`) and they replace the illustrations automatically.
