# Speakly

An English speaking-practice app (v1 clone of ELSA Speak): Speech Analyzer, Role Play, courses and lessons, course-end voice assessment, and an admin area.

## Repo layout

```
apps/
  web/                Next.js frontend (TypeScript, Tailwind) — runs on mock data for now
  api/                NestJS backend + Prisma (PostgreSQL)
    src/modules/      one folder per part (auth, speech-analyzer, roleplay, ...)
    prisma/           schema.prisma (no migration files; use db:push)
services/
  ai/                 FastAPI service for the pretrained AI models (shared by every part)
packages/             shared code (empty for now)
.github/              CI workflows, PR template, CODEOWNERS
docker-compose.yml    the whole stack on one machine (empty: Docker setup is a team task)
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

## Docker (to do)

These files exist but are **empty** on purpose. Writing them is a team task, done in a PR:

| File                                         | What it must do                                                                                                                     |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/Dockerfile`                        | Build the Next.js app (`output: "standalone"` is already set in `next.config.ts`). Build context: repo root.                        |
| `apps/api/Dockerfile`                        | Build NestJS, run `prisma migrate deploy` on start, serve on port 4000 with `/health`. Build context: repo root.                    |
| `services/ai/Dockerfile`                     | Python 3.12 + ffmpeg, install `requirements.txt`, run uvicorn on port 8000 with `/health`. Models go in a `/models` volume.         |
| `.dockerignore`, `services/ai/.dockerignore` | Keep `node_modules`, `.next`, `dist`, `.venv`, `.env` files and model files out of the images.                                      |
| `docker-compose.yml`                         | `db` (Postgres 16), `ai`, `api`, `web`, with healthchecks; `docker compose up --build` must start everything without a `.env` file. |
| `.github/workflows/docker.yml`               | Now a placeholder. Real version: build all images, start the stack, `curl` every `/health`. Job name: `Docker build & smoke test`.  |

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
