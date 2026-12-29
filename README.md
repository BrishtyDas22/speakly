# Speakly

An English speaking-practice app (v1 clone of ELSA Speak): Speech Analyzer, Role Play, courses and lessons, course-end voice assessment, and an admin area.

## Repo layout

```
apps/
  web/                Next.js frontend (TypeScript, Tailwind) — runs on mock data for now
  api/                NestJS backend + Prisma (PostgreSQL)
    src/modules/      one folder per part (auth, speech-analyzer, roleplay, ...)
    prisma/           schema/ (+ migrations)
services/
  ai/                 FastAPI service for the pretrained AI models (shared by every part)
packages/             shared code (empty for now)
.github/              CI workflows, PR template, CODEOWNERS
docker-compose.yml    the whole stack on one machine (web, api, ai, Postgres and Ollama)
```

| Service  | Local URL                                      |
| -------- | ---------------------------------------------- |
| web      | http://localhost:3000                          |
| api      | http://localhost:4000/health                   |
| ai       | http://localhost:8000/health (docs: `/docs`)   |
| Postgres | `localhost:5432` (user/password/db: `speakly`) |

## Requirements

- Node.js 22 (`node -v`), then `corepack enable` (this gives you pnpm)
- Docker Desktop (Windows: with WSL2)
- Python 3.12 (only if you work on `services/ai`)

## Run everything with Docker

Only Docker Desktop is needed: no Node, Python, Ollama or `.env` file.

```bash
docker compose up --build        # then open http://localhost:3000
```

- **First start is slow:** it downloads several GB (the images, the `qwen2.5:7b` model, then the speech
  models when the AI service starts). Later starts are quick. Give Docker at least 10 GB of memory and 25 GB of disk.
- **After a `git pull`:** run the same command again. New database migrations are applied by itself.
- **Stop:** `docker compose down`. The data stays; `down -v` deletes the database, recordings and models.
- **Ports in use:** stop your dev servers on 3000, 4000 and 8000, or set `WEB_PORT`, `API_PORT`, `AI_PORT`.
- **Admin account** (email `manager@example.com`), once:
  `docker compose exec -e ADMIN_NAME=Manager -e ADMIN_PASSWORD=<your password> api pnpm admin:create`
- **Data is per computer:** accounts and reports are not shared between developers.
- This setup is for local use only. A real server needs its own secret, `APP_ENV` and email key.

To run only the database for daily development: `docker compose up -d postgres`.

## Daily development (faster, with hot reload)

```bash
pnpm install                       # once, and after pulling new dependencies
cp apps/api/.env.example apps/api/.env
# Until Docker is ready: put a Postgres URL in apps/api/.env
# (a local Postgres install, or your own free Neon database)

pnpm --filter @speakly/web dev     # frontend  -> :3000
pnpm --filter @speakly/api dev     # backend   -> :4000
```

AI service:

```bash
cd services/ai
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

## Before you push

```bash
pnpm format     # fixes formatting
pnpm check      # format check + lint + typecheck + test + build (what CI runs)
```

AI service: `ruff check . && ruff format --check . && pytest` inside `services/ai`.

How to make a branch and a PR: see [CONTRIBUTING.md](CONTRIBUTING.md).
