# Speakly-তে কাজ করার নিয়ম (PR guide)

এই পেজটা একবার পুরো পড়ে নাও। কোথাও আটকে গেলে নিচের **"সাধারণ সমস্যা"** অংশ দেখো।

---

## ৫টা নিয়ম (এগুলো কখনো ভাঙবে না)

1. **`main` বা `develop`-এ সরাসরি push করবে না।** সবসময় নিজের branch বানিয়ে PR খুলবে।
2. **PR সবসময় `develop`-এর দিকে খুলবে**, কখনো `main`-এর দিকে না।
3. **শুধু নিজের অংশের ফোল্ডারে কাজ করবে।** অন্যের ফোল্ডারে বদল লাগলে সেই মানুষের লেখা "ok" PR-এর comment-এ থাকতে হবে।
4. **কোনো secret commit করবে না।** `.env`, password, API key, database URL — কিছুই না। রিপো **public**, সবাই দেখতে পায়।
5. **Merge করবে শুধু repo owner (BrishtyDas22)।** তোমার কাজ PR খোলা আর review-এর কথামতো ঠিক করা।

Merge হওয়ার শর্ত: **CI সবুজ ✅** + **owner-এর Approve ✅**। দুটোর একটাও না থাকলে GitHub merge বাটন বন্ধ রাখবে।

---

## কে কোথায় কাজ করবে

| অংশ                     | Backend (NestJS)                                                                       | AI (Python)                                   | Frontend (Next.js)                              |
| ----------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------- |
| Speech Analyzer         | `apps/api/src/modules/speech-analyzer`                                                 | `services/ai/app/routers/speech_analyzer.py`  | `apps/web/src/app/app/speech`, `app/report`     |
| Role Play               | `apps/api/src/modules/roleplay`                                                        | `services/ai/app/routers/roleplay.py`         | `apps/web/src/app/app/roleplay`                 |
| Admin: users            | `apps/api/src/modules/admin-users`                                                     | —                                             | `apps/web/src/app/admin/users`, `admin/teams`   |
| Courses + lesson videos | `apps/api/src/modules/courses`                                                         | —                                             | `apps/web/src/app/app/courses`, `admin/courses` |
| Voice assessment        | `apps/api/src/modules/voice-assessment`                                                | `services/ai/app/routers/voice_assessment.py` | —                                               |
| Auth                    | `apps/api/src/modules/auth`                                                            | —                                             | `apps/web/src/app/login`, `signup`              |
| Docker                  | সব `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.github/workflows/docker.yml` |                                               |                                                 |

**Shared ফাইল** — এগুলোতে শুধু নিজের অংশের ১–২ লাইন যোগ করবে, আর PR description-এ লিখবে কেন:
`apps/api/src/app.module.ts`, `apps/api/prisma/schema.prisma`, `services/ai/app/main.py`, `apps/web/src/components/app-shell.tsx`, `apps/web/src/lib/types.ts`, `apps/web/src/lib/mock/`, যেকোনো `package.json`, `requirements.txt`, `.github/`।

---

## প্রথমবার সেটআপ (একবারই করতে হবে)

