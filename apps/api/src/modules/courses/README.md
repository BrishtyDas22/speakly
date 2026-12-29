# Courses and lessons

**Owner:** Raian (`raianrunam`)

Courses and lessons that the admin creates; lesson videos. The responses use the same shapes as
`Course`, `Lesson` and `Topic` in `apps/web/src/lib/types.ts`.

| Method | Path                                              | What it does                                                                                                                               |
| ------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/admin/courses`                                  | All courses, each with how many learners it reaches                                                                                        |
| GET    | `/admin/courses/lessons`                          | Every lesson of every course (to compose a new course)                                                                                     |
| GET    | `/admin/courses/:id`                              | One course                                                                                                                                 |
| POST   | `/admin/courses`                                  | Create a course (`name`, `description`, `builtWith`, `lessons`)                                                                            |
| PUT    | `/admin/courses/:id`                              | Save a course; lessons/topics that keep their id stay linked to reports                                                                    |
| DELETE | `/admin/courses/:id`                              | Delete a course                                                                                                                            |
| POST   | `/admin/courses/:id/assign`                       | Add `userIds` / `teamIds`; returns `{ reached }`                                                                                           |
| GET    | `/users/:userId/courses`                          | Courses given to a learner (directly or via team), with progress                                                                           |
| GET    | `/users/:userId/courses/:courseId`                | One of those courses                                                                                                                       |
| GET    | `/users/:userId/lessons/:lessonId/video-progress` | How far the learner watched the lesson's current video                                                                                     |
| POST   | `/users/:userId/lessons/:lessonId/video-progress` | Save a player report `{ youtubeId, positionSec, durationSec, ended }`; returns the new progress                                            |
| POST   | `/users/:userId/courses/ai/words`                 | Learner gives exactly 10 words; the AI builds a course from exactly those words and assigns it to them                                     |
| POST   | `/users/:userId/courses/ai/library`               | Learner sends `{ kind: "article" \| "tense", topic? }`; the AI builds a course from the existing video lessons                             |
| POST   | `/admin/courses/ai/draft`                         | Admin only. Body `{ prompt, draft? }`. The AI drafts a course or changes the draft on screen and answers `{ reply, draft }`. Saves nothing |

Notes:

- **No login yet.** When the auth part is merged, `admin/*` gets the admin guard and the learner id
  comes from the session instead of the URL.
- A lesson video is saved in `Lesson.videoUrl` as a YouTube URL; the API returns `video.youtubeId`.
  Its title is in `Lesson.videoTitle`; when empty, the lesson title is returned.
- Video progress uses the same rules as the web player (`video-progress.ts`): watched at 90%, the
  furthest point never goes down. It is kept per user, lesson and video, so a replaced video starts
  fresh. Reporting an old video id returns 409, so the player knows to reload the lesson.
- The database client is the shared `src/prisma/prisma.service.ts`.
- Saving a course runs many queries in one transaction, so `create` and `update` allow it up to 30 seconds (Prisma's default is 5).

Changing files in another part's folder needs a written "ok" from that owner in the PR.

## Course AI (Google Gemini)

- Needs `GEMINI_API_KEY` in `apps/api/.env` (optional `GEMINI_MODEL`, tried first; then `gemini-3.5-flash` and `gemini-3.1-flash-lite` are tried in order). Without it the two routes answer 503.
- Optional provider list: `LLM_PROVIDER_ORDER` (default `gemini`; for example `freellm,gemini` tries FreeLLMAPI first and Gemini if it fails). `freellm` is used only when `FREELLM_API_KEY` is set (also `FREELLM_BASE_URL`, `FREELLM_MODEL`). Code: `ai/freellm-client.ts` and `ai/provider-router.ts`. Setup and rules: `docs/llm-gateway.md`.
- The "memory" is `ai/ai-rules.ts`: the rules for each mode (exactly 10 words, only existing lessons, max lessons, 3 questions per lesson) and a version number.
- The AI only proposes. `ai/course-ai.ts` checks the answer against the rules: every learner word exactly once and no other word; only lesson ids that were offered. If the answer breaks a rule it is asked once more, then a safe fallback course is built, so the rules always hold.
- Library courses copy existing lessons (video, notes, gaps, topics); no link or video is made up by the AI.
- Limit: one learner may ask 5 times per hour (`AI_RULES.limits`, counted with `allowAttempt()` from `auth/rate-limit.ts`, key `ai-course:<userId>`), because one try can cost up to 4 Gemini requests. The 6th try answers 429 before Gemini is called. A wrong request (not 10 words, unknown kind) is refused with 400 and does not use up a try. Each Gemini call times out after 20 s, so the worst case (80 s) ends before the 120 s web proxy limit.
- A learner's course is saved with `createdById` = that learner. Courses made by a learner stay out of the admin "All courses" list and out of the lesson library (`NOT_LEARNER_MADE` in `courses.service.ts`), so library lessons are not copied again and again. They still show on the learner's own My Courses.
- Admin AI builder (`POST /admin/courses/ai/draft`, used by the chat on `/admin/courses/new`): the admin describes a course or a change, the AI answers the whole draft, the admin reviews it and saves with the normal Save button. The draft is checked by `ai/admin-draft.ts` against `AI_RULES.admin` (1 to 8 lessons, 1 to 3 topics, 2 to 5 questions per topic, notes, a fill-in-the-gaps text with valid `[right|wrong]` gaps, word practice only as exactly 10 words) and then by the same checks as saving a course. Lesson and topic ids are kept only if they were in the draft the admin sent. The AI never sees or changes videos: they are copied back from the old draft by lesson id, and a new lesson has none. If the AI breaks a rule twice the route answers 502 and no course is invented. Limit: 20 messages per admin per hour (`ai-admin:<adminId>`).
