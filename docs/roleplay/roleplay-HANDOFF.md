# Role Play Engine — Handoff and Work Plan (our part only)

Purpose: give a new Claude Code chat (working in the full team repo) the context to continue this work.
Read together with `roleplay-PRD.md` and `roleplay-SRS.md` (they are the source of truth for requirements).

## 1. Who we are and what we own

- Our part: the **Role Play backend and Conversation Engine** ("Surprise Me" and "Create My Own").
- We only **generate the chatbot's next question** and **make sure each answer is deep enough**.
- Not ours: pronunciation, vocabulary, tone, grammar scoring (the assessment teammates own these). The frontend is maintained by the team; do not change it, only match its API.
- Stack: Frontend Next.js (exists) · Backend NestJS + PostgreSQL + Prisma · AI engine FastAPI (Python).
- Chat language with the user: Bengali, technical terms in English, short answers. Team documents: English.

## 2. Product flow (short)

1. Learner picks Surprise Me (random topic from a large pool, 210 now and growing; each learner cycles through all of them before any repeat) or Create My Own (any topic, validated).
2. Learner speaks. Browser Web Speech API gives a live transcript. Raw audio is recorded (MediaRecorder) for assessment.
3. Frontend sends transcript + audio to NestJS. NestJS asks the FastAPI engine for the next step.
4. Engine returns `nudge`, `next` or `complete` (text only).
5. Both modes: 5 main questions = 2 warm-up (short), 2 explanation (25 s + reason), 1 ending. Worst case 9 exchanges with nudges.
6. After the session, the backend sends each **final** answer to the assessment service and builds the report.

## 3. Depth rule (explain-type questions)

- Answer must be about **25 seconds** and contain **answer + reason**.
- Duration is measured by the **server**, not trusted from the client.
- Under 4 words = always `too_short`. LLM only judges `has_reason` and writes wording.
- Not good enough → **nudge on the same question**, at most **2 nudges** (`MAX_NUDGES_PER_QUESTION`), then move on (`force_advance`).
- Only the **final** attempt per question is assessed. Earlier attempts are stored but not assessed.
- The chatbot never judges grammar or pronunciation.

## 4. What is already built (`ai-service/`, copy this folder into the repo)

| Item                                                                                                                                              | State                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `POST /v1/roleplay/start` (surprise: seed pick + scenario; custom: validate → accepted / needs_clarification / rejected)                          | Done                          |
| `POST /v1/roleplay/next-question` (nudge / next / complete, depth rule, stage map)                                                                | Done                          |
| `GET /v1/health`, `X-Service-Key` auth, error format `{"error":{"code","message"}}`                                                               | Done                          |
| LLM router: Gemini → Groq → static fallback; JSON validated by pydantic; retry once                                                               | Done                          |
| 210 topic seeds, 20 categories, `listener` per seed, in `services/ai/app/roleplay/topics.json` (one file; the DB seed script reads the same file) | Done                          |
| Prompt-injection defense (`<learner>` / `<topic>` tags stripped)                                                                                  | Done                          |
| 32 pytest tests (FakeProvider, no key needed)                                                                                                     | Passing                       |
| Real Gemini/Groq calls                                                                                                                            | **Not tested** (needs `.env`) |

Run: `cd ai-service` → `.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000` → http://127.0.0.1:8000/docs
Create venv with Python 3.12 (`uv venv --python 3.12`; 3.15 is too new). Tests: `python -m pytest`.
Copy `.env.example` to `.env`, add `GEMINI_API_KEY` / `GROQ_API_KEY`. **Never commit `.env`.**

Key files: `app/main.py`, `app/engine.py` (decision logic), `app/schemas.py`, `app/prompts.py`, `app/llm/providers.py`, `app/fallbacks.py`, `app/topics_data.py`, `app/config.py`.

Known differences (SRS now updated to match code): request field is `seed_id`; output budget ≈ 450 tokens (one LLM call returns both nudge and next question).

## 5. Assessment service facts (teammates, localhost only)

- `127.0.0.1:8770`: `POST /api/transcribe` (raw WAV, 16 kHz mono) then `POST /api/turn` (`question`, `answer`, `listener` ∈ client/manager/colleague/friend, `hint`).
- Sequential, ~3 min per session, no auth, no overall score.
- So the backend must: convert webm → WAV with **ffmpeg**, run a **one-job-at-a-time queue**, and compute the overall score itself.
- Proposed weights: grammar 0.4, relevance 0.4, politeness 0.2 (needs PM approval).
- Pronunciation, vocabulary, tone: show as `NOT_AVAILABLE` until the teammate delivers.
- Still need from teammate: sample JSON responses (field names unknown), plan for missing metrics, how it will run beyond localhost.

## 6. Remaining work (in order)

1. **Prompt test with real LLM** (user adds key in `ai-service/.env`; do not ask to see keys). Check relevance (target ≥ 90%), nudge quality, model names (`gemini-2.5-flash`, `llama-3.3-70b-versatile` may be outdated → change in `.env`).
2. **First look at the repo**: find existing frontend API calls for role play, existing Prisma schema, auth, and any existing NestJS modules. Align our API with what the frontend already expects. Report mismatches before coding.
3. **NestJS `roleplay` module** (per SRS §Technical Specifications):
   - Prisma models: sessions, turns, attempts, assessment jobs, topic seeds, topic history — all tables shared, keyed by `userId`.
   - Endpoints: start session, submit answer (transcript + audio + duration), get next step, get report.
   - Flow control lives here (turn count, nudge count, end). Engine is stateless.
   - Server-side answer duration measurement.
   - Per-learner rate limits (free-tier protection).
   - Engine client with `X-Service-Key`, timeout, fallback on failure.
4. **Audio + assessment pipeline**: ffmpeg webm→WAV, job queue (1 at a time), call `/api/transcribe` then `/api/turn` per final answer, store results.
5. **Report builder**: per-answer scores + overall score; `NOT_AVAILABLE` for missing metrics.
6. **Tests**: unit tests for flow control; integration test with the engine mocked.
7. **Delivery**: company will use its own paid LLM key → only `.env` changes. Push only our part; never keys.

## 7. Open questions (need a human answer)

- PM approval of the overall-score formula and the 25 s rule.
- Assessment team: sample JSONs, deployment beyond localhost, pronunciation/vocabulary/tone timeline.
- Where the shared Git repo and branch rules are (once available).

## 8. Rules for the new chat

- Do not edit the frontend (`elsa-clone` or equivalent) unless the user says so.
- Keep chat answers short, Bengali with English technical terms.
- Ask before pushing, deleting, or touching shared files outside our part.
- Do not log learner text; log ids and decisions only.
