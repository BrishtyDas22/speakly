# Auth (login, signup, roles)

**Owner:** Abrahan08

Cookie-session login (Better Auth inside the API, its own HTTP routes are **not** mounted), signup, password reset, and the two roles `admin` and `user`. There is exactly one admin, made by a command.

## For other modules

```ts
@RequireRole("user") // or "admin"
@Get("mine")
list(@CurrentUser() user: SessionUser) {}
```

`AuthModule` is global: no import needed. No session gives 401 `not_logged_in`; the other role gives 403 `forbidden`. A deactivated user gets 401 on the next request. On non-GET requests `@RequireRole` also checks that `Origin` equals `WEB_ORIGIN`.

## Routes (the browser will call them as `/api/auth/...`; the rewrite in `next.config.ts` comes in the next PR)

| Route                             | Body                                 | Answer                                 |
| --------------------------------- | ------------------------------------ | -------------------------------------- |
| `POST /auth/signup`               | `{ name, email, password, invite? }` | 201 `{ user }` + cookie                |
| `POST /auth/login`                | `{ email, password }`                | `{ user }` + cookie (learners only)    |
| `POST /auth/admin/login`          | `{ email, password }`                | `{ user }` + cookie (admin only)       |
| `POST /auth/logout`               |                                      | 204                                    |
| `GET /auth/me`                    |                                      | `{ user }`                             |
| `POST /auth/invite/check`         | `{ token }`                          | `{ email }`                            |
| `POST /auth/password/forgot`      | `{ email }`                          | 204, whether or not the account exists |
| `POST /auth/password/reset/check` | `{ token }`                          | `{ role }`                             |
| `POST /auth/password/reset`       | `{ token, password }`                | `{ role }`                             |

Errors: `{ "error": { "code", "message", "field"? } }`.

| Status | Codes                                                                              |
| ------ | ---------------------------------------------------------------------------------- |
| 400    | `invalid_input` (with `field`), `invite_invalid`, `invite_expired`, `link_invalid` |
| 401    | `not_logged_in`, `bad_credentials`                                                 |
| 403    | `forbidden`, `account_deactivated`                                                 |
| 404    | `user_not_found`, `team_not_found` (admin user routes)                             |
| 409    | `account_exists`, `invite_required`, `user_exists`, `wrong_status` (admin routes)  |
| 429    | `too_many_attempts`                                                                |

Rules: password 8 to 128 characters, name 1 to 120. Login: 5 tries per 15 minutes per email + IP together, 30 per IP, 20 per email. A refused try is not counted by the limits after the one that refused it, so one IP adds at most 5 to an email's 20 (four or more IPs can still use it up). Signup: 5 per 15 minutes per email + IP, 30 per IP, 20 per email. Reset: 3 per hour per email, 10 per hour per IP. Reset links are stored hashed. Reset links last 1 hour, invitations 7 days, each works once. A reset ends all sessions and cancels the other reset links.

## The client IP

The limits use the header `x-client-ip`. `requestHeaders()` always sets it from `req.ip` and overwrites whatever the caller sent. `req.ip` follows `TRUST_PROXY_HOPS` (default 1, the web app's rewrite). Set it to the real number of proxies in front of the API. **The API must not be reachable from the internet without that proxy**: with `TRUST_PROXY_HOPS=1`, anyone who reaches it directly can fake `x-forwarded-for` and skip the per-IP limits.

## The admin account

```bash
pnpm --filter @speakly/api build
MANAGER_EMAIL=... ADMIN_NAME=... ADMIN_PASSWORD=... pnpm --filter @speakly/api admin:create
ADMIN_PASSWORD=... pnpm --filter @speakly/api admin:reset-password   # also signs the admin out everywhere and cancels reset links
```

`admin:create` refuses to run twice. Signup with `MANAGER_EMAIL` is always refused.

## Environment

`BETTER_AUTH_SECRET`, `MANAGER_EMAIL`, `APP_ENV`, `EMAIL_API_KEY`, `EMAIL_FROM`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `WEB_ORIGIN`, `TRUST_PROXY_HOPS`, `TUNNEL_METRICS_URL`: see `.env.example`. The API does not start without `BETTER_AUTH_SECRET`, nor with a secret starting with `change-me` unless `APP_ENV=development`. Sessions last 7 days and are renewed while in use: the new cookie is passed on by `@RequireRole` and `GET /auth/me`.

## Tests

`auth.rules.spec.ts` and `auth.guards.spec.ts` (no database) always run. The test script runs in band, because the two database specs each create the one admin. `auth.service.spec.ts` and `auth.http.spec.ts` need `DATABASE_URL_TEST` (a throwaway database with the migrations applied; they refuse to run if it already has an admin) and are skipped otherwise.
