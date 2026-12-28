# Speech Analyzer

**Owner:** BrishtyDas22 + teammate (10 topics each)

Topics, one recording per topic, sending audio to the AI service, saving the report.

## How a session works

1. `POST /speech/sessions` (multipart: `audio`, `speechTopicId`, `durationSec`) stores the recording,
   creates a `SpeechSession` with status `queued` and answers **202** at once.
2. In the background the API sends the recording and the topic to the AI service (`POST /speech/analyze`).
   Status goes `queued` → `processing` → `done` (with a `reportId`) or `failed` (with `errorCode` and `errorMessage`).
3. `GET /speech/sessions/:id` shows the status. The Analyzing page asks it every second or two.
4. `POST /speech/sessions/:id/retry` puts a `failed` session back in the queue (409 for any other status).

With `SPEECH_ASSESSMENT=real`, scoring starts after the report is saved, one recording at a time for all learners: the AI
service returns the audio as WAV (`POST /speech/wav`), the API splits it and sends the parts to the speech assessment
service, and the result is saved in the report's `assessment` (`pending`, `ready`, `failed` or `skipped`).

Error codes: `NO_SPEECH`, `AI_UNAVAILABLE`, `TIMEOUT`, `AI_ERROR`, `INTERRUPTED` (the API restarted while it ran), `INTERNAL`.

The 20 topics are in `prisma/seed-data/speech-topics.json` and are added to the database when the API starts
(a topic that is already there is not changed).

Learners only (`@RequireRole("user")`). The learner is the one who is logged in (the session cookie), never an id in the URL: another learner's session answers 404, no login answers 401. A POST must also come from `WEB_ORIGIN`.

## Settings (environment)

| Name                                        | Default                 | Meaning                                                        |
| ------------------------------------------- | ----------------------- | -------------------------------------------------------------- |
| `AI_SERVICE_URL`                            | `http://localhost:8000` | the AI service                                                 |
| `SPEECH_AI_TIMEOUT_MS`                      | 300000                  | how long to wait for one analysis                              |
| `SPEECH_MIN_SECONDS` / `SPEECH_MAX_SECONDS` | 30 / 600                | allowed length of a recording                                  |
| `SPEECH_MAX_MB`                             | 50                      | largest upload                                                 |
| `SPEECH_AUDIO_DIR`                          | `storage/speech-audio`  | where recordings are stored                                    |
| `SPEECH_MAX_PARALLEL`                       | 2                       | analyses running at once; the others wait as `queued`          |
| `SPEECH_MAX_ACTIVE_PER_USER`                | 1                       | recordings of one learner waiting or being analysed (else 429) |
| `SPEECH_MAX_PER_DAY`                        | 20                      | new recordings of one learner in 24 hours (else 429)           |
| `SPEECH_ASSESSMENT`                         | off                     | `real` adds speech assessment scores to each report            |
| `SPEECH_MAX_ASSESSMENTS_PER_DAY`            | 5                       | scored recordings of one learner in 24 hours                   |
| `ASSESSMENT_URL`                            | `http://127.0.0.1:8770` | the speech assessment service                                  |
| `SPEECH_XP_PER_ANSWER`                      | 20                      | XP for each answered question                                  |
| `SPEECH_XP_FULL_SESSION`                    | 50                      | bonus XP for a full session                                    |
| `SPEECH_XP_MIN_RELEVANCE`                   | 40                      | below this relevance score (0–100) the session earns no XP     |

Changing files in another part's folder needs a written "ok" from that owner in the PR.
