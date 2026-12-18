"""How polite is a request? Judged from the words only, never from tone of voice.

Model: distilroberta fine-tuned by the assessment owner on the ConvoKit Wikipedia politeness corpus (4,353
requests; test PCC 0.775, polite-vs-impolite AUC 0.984 on a random split). It is NOT a public model: host the
ONNX file and tokenizer in a Hugging Face repo and set POLITENESS_REPO (or put the files in POLITENESS_DIR).
Without them this module raises ModelMissingError.
The output is a z-score of the corpus; score = 50 + 25z (clamped). The +-0.5 cut-offs are a first guess.
"""

import os

from app.voice_assessment import models
from app.voice_assessment.relevance import clamp

FILENAME = "model.int8.onnx"
CUT = 0.5


def repo() -> str | None:
    return os.getenv("POLITENESS_REPO")


def z_score(text: str) -> float:
    sess, tok = models.session("politeness", repo(), FILENAME), models.tokenizer("politeness", repo())
    return float(models.text_logits(sess, tok, text).ravel()[0])


def check(text: str) -> dict:
    text = text.strip()
    if not text:
        return {"score": None, "label": "no text"}
    z = z_score(text)
    return {
        "z": z,
        "score": round(clamp(50 + 25 * z)),
        "label": "polite" if z > CUT else "blunt" if z < -CUT else "neutral",
    }
