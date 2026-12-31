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
| `tests/`                            | `python -m pytest tests`                                                                                                   |

## Routes used by Role Play

| Route                  | Body                                           | Returns                                                |
| ---------------------- | ---------------------------------------------- | ------------------------------------------------------ |
| `POST /api/transcribe` | WAV bytes                                      | `{ text }`                                             |
| `POST /api/turn`       | JSON `{ question, answer, listener, hint }`    | grammar, relevance, wording, fluency_hints, vocabulary |
| `POST /api/speech`     | WAV bytes, header `X-Transcript` (URL-encoded) | pronunciation score, flagged words, voice tone         |

`/api/gate`, `/api/pronunciation`, `/api/wording` and `/api/save` are only for the demo pages; `/api/save` works only with
`SAVE_RECORDINGS=1`.

## Models

Not in git. They are downloaded into `outputs/` (ignored): run `python tools/download_models.py`.
The pronunciation and politeness models are trained files (`.joblib`) that run code when loaded: only use files
from a source you trust.

The trained models are checked before loading: each file's SHA-256 must match `scorer/models.sha256`, or the model is
refused. This covers the pronunciation (`.joblib`), politeness and voice tone models; the last two are loaded only as
`safetensors`. After retraining, replace those lines with the new hashes and commit them.

## Docker

The service is off in Docker by default. To run it, from the repo root:

1. Unzip `trained-models.zip` inside `services/assessment`.
2. Download the public models (about 3 GB):
   `docker compose --profile assessment run --rm assessment python -m tools.download_models`
3. Start everything: `docker compose --profile assessment up -d --build`

On Linux, `services/assessment/outputs` must be writable by user id 1000. The first assessment and the other
features that use `ASSESSMENT_URL` reach it at `127.0.0.1:8770`, so leave that setting unset.

## Who trains the models

The trained models are trained by `py-cxcer`. The zip (`trained-models.zip`) is currently kept on their laptop:
ask them for a copy. Unzip it inside `services/assessment`. Sharing it through a team Drive is being looked into.
Whenever a model is retrained, `scorer/models.sha256` must be updated in a PR.

## Training data and credit

The pronunciation scorers are trained on [speechocean762](https://www.openslr.org/101/) (SLR101), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit: Junbo Zhang, Zhiwen Zhang, Yongqing Wang,
Zhiyong Yan, Qiong Song, Yukai Huang, Ke Li, Daniel Povey and Yujun Wang, "speechocean762: An Open-Source Non-native
English Speech Corpus For Pronunciation Assessment", Interspeech 2021. The dataset itself is not in this repo.

The politeness model is trained on the Stanford Politeness Corpus
([ConvoKit release](https://convokit.cornell.edu/documentation/wiki_politeness.html), CC BY 4.0). The voice tone model
is trained on [CREMA-D](https://github.com/CheyneyComputerScience/CREMA-D) (Open Database License). Neither dataset is
in this repo. `politeness/office_sentences_ai_draft.csv` holds made-up example sentences drafted by an AI.

The optional filler word model (off unless `FILLER_MODEL` is set) was fine-tuned on the
[AMI Meeting Corpus](https://groups.inf.ed.ac.uk/ami/corpus/license.shtml) (CC BY 4.0).

**Where the filler model comes from:** `py-cxcer` fine-tuned `openai/whisper-small` on AMI on Kaggle and converted it for
faster-whisper. The one in use is `outputs/whisper-filler-frozen-ct2`. It is not in Git or in `trained-models.zip`: ask
them for a copy. It is loaded only if its files match the `filler/` lines in `scorer/models.sha256`.

## Start

```powershell
cd services\assessment
python -m service.app
```

**Never set `SAVE_RECORDINGS` on staging or any server:** it is for testing on your own computer only.

Wait for `Ready`. `--port 8771` starts a second copy on another port. To keep every submitted recording for testing,
start with `$env:SAVE_RECORDINGS = '1'` first; they are written to `collected\review\` (ignored by git, private:
never commit voice data).

Python packages: `pip install -r requirements.txt` (versions are pinned for Windows Application Control).
