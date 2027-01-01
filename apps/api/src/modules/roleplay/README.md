# Role Play backend (NestJS)

**Owner:** Role Play team (the placeholder README that was here is replaced by this one).

Role Play = a spoken chatbot that asks 5 required questions about a topic and checks that answers are deep enough. After them the learner chooses to continue (bonus questions, as long as they like) or to end.
Grammar / fluency / scores come from the **assessment model** (not part of this module) through ONE plug-in point.

```
Frontend → this module (sessions, turns, nudges, DB) → Conversation Engine (services/ai, port 8000)
                         └→ AssessmentQueue (one job at a time) → AssessmentClient → your model
```

## Run it locally

Three terminals, from the repo root (first time: `pnpm install`).

First time only, set up the database:

```bash
docker compose up -d postgres
cp apps/api/.env.example apps/api/.env
pnpm db:deploy
```

Role Play uses the app's real login: every route needs a signed-in learner (401 without a session, 403 for the admin).

Then start the parts:

```bash
# 1. backend (:4000); loads the 210 topics into the database on start
pnpm --filter @speakly/api dev

# 2. conversation engine (:8000). First time: in services/ai create a venv, install requirements.txt and copy .env.example to .env
cd services/ai && .venv/Scripts/python -m uvicorn app.main:app --port 8000     # Linux/Mac: .venv/bin/python

# 3. frontend (:3000). First time: cp apps/web/.env.example apps/web/.env.local, then remove the # before NEXT_PUBLIC_ROLEPLAY_API=real in .env.local
pnpm --filter @speakly/web dev
```

- No `GEMINI_API_KEY` in `services/ai/.env`: Surprise Me still works with fixed questions; Create My Own needs a key.
- `ASSESSMENT_MODE=mock` (default) gives fake scores. To use the real model see "Attach the assessment model" below.
- After pulling a version with new migrations run `pnpm db:deploy` again (the continue/end checkpoint added a `phase` column and the `extra` stage).
- Open http://localhost:3000 in Chrome (the mic and speech-to-text need it), sign up as a learner (or log in) and go to **Role Play**.
  The page shows small grey debug lines under AI messages and a "type an answer instead" box (development only), and an **Assessment** panel after the last question.
- Without `NEXT_PUBLIC_ROLEPLAY_API=real` the page uses the old demo mock (the default), so the other parts of the app are not affected.

## Try the API with curl

```bash
# Log in as a learner first; the cookie is kept in cookies.txt. POSTs also need the web app's Origin (WEB_ORIGIN).
curl -c cookies.txt -H Content-Type:application/json -X POST localhost:4000/auth/login -d '{"email":"<email>","password":"<password>"}'
H='-b cookies.txt -H Origin:http://localhost:3000 -H Content-Type:application/json'
curl $H -X POST localhost:4000/roleplay/sessions -d '{"mode":"surprise"}'          # or {"mode":"custom","topic":"ordering coffee"}
curl $H -X POST localhost:4000/roleplay/topic-offers                               # Surprise Me offer: {offerId, topics: 1 to suggest + 5 to switch to}
curl $H -X POST localhost:4000/roleplay/sessions -d '{"mode":"surprise","offerId":"<offerId>","topicId":"<topic id>"}'  # start the chosen one
curl $H -X POST localhost:4000/roleplay/sessions/<id>/answers -d '{"position":1,"attempt":1,"transcript":"...","durationMs":8000}'
curl $H localhost:4000/roleplay/sessions/<id>/result                               # PENDING -> READY / PARTIAL
```

After the 5th answer the reply is `"decision":"CHECKPOINT"`. Then the learner chooses:

```bash
curl $H -X POST localhost:4000/roleplay/sessions/<id>/checkpoint -d '{"choice":"continue"}'     # or {"choice":"end"} or {"transcript":"yes let us continue"}
curl $H -X POST localhost:4000/roleplay/sessions/<id>/finish                                  # end the chat after the required questions
```

Audio: send `multipart/form-data` with the same fields plus a file field `audio` (webm/ogg/mp4, max 5 MB).

## Attach the assessment model

**Full step-by-step guide (for the assessment owner and their Claude): [INTEGRATION.md](./INTEGRATION.md).** Short version:

Everything is in `assessment/`:

| File                        | Purpose                                                                        |
| --------------------------- | ------------------------------------------------------------------------------ |
| `assessment.types.ts`       | **The interface.** `AssessmentClient.assess(input) → { transcribe, turn }`     |
| `mock-assessment.client.ts` | Fake deterministic scores (default, `ASSESSMENT_MODE=mock`)                    |
| `http-assessment.client.ts` | Calls the real service: `POST /api/transcribe` (raw WAV) then `POST /api/turn` |
| `assessment.queue.ts`       | DB-backed, one job at a time, retries 2× on `RetryableAssessmentError`         |

1. Install **ffmpeg** (answers are converted webm → WAV 16 kHz mono) and start the assessment service on `127.0.0.1:8770`.
2. Set `ASSESSMENT_MODE=http` (and `ASSESSMENT_URL`) in `apps/api/.env`.
3. If your JSON field names differ, edit `AssessmentTurn` in `assessment.types.ts` and the mapping in `report.service.ts` (`computeReport`). Both have `TODO(assessment)` notes. Nothing else changes.

Results are stored per turn in `RoleplayAssessmentJob.turnResult` and combined in `RoleplaySession.report`.
Overall score = weighted average of available categories (`REPORT_WEIGHTS`, default grammar 0.4, relevance 0.4, politeness 0.2); the weights are not approved by the PM yet.

## Rules the backend enforces (not the LLM)

5 required questions = 2 warm-up, 2 explanation (≥ 25 s or ≥ 55 words, + a reason), 1 ending · max 2 nudges per question, then it moves on ·
after question 5 the chat stays open at a checkpoint ("continue or end?"); bonus questions (6, 7, ... up to `MAX_EXTRA_TURNS`, default 20) have no nudges and no depth rule ·
a chat whose 5 questions are done is never "abandoned": leaving it finishes it with its report ·
the report and scores cover every answered question, required and bonus ·
each learner cycles through all topics before any repeats · if the engine is down, simple local rules keep the session going ·
learner text is never logged.

## Not final

- Tests: `pnpm --filter @speakly/api test`.
