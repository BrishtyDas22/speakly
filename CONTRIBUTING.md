# GitHub-এ PR কীভাবে দেবে

## মূল নিয়ম

1. **`main` বা `develop`-এ সরাসরি push করবে না।** সবসময় নিজের branch বানিয়ে PR খুলবে।
   ⚠️ `develop`-এ GitHub নিজেই push আটকায়, কিন্তু **`main`-এ আটকায় না**। তাই push-এর আগে `git branch` দিয়ে দেখে নাও তুমি কোন branch-এ আছ।
2. **PR সবসময় `develop`-এর দিকে খুলবে**, কখনো `main`-এর দিকে না।
3. **শুধু নিজের অংশের ফোল্ডারে কাজ করবে।** অন্যের ফোল্ডারে বদল লাগলে সেই মানুষের লেখা "ok" PR-এর comment-এ থাকতে হবে।
4. **কোনো secret commit করবে না** (`.env`, password, API key)। রিপো **public**।
5. **Merge করবে শুধু owner (BrishtyDas22)।** Approve পাওয়ার পরও merge বাটন নিজে চাপবে না।

Merge হওয়ার শর্ত: **CI সবুজ ✅** + **owner-এর Approve ✅**।

## কে কোথায় কাজ করবে

| অংশ                                     | কে করছে                                                              | Backend                                                                                | AI                                                                                  | Frontend                                        |
| --------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------- |
| Speech Analyzer (sidebar-এর ২০টা topic) | Brishty (`BrishtyDas22`), Hridrita (`Hridrita`)                      | `apps/api/src/modules/speech-analyzer`                                                 | `services/ai/app/routers/speech_analyzer.py`                                        | `apps/web/src/app/app/speech`, `app/report`     |
| Course-এর শেষের voice assessment        | Shamin (`2013rahib-cell`), Shadeed (`py-cxcer`)                      | `apps/api/src/modules/voice-assessment`                                                | `services/ai/app/routers/voice_assessment.py`                                       | —                                               |
| Role Play                               | Bishal (`ashiqurrahmancontract-commits`), Hasibul (`hasibul-shant0`) | `apps/api/src/modules/roleplay`                                                        | `services/ai/app/routers/roleplay.py`                                               | `apps/web/src/app/app/roleplay`                 |
| Admin: users, teams                     | Abrar (`Abrahan08`)                                                  | `apps/api/src/modules/admin-users`                                                     | —                                                                                   | `apps/web/src/app/admin/users`, `admin/teams`   |
| LLM gateway (FreeLLMAPI)                | Raian (`raianrunam`)                                                 | `apps/api/src/modules/courses/ai/freellm-client.ts`, `provider-router.ts`              | `services/ai/app/roleplay/llm` (Role Play owner-এর ok লাগবে), `docs/llm-gateway.md` | —                                               |
| Course + lesson manage                  | Raian (`raianrunam`)                                                 | `apps/api/src/modules/courses`                                                         | —                                                                                   | `apps/web/src/app/app/courses`, `admin/courses` |
| Auth (login, signup)                    | ঠিক হয়নি                                                            | `apps/api/src/modules/auth`                                                            | —                                                                                   | `apps/web/src/app/login`, `signup`              |
| Docker                                  | একজন teammate (ঠিক হবে)                                              | সব `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.github/workflows/docker.yml` |                                                                                     |                                                 |

**AI provider (FreeLLMAPI):** AI-র জন্য নিজের key-তে বা FreeLLMAPI-তে যেতে চাইলে `docs/llm-gateway.md` পড়ো। Key শুধু নিজের `.env`-এ রাখবে, কখনো commit করবে না। FreeLLMAPI চালাতে চাইলে Raian-কে জানাও। `services/ai`-এর provider কোড বদলাতে হলে Role Play owner-এর written ok লাগবে।

একই অংশে দুজন থাকলে কাজ ভাগ করে নাও, যাতে দুজন একই ফাইলে একসাথে কাজ না করো।

