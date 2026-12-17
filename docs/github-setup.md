# GitHub setup checklist (repo owner-এর জন্য)

রিপো: `BrishtyDas22/speakly` (public)। নিচের ক্রমেই করবে। Ruleset চালু করার **আগে** প্রথম push করতে হবে।

## ১. প্রথম push (`develop`-এ)

Windows-এ Git Bash বা PowerShell-এ:

```bash
git clone https://github.com/BrishtyDas22/speakly.git
cd speakly
git checkout develop
```

তারপর `speakly-repo.zip`-এর ভেতরের সব ফাইল এই `speakly` ফোল্ডারে কপি করো (পুরনো `README.md` replace হবে)। লুকানো ফাইলগুলোও যেন আসে: `.github`, `.gitignore`, `.gitattributes`, `.dockerignore`, `.prettierrc.json`, `.prettierignore`, `.editorconfig`, `.nvmrc`, `.vscode`।

```bash
corepack enable
pnpm install          # pnpm-lock.yaml বানাবে, এটা commit করতে হবে
pnpm format           # সব ফাইলের formatting ঠিক করবে
pnpm check            # format, lint, typecheck, test, build
```

`pnpm check` কোথাও ফেল করলে পুরো error লেখাটা Claude-কে পাঠাও। সব ঠিক থাকলে:

```bash
git add .
git commit -m "chore: set up monorepo and CI"
git push origin develop
```

তারপর GitHub-এ **Actions** ট্যাবে দেখো `CI` সবুজ হচ্ছে কিনা। (`Docker` workflow এখন placeholder, ওটা নিজে থেকে চলবে না।)

## ২. Settings → General

- **Default branch**: ⇄ আইকন চাপো → `develop` → Update।
- **Pull Requests** অংশে:
  - ✅ Allow squash merging (Default commit message: **Pull request title**)
  - ✅ Allow merge commits (শুধু `develop` → `main` release-এর জন্য)
  - ❌ Allow rebase merging
  - ✅ Always suggest updating pull request branches
  - ✅ Automatically delete head branches

## ৩. Settings → Code security

- ✅ **Secret Protection** / Secret scanning চালু করো, আর **Push protection**-ও চালু করো। Public রিপোতে এটা ফ্রি। কেউ key push করতে গেলে GitHub নিজেই আটকাবে।

## ৪. Settings → Actions → General

- Workflow permissions: **Read repository contents and packages permissions**।
- ✅ Require approval for all outside collaborators (fork থেকে আসা PR-এর জন্য)।

## ৫. একটা পরীক্ষামূলক PR খোলো

Required check-এর নাম GitHub-এ তখনই দেখা যায়, যখন check অন্তত একবার চলেছে। তাই ruleset-এর আগে:

```bash
git checkout develop && git pull
git checkout -b docs/test-ci
# README.md-তে একটা লাইন যোগ করো
git commit -am "docs: test the CI"
git push -u origin docs/test-ci
```

GitHub-এ PR খোলো (base: `develop`)। দেখো এই check-গুলো চলছে: **CI OK**, **PR title**, **Secret scan**, **Web + API: ...**। এটাকে খোলা রেখে পরের ধাপে যাও।

## ৬. Settings → Rules → Rulesets → New ruleset → New branch ruleset

### Ruleset ১: `protect-develop`

- Enforcement status: **Active**
- Bypass list: **Add bypass → Repository admin** (শুধু তোমার নিজের PR-এর জন্য, নিচে "তোমার নিজের PR" দেখো)
- Target branches: Add target → Include by pattern → `develop`
- Rules:
  - ✅ Restrict deletions
  - ✅ Block force pushes
  - ✅ **Require a pull request before merging**
    - Required approvals: **1**
    - ✅ Dismiss stale pull request approvals when new commits are pushed
    - ✅ Require review from Code Owners
    - ✅ Require approval of the most recent reviewable push
    - ✅ Require conversation resolution before merging
    - Allowed merge methods: শুধু **Squash**
  - ✅ **Require status checks to pass**
    - Add checks: `CI OK`, `PR title`
    - ❌ Require branches to be up to date (৮ জনের টিমে এটা চালু রাখলে বারবার আটকাবে)

### Ruleset ২: `protect-main`

উপরের মতোই, তবে:

- Target: `main`
- Allowed merge methods: শুধু **Merge** (squash নয়, নাহলে develop আর main-এর history আলাদা হয়ে যায়)
- Status checks: `CI OK`, `PR title`

⚠️ `Docker build & smoke test` এখন **যোগ করবে না**। Docker ফাইলগুলো এখন খালি, তাই এই check কখনো চলবে না, আর `main`-এ কোনো PR merge হবে না। যে Docker সেটআপ করবে তার PR `develop`-এ merge হয়ে check একবার সবুজ হলে, তারপর `protect-main`-এ যোগ করবে।

## ৭. পরীক্ষা

1. ধাপ ৫-এর PR-এ দেখো: approve ছাড়া **Merge** বাটন বন্ধ আছে কিনা।
2. PR title বদলে `test ci` করে দেখো **PR title** check লাল হয় কিনা। তারপর ঠিক করে দাও।
3. এটা শুধু পরীক্ষা, তাই merge না করে **Close pull request** চাপো আর branch মুছে দাও।
4. প্রথম release: `develop` → `main` PR খোলো, title `chore: release v0.1.0`। CI সবুজ হলে **Merge commit** দিয়ে merge করো।

## ৮. টিম যোগ করা

Settings → Collaborators → **Add people** → প্রত্যেকের GitHub username। Role: **Write** (Admin নয়)। তারপর সবাইকে `CONTRIBUTING.md` পড়তে বলো।

## তোমার নিজের PR

GitHub নিজের PR নিজেকে approve করতে দেয় না, তাই তোমার PR-এর জন্য bypass ব্যবহার করবে:

1. PR খুলে Claude-কে review করতে দাও।
2. **CI সবুজ** হওয়া পর্যন্ত অপেক্ষা করো।
3. Claude "ঠিক আছে" বললে merge বাটনের নিচে **"Merge without waiting for requirements to be met (bypass rules)"** টিক দিয়ে merge করো।

⚠️ Bypass approval-এর সাথে CI check-ও এড়িয়ে যায়। তাই নিয়ম: **CI লাল থাকলে কখনো bypass চাপবে না।** টিমের অন্য কারো PR-এ কখনো bypass ব্যবহার করবে না, তাদের PR approve করেই merge হবে।

## পরে লাগবে

- **Deploy secrets** (Neon `DATABASE_URL`, `BETTER_AUTH_SECRET`): Settings → Secrets and variables → Actions। কোডে কখনো নয়।
- Deploy প্ল্যাটফর্ম ঠিক হলে `main`-এ merge হলে auto-deploy workflow যোগ করা যাবে।
