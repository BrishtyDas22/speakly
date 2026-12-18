"""Does an answer address the question? (assessment SRS AS-FR-5)

Without a hint: MiniLM meaning vectors, cosine(answer, question) mapped 0.10-0.45 -> 0-100.
With a hint (Role Play sends one short sentence about what a good answer contains): an NLI model checks whether
the answer implies "The speaker mentions <hint>", on a log scale. A very low question similarity caps the score
(clearly unrelated answers). Labels: >= 60 "on topic", 30-59 "partly on topic", < 30 "off topic";
under 5 words is flagged `short`.
Checked on 60 hand-written items in the personal project (AUC 0.69 vs same-topic non-answers, 0.90 vs
unrelated): indicative only.
"""

import math
import re

import numpy as np

from app.voice_assessment import models

MINILM = ("minilm", "Xenova/all-MiniLM-L6-v2", "onnx/model_quantized.onnx")
NLI = (
    "nli",
    "cross-encoder/nli-deberta-v3-xsmall",
    "onnx/model.onnx",
)  # labels: 0 contradiction, 1 entailment, 2 neutral
LOW_SIMILARITY = 20  # below this, the answer is unrelated to the question whatever the NLI says
SIMILARITY_RANGE = (0.10, 0.45)
LABEL_ON, LABEL_PARTLY = 60, 30

# "A good answer says how the learner travels to work." -> "how the speaker travels to work"
HINT_LEAD = re.compile(
    r"^(?:a|an|the)\s+(?:(?:good|strong|clear|complete|short|simple|polite|best)\s+)*(?:answer|response|reply)\s+"
    r"(?:(?:should|must|can|could|will)\s+)?(?:is|are|has|have|includes?|contains?|says?|explains?|mentions?|describes?|"
    r"gives?|names?|lists?|tells?|states?|talks?\s+about|shows?|uses?|asks?|answers?)\s+(?:about\s+)?",
    re.IGNORECASE,
)


def topic_of(hint: str) -> str:
    text = hint.strip().rstrip(".!")
    if HINT_LEAD.match(text):
        text = HINT_LEAD.sub("", text, count=1)
        text = re.sub(r"\blearner's\b", "speaker's", text, flags=re.IGNORECASE)
        text = re.sub(r"\b(?:the|a)\s+learner\b", "the speaker", text, flags=re.IGNORECASE)
        text = re.sub(r"\blearner\b", "speaker", text, flags=re.IGNORECASE)
    return text


def embed(text: str) -> np.ndarray:
    """Unit-length mean-pooled MiniLM vector."""
    sess, tok = models.session(*MINILM), models.tokenizer("minilm", MINILM[1])
    ids = tok.encode(text).ids[: models.MAX_TOKENS]
    feeds = {"input_ids": np.array([ids], dtype=np.int64), "attention_mask": np.ones((1, len(ids)), dtype=np.int64)}
    if "token_type_ids" in {i.name for i in sess.get_inputs()}:
        feeds["token_type_ids"] = np.zeros((1, len(ids)), dtype=np.int64)
    vector = sess.run(None, feeds)[0][0].mean(axis=0)
    return vector / (np.linalg.norm(vector) or 1.0)


def entailment(answer: str, hypothesis: str) -> float:
    """Probability that `answer` implies `hypothesis`."""
    logits = models.text_logits(models.session(*NLI), models.tokenizer("nli", NLI[1]), answer, hypothesis)[0]
    exp = np.exp(logits - logits.max())
    return float(exp[1] / exp.sum())


def clamp(value: float) -> float:
    return max(0.0, min(100.0, value))


def similarity_score(answer: str, reference: str) -> tuple[int, float]:
    cosine = float(embed(answer) @ embed(reference))
    low, high = SIMILARITY_RANGE
    return round(clamp((cosine - low) / (high - low) * 100)), cosine


def entailment_score(answer: str, hint: str) -> tuple[int, float]:
    p = entailment(answer, f"The speaker mentions {topic_of(hint)}.")
    return round(clamp((math.log(max(p, 1e-6)) - math.log(0.01)) / -math.log(0.01) * 100)), p


def label(score: float) -> str:
    return "on topic" if score >= LABEL_ON else "partly on topic" if score >= LABEL_PARTLY else "off topic"


def check(answer: str, reference: str | None = None, hint: str | None = None) -> dict:
    """{score, label, method, short, raw, guard}; the models are only touched when there is an answer."""
    answer = answer.strip()
    words = len(answer.split())
    if not words:
        return {"score": None, "label": "no answer", "short": True}
    if hint:
        score, raw = entailment_score(answer, hint)
        method, guard = "nli", False
        if reference and similarity_score(answer, reference)[0] < LOW_SIMILARITY < score:
            score, guard = LOW_SIMILARITY, True
    else:
        score, raw = similarity_score(answer, reference or "")
        method, guard = "embedding", False
    return {"score": score, "label": label(score), "method": method, "short": words < 5, "raw": raw, "guard": guard}
