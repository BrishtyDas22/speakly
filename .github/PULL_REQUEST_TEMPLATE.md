## What changed

<!-- 1–3 lines. What does this PR do and why? -->

## Part / owner

<!-- e.g. Speech Analyzer (topics 11–20), Role Play, Admin users ... -->

- Part:
- Files outside my part? <!-- If yes: list them and get a written "ok" from that owner in this PR. -->

## How was it tested?

<!-- Paste real output or screenshots. "Works on my machine" is not enough. -->

- [ ] `pnpm check` passes locally (format, lint, typecheck, test, build)
- [ ] AI service changed? `ruff check . && ruff format --check . && pytest` in `services/ai` passes
- [ ] Screenshots / short video for UI changes

## Checklist

- [ ] PR title follows `type(scope): description` (e.g. `feat(roleplay): end chat early`)
- [ ] Base branch is `develop`
- [ ] New logic has at least 1–2 unit tests
- [ ] No secrets, `.env` files, model files or personal data
- [ ] Prisma schema changed? The owners of the touched models said "ok" (no migration files are committed)
- [ ] PR is small (under ~500 changed lines) and about one thing
