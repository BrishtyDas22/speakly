# LLM gateway (FreeLLMAPI)

Owner: Raian (`raianrunam`).

FreeLLMAPI (<https://github.com/tashfeenahmed/freellmapi>) is a small router you run yourself. It holds the free-tier keys of many AI providers behind one address (`http://localhost:3001/v1`) and one key. Speakly can use it as an **optional** provider, next to Gemini and Groq. Nothing changes if you do not turn it on.

## Read first

- **Test phase only, test data only.** `freellm` is used only when `APP_ENV` is in `FREELLM_ENVS` (default `development`, which means your own PC). `APP_ENV=production` is always refused, even if it is listed. **Never turn it on for staging or any shared server:** all test traffic would go through one FreeLLMAPI, which is the shared endpoint its rules forbid. The router picks from many providers, so text can reach companies we do not know: use test accounts and test text, never real learner data.
- Its own README says it is for personal experimentation and learning, **not production**. Before we ship, set `LLM_PROVIDER_ORDER` without `freellm` and use Gemini or a paid API.
- Each person runs their own copy with their own provider accounts. One account per provider. Do not share one endpoint or key with other people, and do not resell it.
- Google's free tier is limited to professional/business use. Read each provider's terms.
- Quality changes when a top model reaches its limit. There is no SLA. The 10.1B/month number is listed capacity, not what you can use.
- Never put any key in the repo, a PR or an issue.

## Set up (each person, on their own PC)

1. Run FreeLLMAPI (Docker or npm, see its README). It listens on port 3001.
2. Open its dashboard, add your own free provider keys, copy the **unified key**.
3. Put it in your own `.env` (never commit):

| File                           | Lines                                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `apps/api/.env` (Courses AI)   | `APP_ENV=development` `LLM_PROVIDER_ORDER=gemini,freellm` `FREELLM_API_KEY=...`                               |
| `services/ai/.env` (Role Play) | `APP_ENV=development` `LLM_PROVIDER_ORDER=gemini,groq,freellm` `FREELLM_API_KEY=...` `LLM_TIMEOUT_SECONDS=15` |

With this order Gemini (and Groq in Role Play) go first, and FreeLLMAPI answers when they fail (limit reached, down, timeout). Put `freellm` first if you want the opposite.

Set `FREELLM_BASE_URL` to your own FreeLLMAPI address. The default is `http://localhost:3001/v1`; the desktop app uses port `31415`, so `http://localhost:31415/v1`. Check the port on its dashboard. Optional: `FREELLM_MODEL` (default `auto`).

4. Restart the API / AI service. If FreeLLMAPI is down or fails, the next provider in the list is used.

## How it works

- Courses: `ai/provider-router.ts` reads `LLM_PROVIDER_ORDER` and tries the providers in order. `freellm` is used only when `FREELLM_API_KEY` is set and `freeLlmAllowed()` says the environment is allowed (`APP_ENV` in `FREELLM_ENVS`, never production). With no list, only Gemini is used (as before).
- Role Play: `FreeLLMProvider` in `services/ai/app/roleplay/llm/providers.py` has the same shape as the Groq one and is added to the existing `LLMRouter` when `freellm_allowed()` is true (same rule).
- Errors never contain the key or the address.

## Team rules for the test phase

- Each person runs their own FreeLLMAPI with their own provider accounts and their own unified key. No shared endpoint, no shared key.
- Only test data goes through it. No real learner text.
- Only on your own PC in development. Never on staging or any shared server, and never in production.
- A key in a `.example` file, a PR or an issue must be rotated at once.

## FreeLLMAPI or one shared key? (test phase)

Two different things. Do not mix them up.

|               | FreeLLMAPI                                                                | One shared key on the server                                     |
| ------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Where it runs | Your own PC, development only                                             | The staging server                                               |
| Who uses it   | Only you                                                                  | Everyone who tests staging                                       |
| Whose quota   | Your own provider accounts                                                | The key's owner (for example `GEMINI_API_KEY` set by the team)   |
| Rule          | One FreeLLMAPI per person. Never shared, never staging, never production. | Allowed. Set in the server's secret settings, never in the repo. |

- If the whole team should test without each person needing keys, put **one Gemini key in the staging server's settings** and keep `freellm` out of `LLM_PROVIDER_ORDER` there. Staging then spends that key's quota, and FreeLLMAPI is never exposed.
- Staging gets test data only. Free tiers may use requests to improve the provider's products, and they allow few requests per minute.
- When the test phase ends, remove or revoke the shared key, and switch to the team's real key.

## What to ask the team

- Who wants to use it? Each person runs their own FreeLLMAPI with their own accounts.
- Role Play owners (Bishal, Hasibul) and Brishty: please give a written ok in the PR for the `services/ai` provider change.
- Does anyone have the Role Play timeout or request-per-minute limits in mind? Free tiers allow few requests per minute, so many learners at once can hit them.
- Do not add the key to CI, Docker images or shared files.
