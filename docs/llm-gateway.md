# LLM gateway (FreeLLMAPI)

Owner: Raian (`raianrunam`).

FreeLLMAPI (<https://github.com/tashfeenahmed/freellmapi>) is a small router you run yourself. It holds the free-tier keys of many AI providers behind one address (`http://localhost:3001/v1`) and one key. Speakly can use it as an **optional** provider, next to Gemini and Groq. Nothing changes if you do not turn it on.

## Read first

- **Development only.** `freellm` is skipped unless `APP_ENV=development`, in Courses and in Role Play. The router picks from many providers, so learner text could reach companies we do not know. Never turn it on for a shared or real server.
- Its own README says it is for personal experimentation and learning, **not production**. Before we ship, swap in a paid API (set `LLM_PROVIDER_ORDER` without `freellm`).
- Each person runs their own copy with their own provider accounts. One account per provider. Do not share one endpoint or key with other people, and do not resell it.
- Google's free tier is limited to professional/business use. Read each provider's terms.
- Quality changes when a top model reaches its limit. There is no SLA. The 10.1B/month number is listed capacity, not what you can use.
- Never put any key in the repo, a PR or an issue.

## Set up (each person, on their own PC)

1. Run FreeLLMAPI (Docker or npm, see its README). It listens on port 3001.
2. Open its dashboard, add your own free provider keys, copy the **unified key**.
3. Put it in your own `.env` (never commit):

| File                           | Lines                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------- |
| `apps/api/.env` (Courses AI)   | `LLM_PROVIDER_ORDER=freellm,gemini` `FREELLM_API_KEY=...`                               |
| `services/ai/.env` (Role Play) | `LLM_PROVIDER_ORDER=freellm,gemini,groq` `FREELLM_API_KEY=...` `LLM_TIMEOUT_SECONDS=15` |

Optional: `FREELLM_BASE_URL` (default `http://localhost:3001/v1`), `FREELLM_MODEL` (default `auto`).

4. Restart the API / AI service. If FreeLLMAPI is down or fails, the next provider in the list is used.

## How it works

- Courses: `ai/provider-router.ts` reads `LLM_PROVIDER_ORDER` and tries the providers in order. `freellm` is used only when `FREELLM_API_KEY` is set. With no list, only Gemini is used (as before).
- Role Play: `FreeLLMProvider` in `services/ai/app/roleplay/llm/providers.py` has the same shape as the Groq one and is added to the existing `LLMRouter`.
- Errors never contain the key or the address.

## What to ask the team

- Who wants to use it? Each person runs their own FreeLLMAPI with their own accounts.
- Role Play owners (Bishal, Hasibul) and Brishty: please give a written ok in the PR for the `services/ai` provider change.
- Does anyone have the Role Play timeout or request-per-minute limits in mind? Free tiers allow few requests per minute, so many learners at once can hit them.
- Do not add the key to CI, Docker images or shared files.
