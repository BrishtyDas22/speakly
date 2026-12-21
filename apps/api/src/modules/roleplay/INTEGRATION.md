# Role Play: how to connect the assessment model (guide for the assessment owner and their Claude)

Written so a person or an AI assistant can read this one file and know exactly what exists, what is missing,
and what to change. Read [README.md](./README.md) first for how to run everything.

## 1. What is already built (do not rebuild it)

Role Play is split in two:

| Part                                                                                | Owner                      | What it does                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversation (this folder + `services/ai/app/roleplay` + `apps/web` Role Play page) | Role Play team             | Picks the topic, asks 5 required questions (then, if the learner chooses, any number of bonus questions), repeats a question up to 2 times when the answer is too short or has no reason, stores everything in the database |
| **Assessment (grammar, fluency, relevance, politeness, score)**                     | **assessment owner (you)** | Scores each learner answer                                                                                                                                                                                                  |

The conversation part ends at ONE clean plug-in point. Everything around it already works with fake ("mock") scores,
so you only have to make your model reachable and match the field names.

```
Frontend (apps/web, separate PR)  ──►  NestJS :4000 (this module)  ──►  Conversation Engine :8000 (Gemini/Groq, optional)
                              │
                              └─ after each question is finished: a DB job
                                       │  AssessmentQueue (one job at a time, survives restarts)
                                       ▼
                                 AssessmentClient  ──►  YOUR MODEL (http://127.0.0.1:8770)
                                       │
                                       ▼
                    ReportService builds RoleplaySession.report  ──►  GET /roleplay/sessions/:id/result
                                       ▼
                    Frontend (separate PR) polls /result until READY and shows the scores
```

## 2. The plug-in point (the only code you must touch)

`apps/api/src/modules/roleplay/assessment/`

| File                        | What to do                                                                                                                                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assessment.types.ts`       | **The contract.** `AssessmentInput` (what you receive) and `AssessmentOutput` / `AssessmentTurn` (what you must return). Edit `AssessmentTurn` field names here if your JSON differs.                                                           |
| `http-assessment.client.ts` | Calls your service. Written from the assessment README: `POST /api/transcribe` (raw WAV body, returns `{text}`) then `POST /api/turn` (JSON `{question, answer, listener, hint}`). Change URLs, fields or the mapping here if your API differs. |
| `mock-assessment.client.ts` | Fake scores. Shows the exact output shape the rest of the app expects.                                                                                                                                                                          |
| `assessment.queue.ts`       | Runs jobs one at a time, converts audio to WAV (16 kHz mono 16-bit), retries twice on `RetryableAssessmentError`. Usually no change needed.                                                                                                     |
| `../report.service.ts`      | `computeReport()` turns per-turn results into the final report (weights: grammar 0.4, relevance 0.4, politeness 0.2, missing categories are skipped and the weights re-normalised). Change the field reads here if you rename fields.           |
| `../roleplay.module.ts`     | The switch: `ASSESSMENT_MODE=http` uses `HttpAssessmentClient`, anything else uses the mock.                                                                                                                                                    |

### Input your model gets, per question (the learner's FINAL answer to that question)

```ts
{ question: string,      // the question the learner answered (max 500 chars)
  hint: string,          // what a good answer contains
  listener: "client" | "manager" | "colleague" | "friend",   // who the learner speaks to (for politeness)
  browserTranscript: string,  // Chrome speech-to-text; your model's own transcript is preferred
  wavPath: string | null,     // absolute path of the answer as WAV 16 kHz mono 16-bit
  seconds: number }           // server-measured length
```

### Output the app reads (every field optional; missing ones show as "not available")

```ts
turn: {
  grammar:   { score, sentences: [{ said, corrected }] },
  relevance: { score, label },
  wording:   { has_request, request_average, direct_commands[], informal_words[] },
  fluency_hints: string[],
  seconds_audio: number }
