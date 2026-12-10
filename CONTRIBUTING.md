# Speakly-তে কীভাবে কাজ করবে

## মূল নিয়ম

- `main` আর `develop`-এ কেউ সরাসরি push করতে পারবে না। সব কাজ নিজের branch থেকে PR দিয়ে আসবে।
- PR সবসময় **`develop`**-এর দিকে খুলবে।
- Merge হবে দুটো শর্তে: **CI সবুজ** আর **repo owner-এর approve**। Merge হবে squash দিয়ে।
- শুধু নিজের অংশের ফোল্ডারে কাজ করবে। অন্যের ফোল্ডারে বদল লাগলে সেই owner-এর লেখা "ok" PR-এ থাকতে হবে।
- Secret (`.env`, password, API key, Neon URL) কখনো commit করবে না। রিপো public।

## কে কোথায় কাজ করবে

| অংশ                     | Backend                                 | AI router                                     | Frontend                                        |
| ----------------------- | --------------------------------------- | --------------------------------------------- | ----------------------------------------------- |
| Speech Analyzer         | `apps/api/src/modules/speech-analyzer`  | `services/ai/app/routers/speech_analyzer.py`  | `apps/web/src/app/app/speech`                   |
| Role Play               | `apps/api/src/modules/roleplay`         | `services/ai/app/routers/roleplay.py`         | `apps/web/src/app/app/roleplay`                 |
| Admin: users            | `apps/api/src/modules/admin-users`      | —                                             | `apps/web/src/app/admin/users`, `admin/teams`   |
| Courses + lesson videos | `apps/api/src/modules/courses`          | —                                             | `apps/web/src/app/app/courses`, `admin/courses` |
| Voice assessment        | `apps/api/src/modules/voice-assessment` | `services/ai/app/routers/voice_assessment.py` | —                                               |
| Auth                    | `apps/api/src/modules/auth`             | —                                             | `apps/web/src/app/login`, `signup`              |

Shared জায়গা, যেখানে বদলের আগে owner-কে জানাতে হবে: `apps/api/src/app.module.ts`, `apps/api/prisma/schema.prisma`, `services/ai/app/main.py`, `apps/web/src/components/app-shell.tsx`, `apps/web/src/lib/types.ts`, `package.json`, `.github/`, `docker-compose.yml`, সব `Dockerfile`।

## ধাপে ধাপে: একটা কাজ থেকে PR

```bash
# 1. develop আপডেট করো
git checkout develop
git pull

# 2. নতুন branch বানাও:  <type>/<part>-<short-task>
git checkout -b feat/speech-analyzer-upload

# 3. কাজ করো, তারপর push-এর আগে চেক চালাও
pnpm format
pnpm check
#    AI-তে কাজ করলে: cd services/ai && ruff check . && ruff format --check . && pytest

# 4. commit আর push
git add .
git commit -m "feat(speech-analyzer): upload one recording per topic"
git push -u origin feat/speech-analyzer-upload
```

5. GitHub-এ **Compare & pull request** চাপো। Base `develop` আছে কিনা দেখো।
6. PR template পুরো পূরণ করো, বিশেষ করে **How was it tested?**।
7. CI লাল হলে failed job খুলে কারণ পড়ো, ঠিক করে আবার push করো। একই PR আপডেট হবে, নতুন PR খুলবে না।
8. Review-তে "Request changes" এলে ঠিক করে push করো, তারপর PR-এ comment দিয়ে জানাও।
9. Merge হলে local branch মুছে দাও: `git checkout develop && git pull && git branch -D feat/speech-analyzer-upload`

## Branch আর PR title-এর নাম

Type: `feat` (নতুন feature), `fix` (bug), `refactor`, `test`, `docs`, `chore`, `ci`, `style`, `perf`, `build`।

- Branch: `feat/roleplay-end-early`, `fix/admin-users-search`
- PR title: `feat(roleplay): end chat early`, `fix(admin-users): search by email`

Title এই ফরম্যাটে না হলে **PR title** check লাল হবে।

## টেস্ট

- নতুন logic-এর জন্য অন্তত ১–২টা unit test লিখবে।
  - API: `*.spec.ts` ফাইল (Jest), যেমন `apps/api/src/health/health.controller.spec.ts`।
  - Web: `*.test.ts` ফাইল (Vitest), যেমন `apps/web/src/lib/level.test.ts`।
  - AI: `services/ai/tests/test_*.py` (pytest)।
- টেস্ট ছাড়া নতুন feature-এর PR সাধারণত approve হবে না।

## Database (Prisma)

- নিজের model `apps/api/prisma/schema.prisma`-তে যোগ করো, তারপর `pnpm --filter @speakly/api db:migrate` চালিয়ে migration বানাও (নাম দাও, যেমন `add_roleplay_chats`)।
- এক PR-এ একটাই নতুন migration। আগে merge হওয়া migration কখনো edit করবে না।
- Shared Neon database-এ কেউ হাতে migration চালাবে না।

## PR ছোট রাখো

- একটা PR = একটা কাজ। ~৫০০ লাইনের বেশি হলে ভাগ করে দাও।
- কাজ বড় হলে আগে ছোট ছোট PR: model + migration → API → frontend।
