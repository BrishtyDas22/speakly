# LLM gateway (FreeLLMAPI)

Owner: Raian (`raianrunam`).

FreeLLMAPI (<https://github.com/tashfeenahmed/freellmapi>) is a small router you run yourself. It holds the free-tier keys of many AI providers behind one address (`http://localhost:3001/v1`) and one key. Speakly can use it as an **optional** provider, next to Gemini and Groq. Nothing changes if you do not turn it on.

## Read first

- **Test phase only, test data only.** `freellm` is used only when `APP_ENV` is in `FREELLM_ENVS` (default `development`, which means your own PC). `APP_ENV=production` is always refused, even if it is listed. **Never turn it on for staging or for any server.** The only shared use allowed is the team host described below, reached from each person's own PC in development. The router picks from many providers, so text can reach companies we do not know: use test accounts and test text, never real learner data.
- Its own README says it is for personal experimentation and learning, **not production**. Before we ship, set `LLM_PROVIDER_ORDER` without `freellm` and use Gemini or a paid API.
- Each person may run their own copy with their own provider accounts (one account per provider), **or** use the one team host below. Do not share an endpoint or key with anyone outside the team, and do not resell it.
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

## Using the team host (test phase)

One team member (now Raian, `raianrunam`) hosts a single FreeLLMAPI on their own PC for the whole team. You use it instead of running your own.

Conditions, all of them:

- It is reachable **only through Tailscale node sharing**: the host shares only the host machine with each teammate. Teammates are **not** invited into the host's tailnet, and only the FreeLLMAPI port is allowed. Never public: no Tailscale Funnel, no ngrok, no open router ports.
- Only the API path `/v1` is published. The FreeLLMAPI **dashboard is never published**: the desktop app signs in local connections automatically, and a proxy on the host looks local to it.
- Development and test data only. Never staging, never production, never real learner text.
- The host owns the provider accounts and the key. The host sends the key **privately** (direct message). It never goes in the repo, a PR, an issue, `.env.example` or a group chat.
- Only invited team members join the private network. Nobody shares access with outsiders.
- If the key leaks, or when the test phase ends, the host regenerates it. Before launch, remove `freellm` from `LLM_PROVIDER_ORDER`.
- The host's PC must be on. If it is off, requests fail over to the next provider (after the timeout).

**Teammate setup**

1. Install Tailscale (<https://tailscale.com/download>), sign in with your own account, and open the machine-share link the host sends you (it adds only the host machine to your devices).
2. In your own `.env` files (never commit), set the URL the host gives you and the key they send you privately:

| File                           | Lines                                                                                                                                               |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/.env` (Courses AI)   | `APP_ENV=development` `LLM_PROVIDER_ORDER=gemini,freellm` `FREELLM_BASE_URL=<team host URL>/v1` `FREELLM_API_KEY=...`                               |
| `services/ai/.env` (Role Play) | `APP_ENV=development` `LLM_PROVIDER_ORDER=gemini,groq,freellm` `FREELLM_BASE_URL=<team host URL>/v1` `FREELLM_API_KEY=...` `LLM_TIMEOUT_SECONDS=15` |

3. Restart the API / AI service. Check with `curl <team host URL>/v1/models -H "Authorization: Bearer <key>"`: it should list models.

**Host setup** (the host only)

1. Run FreeLLMAPI and add your own provider keys.
2. Install Tailscale and publish **only `/v1`** (use your FreeLLMAPI port; on Windows run it from PowerShell, because Git Bash changes `/v1` into a file path): `tailscale serve --bg --http=8080 --set-path /v1 http://127.0.0.1:31415/v1`. The team URL is then `http://<pc-name>.<tailnet-name>.ts.net:8080`. The dashboard (`/`) must answer 404.
3. Share **only this machine**, not your tailnet: in the Tailscale admin page, Machines, the `...` menu of this PC, Share, and send each teammate the link (one link per person, so you can revoke one). Do not invite them as users.
4. In the Tailscale access controls, allow shared users to reach this machine on **TCP port 8080 only** (shared machines are otherwise reachable on every port, including any dev server running on this PC).
5. Remove a person's share when they leave. Turn sharing off with `tailscale serve --http=8080 off`.

All requests spend the host's provider quotas, and one key cannot be limited per person: to cut someone off, regenerate the key and send the new one to the rest.

## How it works

- Courses: `ai/provider-router.ts` reads `LLM_PROVIDER_ORDER` and tries the providers in order. `freellm` is used only when `FREELLM_API_KEY` is set and `freeLlmAllowed()` says the environment is allowed (`APP_ENV` in `FREELLM_ENVS`, never production). With no list, only Gemini is used (as before).
- Role Play: `FreeLLMProvider` in `services/ai/app/roleplay/llm/providers.py` has the same shape as the Groq one and is added to the existing `LLMRouter` when `freellm_allowed()` is true (same rule).
- Errors never contain the key or the address.

## Team rules for the test phase

- Run your own FreeLLMAPI with your own accounts and key, or use the team host (see above). No other shared endpoint or key.
- Only test data goes through it. No real learner text.
- Only from your own PC in development. Never on staging or any server, and never in production.
- A key in a `.example` file, a PR or an issue must be rotated at once.

## FreeLLMAPI or one shared key? (test phase)

Two different things. Do not mix them up.

|               | FreeLLMAPI                                                                              | One shared key on the server                                     |
| ------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Where it runs | Your own PC, development only                                                           | The staging server                                               |
| Who uses it   | Only you                                                                                | Everyone who tests staging                                       |
| Whose quota   | Your own provider accounts                                                              | The key's owner (for example `GEMINI_API_KEY` set by the team)   |
| Rule          | Your own, or the one team host over a private network. Never staging, never production. | Allowed. Set in the server's secret settings, never in the repo. |

- If the whole team should test without each person needing keys, put **one Gemini key in the staging server's settings** and keep `freellm` out of `LLM_PROVIDER_ORDER` there. Staging then spends that key's quota, and FreeLLMAPI is never exposed.
- Staging gets test data only. Free tiers may use requests to improve the provider's products, and they allow few requests per minute.
- When the test phase ends, remove or revoke the shared key, and switch to the team's real key.

## What to ask the team

- Who wants to use it? Run your own FreeLLMAPI, or use the team host.
- Role Play owners (Bishal, Hasibul) and Brishty: please give a written ok in the PR for the `services/ai` provider change.
- Does anyone have the Role Play timeout or request-per-minute limits in mind? Free tiers allow few requests per minute, so many learners at once can hit them.
- Do not add the key to CI, Docker images or shared files.
