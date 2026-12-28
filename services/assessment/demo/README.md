# Speaking practice demo

A local prototype around the trained models. It is for showing how scoring works, not a finished app.

## Run

From `services/assessment`:

    python -m service.app

Wait for `Ready`, then open http://127.0.0.1:8770 in Chrome or Edge. Stop with Ctrl+C.
It accepts connections from this computer only: it has no login, and it refuses other host names and web pages of other
sites. The interactive API page is at http://127.0.0.1:8770/docs.

`service/app.py` is the HTTP layer and `demo/server.py` holds the scoring functions.
The models must be in `outputs` (see the README one folder up); `python -m tools.check_setup` says what is missing.

## What it does

1. **Read aloud:** pick a sentence, record it (or upload a file), get sentence, word and sound scores.
   A check warns when the audio does not resemble the sentence.
2. **Wording check:** type text and a listener; get a politeness score per sentence, direct-command
   suggestions (depends on the listener), informal words and polite phrases found.

## API (for connecting another front end, for example SpeakCheck)

| Call                                       | Body                                         | Returns                                                                            |
| ------------------------------------------ | -------------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET /api/health`                          | none                                         | sentences and listeners                                                            |
| `POST /api/pronunciation?text=<sentence>`  | WAV bytes                                    | `sentence_scores_0_100`, `words` with sounds, `sentence_match`, timings            |
| `POST /api/speech` (header `X-Transcript`) | WAV bytes                                    | rough free-speech pronunciation (`level`, `score`, `flagged`) and `voice`          |
| `POST /api/wording`                        | JSON `{"text": "...", "listener": "client"}` | politeness per sentence, `direct_commands`, `informal_words`, `politeness_markers` |

Errors come back as `{"error": "..."}` with status 400 or 500.

## Speech to text and the speaker study

- `POST /api/transcribe` (WAV bytes, up to 120 s) returns `{"text": ...}`. Uses Whisper small from `outputs\whisper_small`
  (set `WHISPER_SIZE=base` for the faster, less accurate `outputs\whisper_base`). Loaded on first use.
- On one 29 s recording of a read script, small matched 84% of the script's words and base 67%; small took about
  1x the audio length on this laptop and base about 0.5x. Grammar feedback is only as good as the transcript.
- Measured on this laptop (CPU): base about 1.8 s for a 3 s clip and 143 s for a 59 s clip; small about 5 s and 287 s.
  Long answers are too slow for a live demo. Whisper often writes what was meant, so it cannot judge pronunciation.
- `POST /api/save?text=&speaker=&rating=` (WAV bytes) keeps the recording and scores in `collected\` with `results.csv`.
  Off unless the service is started with `SAVE_RECORDINGS=1`. Use speaker codes, get consent, delete afterwards. Never commit this folder.

## Turn-based conversation (grammar and relevance)

- The same `/api/turn`, `/api/transcribe` and `/api/speech` calls are what the Role Play backend uses for each answer. Grammar drops differences that are not mistakes (spelling variants, contractions, tense swaps without a time word); a two-part hint is scored as two subjects; hints that name no subject keep the question check.
- `POST /api/turn` with `{"question", "answer", "listener", "hint"}` returns grammar corrections, relevance to the
  question, and the wording check. Models (loaded on first use): `outputs\gec_unbabel` (Unbabel/gec-t5_small,
  With a hint, relevance comes from `outputs\judge_deberta` (MoritzLaurer/deberta-v3-base-zeroshot-v2.0, MIT).
- `POST /api/gate` with `{"question", "answer", "hint", "methods"}` (experimental) says whether
  the answer replies to the question, one verdict per method: `current`, `sentences`, `deberta`. Code: `conversation\judges.py`.
  The Live conversation page can hold the next question until an answer passes (off by default).
  Apache-2.0) and `outputs\minilm` (all-MiniLM-L6-v2, Apache-2.0). Code: `conversation\`.
- Measured, all with a computer voice and developer-written sentences (not real learners):
  - Grammar, text only: flagged 19 of 20 sentences with mistakes, changed 1 of 20 correct ones.
  - Grammar after speech to text: flagged 18 of 20, 1 false alarm in 20. Whisper hid one mistake completely
    ("informations") and changed two others; some fixes are wrong ("don't" became "didn't").
  - Relevance with question hints: on-topic beat off-topic in 31 of 32 pairs, beat answers to a different
    question in 28 of 32. The hints were written after seeing failures, so that test is no longer clean.
  - A technical answer to "describe a problem" still scored low (13 in the evaluation set); real answers vary.
  - Time per turn: 4 to 6 s on this laptop (transcribe plus checks) for answers of one or two sentences.
- Re-run the relevance check with `python -m conversation.evaluate` (add `--hints` to use the hints).

## How the Speech Analyzer report treats live results

- Real: transcript, grammar (checked in pieces of at most 22 words, because speech-to-text writes run-on sentences),
  an overall on-topic check against the topic and all questions together (not per question), informal-word hints,
  speaking speed, linking words, long pauses, word variety, and a rough pronunciation score.
- Politeness is only scored when the answer contains requests (`has_request`); otherwise it shows "Does not apply".
  The politeness model was trained on requests and gives meaningless numbers for opinions.
- What the live models cannot score (level, IELTS/TOEFL, confidence) shows "Not scored yet" instead of a random sample
  number. Pronunciation of free speech is marked rough, fluency and vocabulary are measurements, and the Tune card
  shows an experimental calm-or-lively guess. If the model server is off, the whole
  report is sample data and says so.
- Known limits: speech-to-text can hide grammar mistakes and drop fillers; a mis-heard word can show up as a
  grammar "error"; long pauses are measured from loudness; speed counts pauses.

## Limits to say out loud

- Pronunciation is dependable only against a chosen sentence. Free speech is compared with its own transcript, which
  gives a rough score and possible mistakes.
- Scores are experimental: trained and tested on public recordings (Mandarin-speaking learners), not on our own speakers.
- Sound-level scoring often misses single-sound mistakes (a computer voice saying "tink", "gewd" still scored 86 to 89).
  The result carries an unscored `heard` sound per phone for later use.
- Below a sentence match of 0.35 the read-aloud result is "no score"; 0.35 to 0.65 is shown with a caution. Both are provisional.
- Relevance with a question hint uses DeBERTa (`outputs\judge_deberta`), falling back to `outputs\xenc_nli`; without a
  hint it uses embeddings, which
  cannot tell an answer from same-topic text that does not answer. Check with `python -m conversation.evaluate_hard`.
- Grammar comes from a model for written English; repeated words and long unlinked stretches are flagged by plain
  rules (`fluency_hints`), nothing more.
- The wording check judges words only, not tone of voice.
- No login, no history, no authentication on the service.
- No audio is written to disk unless the service is started with `SAVE_RECORDINGS=1`.
