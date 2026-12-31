# First assessment

**Owner:** not assigned yet (built by Raian; not the course-end `voice-assessment` part)

A new learner answers 4 spoken questions (40 seconds each) and gets a rough level (A1 to B2+), an overall score and
fluency, grammar and vocabulary scores. The web app does not let a learner past `/app` until it is finished.

| Method | Path                         | What it does                                        |
| ------ | ---------------------------- | --------------------------------------------------- |
| GET    | `/assessment/me`             | Questions, which are answered, and the result       |
| POST   | `/assessment/answers/:index` | One recording (form field `audio`), checked at once |
| POST   | `/assessment/finish`         | Works out the scores on the server and saves them   |

- Saved: the transcript, the numbers and the corrections. **The audio is never saved.**
- Needs the AI service (`AI_SERVICE_URL`, speech to text) and the speech assessment service (`ASSESSMENT_URL`,
  grammar). If one is down the API answers 503, and the web app lets the learner in and asks again at the next login.
- Limit: 20 answers per learner per hour.
- Vocabulary level comes from word frequency (`words.ts`, google-10000-english). The level bands are a first guess
  and have not been checked against teacher ratings.
- The scoring rules are ported from the BS23 Speaks project.
