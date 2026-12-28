# Speech assessment service

Scores one spoken answer for Role Play and the speaking practice pages: speech to text, grammar, relevance,
politeness, fluency, vocabulary, pronunciation and voice tone. A local FastAPI service on `127.0.0.1:8770`
(this computer only, no login). The API (`apps/api`) calls it when `ASSESSMENT_MODE=http`
(`ASSESSMENT_URL=http://127.0.0.1:8770` in `apps/api/.env`).

## Where things are

| Folder                              | What it does                                                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `service/app.py`                    | The routes (below)                                                                                                         |
| `demo/server.py`                    | The functions behind each route; loads the models                                                                          |
| `conversation/`                     | Grammar (`grammar.py`), relevance (`relevance.py`, `judges.py`), repeats (`disfluency.py`), word variety (`vocabulary.py`) |
| `scorer/`                           | Pronunciation (`speech.py` is used for free answers)                                                                       |
| `politeness/`, `language_feedback/` | Politeness, direct commands, informal words                                                                                |
| `tone/`                             | Calm or energetic voice (experimental)                                                                                     |
| `tools/`                            | `download_models.py`, `check_setup.py`                                                                                     |
| `tests/`                            | `python -m pytest tests` (98 tests)                                                                                        |

## Routes used by Role Play

| Route                  | Body                                           | Returns                                                |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------ |
| `POST /api/transcribe` | WAV bytes                                      | `{ text }`                                             |
| `POST /api/turn`       | JSON `{ question, answer, listener, hint }`    | grammar, relevance, wording, fluency_hints, vocabulary |
| `POST /api/speech`     | WAV bytes, header `X-Transcript` (URL-encoded) | pronunciation score, flagged words, voice tone         |

`/api/gate`, `/api/pronunciation`, `/api/wording` and `/api/save` are only for the demo pages.

## Models

Not in git. They are downloaded into `outputs/` (ignored): run `python tools/download_models.py`.
The pronunciation and politeness models are trained files (`.joblib`) that run code when loaded: only use files
from a source you trust.

## Start

```powershell
cd services\assessment
python -m service.app
```

Wait for `Ready`. `--port 8771` starts a second copy on another port. To keep every submitted recording for testing,
start with `$env:SAVE_RECORDINGS = '1'` first; they are written to `collected\review\` (ignored by git, private:
never commit voice data).

Python packages: `pip install -r requirements.txt` (versions are pinned for Windows Application Control).