## ধাপে ধাপে PR

### ১. `develop` আপডেট করো

```powershell
git checkout develop
git pull
```

### ২. নতুন branch বানাও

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
| `docs`     | শুধু লেখা           |
| `chore`    | config, package     |

### ৩. Commit আর push

```powershell
git add .
git status                    # .env বা বড় ফাইল নেই তো? দেখে নাও
git commit -m "feat(roleplay): start a new chat"
git push -u origin feat/roleplay-start-chat
```

### ৪. GitHub-এ PR খোলো

1. রিপো খুললে হলুদ বক্সে **Compare & pull request** আসবে → click।
2. ওপরে দেখো: **base: `develop`** ← compare: তোমার branch। base `main` হলে বদলে `develop` করো।
3. **Title** দাও নিয়ম মেনে (নিচে দেখো)।
4. **Description**-এর ফর্মটা পুরো পূরণ করো। **How was it tested?**-এ screenshot বা output দাও।
5. **Create pull request**।

### ৫. CI আর review

- PR-এর নিচে check-গুলো চলবে (২–৩ মিনিট)।
- **লাল ❌ হলে:** check-এর পাশে **Details** → error দেখো → ঠিক করো → আবার commit + `git push`। **নতুন PR খুলবে না**, একই PR আপডেট হবে।
- Owner review করবেন:
  - **Approve** ✅ → owner merge করবেন। তোমার কাজ শেষ।
  - **Request changes** ✏️ → comment পড়ো, ঠিক করো, push করো, তারপর PR-এ লেখো: "Fixed, please re-review"।

### ৬. Merge-এর পর

```powershell
git checkout develop
git pull
git branch -D feat/roleplay-start-chat
```

পরের কাজের জন্য আবার ধাপ ১ থেকে।

## PR title-এর নিয়ম

ফরম্যাট: `type(অংশ): কী করেছ` — ছোট হাতের অক্ষরে, ইংরেজিতে।

| ✅ ঠিক                                        | ❌ ভুল            |
| --------------------------------------------- | ----------------- |
| `feat(roleplay): start a new chat`            | `roleplay done`   |
| `fix(admin-users): search by email`           | `Update page.tsx` |
| `feat(speech-analyzer): upload one recording` | `changes`         |
| `docs: add setup steps`                       | `fixed bug...`    |

Title ভুল হলে **PR title** check লাল হবে। PR-এর পেজে title-এর পাশে **Edit** চেপে ঠিক করলেই আবার সবুজ হবে।

## PR ছোট রাখো

একটা PR = একটা কাজ। ~২০০০ লাইনের বেশি হলে ভাগ করে দাও।

## সাধারণ সমস্যা

| সমস্যা                                        | সমাধান                                                                                                                      |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `git push` → `rejected` বা `protected branch` | তুমি `develop`-এ push করছ। নিজের branch বানাও (ধাপ ২)                                                                       |
| ভুল করে `main`-এ push করে ফেলেছ               | GitHub আটকাবে না। সাথে সাথে owner-কে জানাও, নিজে কিছু ঠিক করতে যেও না                                                       |
| PR-এ **This branch has conflicts**            | `git checkout develop; git pull; git checkout <তোমার-branch>; git merge develop` → conflict-এর ফাইল ঠিক করো → commit → push |
| ভুল branch-এ কাজ করে ফেলেছ (commit করোনি)     | `git checkout -b <type>/<নতুন-নাম>` — পরিবর্তনগুলো নতুন branch-এ চলে যাবে                                                   |
| **PR title** check লাল                        | Title নিয়ম মেনে Edit করো                                                                                                   |
| **Secret scan** লাল                           | কোডে key/password আছে। মুছে দাও, আর owner-কে জানাও                                                                          |

আটকে গেলে PR-এ comment করো বা group-এ error-এর **screenshot** দাও।
