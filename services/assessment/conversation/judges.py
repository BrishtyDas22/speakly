"""Experimental: several ways to decide whether an answer replies to the question, so they can be compared side by side.

Each method gives a 0 to 100 score and passes the answer when the score reaches its cut-off. The cut-offs were chosen
on the 50-item set in hard_set.py (block at most 1 good answer in 20 there) and then checked on 42 other answers
(30 written, 12 real), so they are provisional. A method that fails or is not installed lets the learner through.

On those 92 answers (good answers blocked of 50, non-answers passed of 42; seconds on a laptop CPU):
    current 5 and 7 (0.03 s), sentences 3 and 7 (0.06 s), deberta 2 and 1 (0.1 s).
Qwen3-0.6B was also tried (4 and 12, 1.1 s) and removed.

    current    entailment check on the whole answer (the model the app already uses)
    sentences  the same model, best of the whole answer and each sentence
    deberta    MoritzLaurer/deberta-v3-base-zeroshot-v2.0, entailment check on the whole answer

Role Play's language model writes hints as advice ("Try to mention what you plan to do next"), so deberta reads them
without the advice words, and its cut-off was lowered from a probability of 0.0287 to 0.012. On 49 written Role Play
style answers this took the good answers blocked from 18 of 30 to 6 and the non-answers passed from 1 of 19 to 4.
"""

import re
import time
from pathlib import Path

import numpy as np

from . import relevance

NAMES = {"current": "Current check", "sentences": "Sentence by sentence", "deberta": "DeBERTa"}
CUTS = {"current": 42.0, "sentences": 42.0, "deberta": 50.0}
# DeBERTa's useful range is very low (its cut-off is a probability of 0.012), so it is shown on a log scale: that is 50
DEBERTA_ANCHORS = ((0.0001, 0), (0.012, 50), (1.0, 100))
MIN_WORDS = 5


def sentences(text):
    return [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if len(s.split()) >= 3]


def pieces(answer):
    """The whole answer and each of its sentences."""
    parts = sentences(answer)
    return [answer] + (parts if len(parts) > 1 else [])


ADVICE = re.compile(
    r"^(try |please )?(to )?(talking about|talk about|mention|name|share|describe|explain|make|give|choose|add)\s+",
    re.IGNORECASE,
)


# The Role Play engine's backup hints, used when its language model does not answer.
BACKUP_PREFIX = re.compile(
    r"^the learner'?s (experience or opinion|experience|opinion) (about|on|of)\s+", re.IGNORECASE
)
BACKUP_GENERIC = re.compile(r"^an answer with a reason or an example$", re.IGNORECASE)


# The language model sometimes returns the instruction it was given instead of a hint.
ECHOED = re.compile(r"^one short english sentence describing", re.IGNORECASE)


def is_generic(hint):
    """A hint that names no subject (a backup hint, or "A good answer gives an example"), so DeBERTa cannot judge
    from it. The question-similarity check stands: on 'how do you explain...' answers it scored 100 and 0 for a
    good and an off-topic answer, where DeBERTa on the question scored 40 and 44."""
    text = hint.strip().rstrip(".")
    return bool(BACKUP_GENERIC.match(text) or ABOUT_THE_ANSWER.match(text) or ECHOED.match(text))


def topic(hint):
    """A hint without its opening advice words: "Try to mention your plans." -> "your plans"."""
    text = BACKUP_PREFIX.sub("", hint.strip().rstrip("."))
    return ADVICE.sub("", text) or text


# A hint about the answer ("A good answer compares both choices") names no subject to judge against.
ABOUT_THE_ANSWER = re.compile(r"^(a|an|the) (good|strong|great|complete|best) answer\b", re.IGNORECASE)


def topics(hint):
    """The subjects a hint asks for. "the insulation and how long you noticed it" is two, and an answer
    that covers either one is on topic. Each part needs at least three words, so "salt and pepper" stays whole."""
    whole = topic(hint)
    parts = [topic(p) for p in re.split(r"\s+and\s+", whole)]
    return parts if len(parts) > 1 and all(len(p.split()) >= 3 for p in parts) else [whole]