**লাগবে:** [Git](https://git-scm.com/downloads), [Node.js 22](https://nodejs.org/) (LTS), VS Code। AI-তে কাজ করলে [Python 3.12](https://www.python.org/downloads/)।

Windows-এ **PowerShell** খুলে একটা একটা করে চালাও:

```powershell
# 1. pnpm install (Administrator লাগে না)
npm install -g pnpm@10.28.0
pnpm -v                      # 10.28.0 দেখাবে

# 2. রিপো নামাও
git clone https://github.com/BrishtyDas22/speakly.git
cd speakly

# 3. নিজের নাম আর ইমেইল (GitHub-এর মতোই) — একবার
git config --global user.name "তোমার নাম"
git config --global user.email "তোমার-github-ইমেইল"

# 4. package install
pnpm install
```

চালিয়ে দেখো:

```powershell
pnpm --filter @speakly/web dev     # browser-এ http://localhost:3000
```

---

## প্রতিবার কাজ: ধাপে ধাপে

### ধাপ ১ — `develop` আপডেট করো

```powershell
git checkout develop
git pull
pnpm install          # কেউ নতুন package যোগ করলে লাগে
```

### ধাপ ২ — নতুন branch বানাও

নাম: `<type>/<অংশ>-<ছোট-কাজ>` (ছোট হাতের অক্ষর, space-এর বদলে `-`)

```powershell
git checkout -b feat/roleplay-start-chat
```

| type       | কখন                 |
| ---------- | ------------------- |
| `feat`     | নতুন feature        |
| `fix`      | bug ঠিক করা         |
| `refactor` | কোড গোছানো, কাজ একই |
| `test`     | শুধু test           |
| `docs`     | শুধু লেখা/README    |
| `chore`    | config, package     |

### ধাপ ৩ — কাজ করো, তারপর চেক চালাও

```powershell
pnpm format      # formatting নিজে ঠিক করে দেয়
pnpm check       # CI যা চালায়, সেটাই local-এ চালায়
```

`pnpm check` সবুজ না হলে push করবে না। লাল হলে error পড়ে ঠিক করো (নিচে "সাধারণ সমস্যা" দেখো)।

AI service-এ কাজ করলে:

```powershell
cd services/ai
pip install -r requirements-dev.txt
ruff check . ; ruff format . ; pytest
cd ../..
```

### ধাপ ৪ — commit আর push

```powershell
git add .
git status                                   # .env বা বড় ফাইল নেই তো? দেখে নাও
git commit -m "feat(roleplay): start a new chat"
git push -u origin feat/roleplay-start-chat
```

### ধাপ ৫ — GitHub-এ PR খোলো

1. GitHub-এ রিপো খুললে হলুদ বক্সে **Compare & pull request** আসবে → click।
2. ওপরে দেখো: **base: `develop`** ← compare: তোমার branch। base `main` হলে বদলে `develop` করো।
3. **Title** দাও নিয়ম মেনে (নিচে দেখো)।
4. **Description**-এর ফর্মটা পুরো পূরণ করো। বিশেষ করে **How was it tested?** — screenshot বা output দাও।
5. **Create pull request**।

### ধাপ ৬ — CI আর review-এর অপেক্ষা

- PR-এর নিচে check-গুলো চলবে (২–৩ মিনিট)। সব সবুজ ✅ হওয়া পর্যন্ত অপেক্ষা করো।
- **লাল ❌ হলে:** check-এর পাশে **Details** → কী error দেখো → local-এ ঠিক করো → আবার commit + `git push`। **নতুন PR খুলবে না**, একই PR আপডেট হয়ে যাবে।
- Owner review করবেন:
  - **Approve** ✅ → owner merge করবেন। তোমার কাজ শেষ।
  - **Request changes** ✏️ → comment পড়ো, ঠিক করো, push করো, তারপর PR-এ comment দাও: "Fixed, please re-review"।

### ধাপ ৭ — merge হওয়ার পর

```powershell
git checkout develop
git pull
git branch -D feat/roleplay-start-chat      # পুরনো branch মুছে দাও
```

পরের কাজের জন্য আবার **ধাপ ১** থেকে।

---

## PR title-এর নিয়ম

ফরম্যাট: `type(অংশ): কী করেছ` — ছোট হাতের অক্ষরে, ইংরেজিতে।

| ✅ ঠিক                                        | ❌ ভুল            |
| --------------------------------------------- | ----------------- |
| `feat(roleplay): start a new chat`            | `roleplay done`   |
| `fix(admin-users): search by email`           | `Update page.tsx` |
| `feat(speech-analyzer): upload one recording` | `changes`         |
| `docs: add setup steps`                       | `fixed bug...`    |

Title ভুল হলে **PR title** check লাল হবে। PR-এর পেজে title-এর পাশে **Edit** চেপে ঠিক করে দিলেই আবার সবুজ হবে।

---

## ভালো PR-এর চেকলিস্ট

- [ ] PR **ছোট** — একটা PR = একটা কাজ। ~৫০০ লাইনের বেশি হলে ভাগ করো (যেমন: আগে database, তারপর API, তারপর page)।
- [ ] **Test আছে** — নতুন logic-এর জন্য অন্তত ১–২টা test:
  - API: `*.spec.ts` (উদাহরণ: `apps/api/src/health/health.controller.spec.ts`)
  - Web: `*.test.ts` (উদাহরণ: `apps/web/src/lib/level.test.ts`)
  - AI: `services/ai/tests/test_*.py` (উদাহরণ: `tests/test_health.py`)
- [ ] `console.log` / `print()` রেখে দাওনি।
- [ ] নতুন env variable লাগলে `.env.example`-এ নকল মান দিয়ে যোগ করেছ।
- [ ] নতুন package যোগ করলে description-এ কারণ লিখেছ।
- [ ] Database (Prisma) বদলালে নতুন migration আছে (নিচে দেখো)।

### Database (Prisma) বদলালে

```powershell
# schema.prisma-তে নিজের model যোগ করো, তারপর:
pnpm --filter @speakly/api db:migrate      # নাম দাও, যেমন: add_roleplay_chats
```

- এক PR-এ একটাই নতুন migration।
- আগে merge হওয়া migration **কখনো edit বা delete করবে না**।

### AI service-এ

- Model **একবার** load করবে (server চালুর সময়), প্রতি request-এ না।
- Paid বা limit-ওয়ালা API (OpenAI, Google Speech ইত্যাদি) ব্যবহার করবে না। সব ফ্রি আর নিজের server-এ।
- `requirements.txt`-এ প্রতিটা package-এর version দেবে: `transformers==4.57.1`, শুধু `transformers` না।
- Model ফাইল কখনো commit করবে না।

---

## সাধারণ সমস্যা আর সমাধান

| সমস্যা                                                  | সমাধান                                                                                                                      |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `corepack enable` → `EPERM: operation not permitted`    | corepack লাগবে না। `npm install -g pnpm@10.28.0` চালাও।                                                                     |
| `pnpm : ... running scripts is disabled on this system` | একবার চালাও: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` → `Y`                                                    |
| `pnpm` is not recognized                                | PowerShell বন্ধ করে আবার খোলো। তাও না হলে `npm install -g pnpm@10.28.0` আবার চালাও।                                         |
| CI-তে **Format check** লাল                              | local-এ `pnpm format` চালাও → commit → push                                                                                 |
| CI-তে **Lint** লাল                                      | `pnpm lint` চালাও, error-এর ফাইল আর লাইন দেখে ঠিক করো                                                                       |
| CI-তে **Typecheck** লাল                                 | `pnpm typecheck` চালাও, TypeScript-এর type ভুল ঠিক করো                                                                      |
| CI-তে **ERR_PNPM_OUTDATED_LOCKFILE**                    | package.json বদলেছ কিন্তু lockfile না। `pnpm install` চালাও, `pnpm-lock.yaml` সহ commit করো                                 |
| CI-তে **Secret scan** লাল                               | কোডে key/password আছে। মুছে দাও, আর owner-কে জানাও — key টা বদলাতে হবে                                                      |
| `git push` → `rejected` বা `protected branch`           | তুমি `develop`/`main`-এ push করছ। নিজের branch বানাও (ধাপ ২)                                                                |
| PR-এ **This branch has conflicts**                      | `git checkout develop; git pull; git checkout <তোমার-branch>; git merge develop` → conflict-এর ফাইল ঠিক করো → commit → push |
| ভুল branch-এ কাজ করে ফেলেছ (commit করোনি)               | `git checkout -b feat/<নতুন-নাম>` — পরিবর্তনগুলো নতুন branch-এ চলে যাবে                                                     |

আটকে গেলে PR-এ comment করো বা group-এ error-এর **screenshot** দাও। "কাজ করছে না" লিখলে কেউ সাহায্য করতে পারবে না — পুরো error message দাও।