transcribe: { text }
```

### Required rule: score EVERY answered question, not only the first 5

A session has **5 required questions** and then the learner may choose to **continue** with bonus questions (position 6, 7, 8 ...) for as long
as they want (the backend stops at `MAX_EXTRA_TURNS`, default 20). The marking must cover **all answered questions of the session**:

- A learner who stops after question 5 is scored on 5 answers. A learner who continues to question 9 is scored on 9 answers.
- Nothing in your model may assume "5 turns", `position <= 5`, or `stage` names. Bonus questions are ordinary turns: `RoleplayTurn.stage = extra`,
  `questionType = short`, and each one gets its own `RoleplayAssessmentJob` with the same input shape as above.
- The backend already does this: it creates one job per finished question (bonus ones too) and `computeReport()` in `../report.service.ts`
  averages grammar / relevance / politeness over **all** turns that have a job. Keep it that way. If you change `computeReport`, keep it
  working for any number of turns (`report.turns` has one entry per answered question).
- A bonus question that was asked but not answered has no job and is not counted.
- The session leaves `active` only when the learner ends the chat (`POST /roleplay/sessions/:id/finish`) or the bonus limit is reached.
  Until then `GET .../result` returns `NOT_FINISHED`. After it, the report is built as soon as every job is finished.
- Bonus questions have no "say more" nudge and no 25 s / 55 words rule; do not penalise a short bonus answer for length.
- Open product question: should the overall score weigh required and bonus answers equally (today: yes)? If the PM wants a separate
  "required questions" score, split `report.turns` by `position <= 5`.

Errors: throw `RetryableAssessmentError` (network, HTTP 5xx: retried 2 times), `NotAssessableError` (bad or silent audio, HTTP 400:
that question is shown as "not scored"), any other error fails that question only. A failed question never blocks the learner.

## 3. Steps to connect (about 15 minutes)

1. Pull the branch and follow the run steps in [README.md](./README.md) (database, API, engine).
2. Install **ffmpeg** (and ffprobe) and make sure `ffmpeg -version` works. Otherwise set `FFMPEG_PATH` / `FFPROBE_PATH` in `apps/api/.env`.
3. Start your assessment service on `127.0.0.1:8770` (same machine as the API: it has no authentication).
4. In `apps/api/.env` set `ASSESSMENT_MODE=http` and `ASSESSMENT_URL=http://127.0.0.1:8770`, restart the API.
5. Check the field names against a real response of your service and fix `assessment.types.ts`, `http-assessment.client.ts`
   and `computeReport` in `report.service.ts` (search the code for `TODO(assessment)`).
6. Send a session with SPOKEN answers (a recording, not only text: without audio the real model has nothing to score):
   start a session and send each answer as `multipart/form-data` with the fields `position`, `attempt`, `transcript`, `durationMs`
   and a file `audio` (see the curl examples in [README.md](./README.md)). When the session is complete, `GET /roleplay/sessions/<id>/result`
   goes from `PENDING` to `READY` and shows your numbers. `report.mock` is `true` for the fake scores and `false` for the real ones.
   In Chrome (http://localhost:3000, Role Play) the same result appears in the **Assessment** panel under the chat; answer with the mic, not the typed box (the typed box sends no audio).
7. Run `pnpm --filter @speakly/api test` and `pnpm --filter @speakly/api typecheck`.

## 4. Quick checks when something is wrong

| Symptom                                                | Cause                                                                                         |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `report.mock` is `true` (fake scores)                  | `ASSESSMENT_MODE` is not `http` (restart the API after changing `.env`)                       |
| "ffmpeg is not installed" in `failedTurns`             | install ffmpeg or set `FFMPEG_PATH`                                                           |
| Questions shown as "not scored: no audio"              | the answer was typed, not spoken                                                              |
| All questions failed, "assessment service unreachable" | service not running on `ASSESSMENT_URL`                                                       |
| Scores are `null`                                      | your JSON field names differ from `AssessmentTurn` (step 5)                                   |
| See what happened to each answer                       | tables `RoleplayAssessmentJob` (`status`, `error`, `turnResult`) and `RoleplaySession.report` |

## 5. Open decisions (need an answer from the owners)

- Final field names of the assessment JSON (written from the README, never checked against the real service).
- Overall-score weights (`REPORT_WEIGHTS`, default `grammar=0.4,relevance=0.4,politeness=0.2`): the PM must approve.
- The conversation part decides "answer too short, say more" itself (speaking time + a reason check). If the assessment model can do
  that check fast (a few seconds), it could replace this check; today the assessment runs after the answer, in a queue, so it is too slow for that.
- Pronunciation, vocabulary and tone are shown as "not available" until the model returns them.

## 6. Things that must not change

- Never log learner text (log ids and decisions only). Never commit API keys or `.env` files.
- `dev-auth.guard.ts` is a stand-in for login and refuses to run in production. When real auth exists, swap the guard.