def folder(root, method):
    return Path(root) / "outputs" / {"deberta": "judge_deberta"}[method]


def load(root, method):
    """The model and tokenizer a method needs."""
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    if method in ("current", "sentences"):
        return relevance.load_nli(relevance.nli_dir(root))
    path = str(folder(root, method))
    model = AutoModelForSequenceClassification.from_pretrained(path, torch_dtype=torch.float32).eval()
    return model, AutoTokenizer.from_pretrained(path)


def nli_probability(model, tokenizer, text, hint):
    import torch

    batch = tokenizer(
        text,
        f"The speaker is talking about {hint.strip().rstrip('.')}.",
        truncation=True,
        max_length=384,
        return_tensors="pt",
    )
    with torch.no_grad():
        return float(torch.softmax(model(**batch).logits, dim=1)[0, model.config.label2id["entailment"]])


def score(loaded, method, question, answer, hint):
    if not hint.strip():
        raise ValueError("This method needs a hint that describes a good answer.")
    if method == "current":
        return relevance.to_nli_score(nli_probability(*loaded, answer, hint))
    if method == "sentences":
        return max(relevance.to_nli_score(nli_probability(*loaded, piece, hint)) for piece in pieces(answer))
    return max(to_deberta_score(nli_probability(*loaded, answer, part)) for part in topics(hint))


def to_deberta_score(probability):
    xs, ys = zip(*DEBERTA_ANCHORS, strict=False)
    return float(np.interp(np.log10(max(probability, 1e-9)), np.log10(xs), ys))


LONG_ANSWER_WORDS, OPENING_WORDS = 60, 45


def relevance_from_deberta(loaded, answer, hint, result, question=""):
    """The turn's relevance result with DeBERTa's score. "on topic" starts where the gate passes (50)."""
    if is_generic(hint):
        return result
    value = score(loaded, "deberta", question, answer, hint)
    # A long answer that replies at once and then wanders was marked off topic as a whole, so its opening is read
    # on its own as well. Checked on 8 right and 72 mismatched pairs: 1 more right answer passed, 2 more wrong ones.
    words = answer.split()
    if len(words) > LONG_ANSWER_WORDS:
        value = max(value, score(loaded, "deberta", question, " ".join(words[:OPENING_WORDS]), hint))
    shown = round(value)
    if value >= CUTS["deberta"]:
        label, shown = "on topic", max(shown, 50)
    else:
        label, shown = ("partly on topic" if value >= 30 else "off topic"), min(shown, 49)
    return {**result, "score": shown, "label": label, "method": "deberta"}


def relevance_from_question(loaded, question, answer, result):
    """For a hint that names no subject: the better of the similarity check in `result` and DeBERTa reading each
    sentence against the question. Either one alone calls some good answers off topic ("Is there anything else you
    need help with?" shares no words with its answer). Chosen on 14 answers, so provisional."""
    about = f"the question: {question.strip()}"
    value = max(to_deberta_score(nli_probability(*loaded, piece, about)) for piece in pieces(answer))
    shown = max(round(value), result.get("score") or 0)
    label = "on topic" if shown >= 50 else "partly on topic" if shown >= 30 else "off topic"
    return {**result, "score": shown, "label": label, "method": "question"}


def judge(get_model, method, question, answer, hint=""):
    """One method's verdict. `get_model(method)` returns what load() returns."""
    result = {"method": method, "name": NAMES[method], "cut": CUTS[method]}
    if len(answer.split()) < MIN_WORDS:
        return {**result, "score": None, "passed": False, "reason": "too_short", "seconds": 0.0}
    started = time.time()
    try:
        value = score(get_model(method), method, question, answer, hint)
    except Exception as error:  # never trap the learner because a check is broken
        return {
            **result,
            "score": None,
            "passed": True,
            "reason": "unavailable",
            "error": str(error)[:200],
            "seconds": round(time.time() - started, 2),
        }
    return {
        **result,
        "score": round(value),
        "passed": value >= CUTS[method],
        "reason": "",
        "seconds": round(time.time() - started, 2),
    }
