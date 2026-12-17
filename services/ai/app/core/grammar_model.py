"""A second grammar check with a pretrained model (T5), next to LanguageTool.

LanguageTool works with written rules, so it misses mistakes that only show in the meaning of the sentence,
for example "When I was a child, I live in a small village" (the tense does not match). The model reads the
sentence and writes it again correctly. The words that changed between the two are the mistakes.

A model can also change things that were not wrong, or drop words. So an answer is only used when it stays
close to what the learner said (see `find_edits`). Speech-only forms such as "gonna" are never counted.

The model is downloaded into MODEL_CACHE_DIR on first use (never committed) and loaded once.
"""

import difflib
import logging
import os
import re
import threading
from dataclasses import dataclass
from typing import Any

MODEL_NAME = "vennify/t5-base-grammar-correction"
PROMPT = "grammar: "  # this model is trained with this prefix
BATCH_SIZE = 8
MAX_TOKENS = 256  # longest sentence the model reads or writes
DEFAULT_BEAMS = 4  # candidates tried per sentence; fewer is faster, more is more careful

# A correction that changes more than this share of the words is not trusted: the model rewrote the sentence.
MAX_CHANGED_SHARE = 0.4
MIN_CHANGED_ALLOWED = 3  # ...except in a short sentence, where a few words may change
# A correction that drops this much of the sentence lost the meaning.
MIN_LENGTH_SHARE = 0.6

# Everyday spoken forms. They are not mistakes in speech, so a "correction" of them is ignored.
SPOKEN_FORMS = frozenset(
    {"gonna", "wanna", "gotta", "kinda", "sorta", "lemme", "gimme", "dunno", "yeah", "yep", "nope", "ok", "okay"}
)

logger = logging.getLogger(__name__)
_WORD = re.compile(r"\S+")
_EDGE_PUNCTUATION = '.,!?;:"“”()'
_lock = threading.Lock()
_loaded: tuple[Any, Any] | None = None


class GrammarModelUnavailable(Exception):
    """The model could not be loaded (not installed, no download, damaged files) or failed to run."""


@dataclass
class Edit:
    start: int  # where the changed words begin in the sentence
    end: int
    said: str  # the words as the learner said them
    correct: str  # the same part, corrected


def beams() -> int:
    try:
        return max(1, int(os.getenv("GRAMMAR_MODEL_BEAMS", DEFAULT_BEAMS)))
    except ValueError:
        return DEFAULT_BEAMS


def load() -> tuple[Any, Any]:
    """The tokenizer and the model, loaded once. Raises GrammarModelUnavailable when that is not possible."""
    global _loaded
    with _lock:
        if _loaded is None:
            try:
                from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

                cache = os.getenv("MODEL_CACHE_DIR", "./models")
                tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME, cache_dir=cache)
                model = AutoModelForSeq2SeqLM.from_pretrained(MODEL_NAME, cache_dir=cache).eval()
            except Exception as error:  # noqa: BLE001 - not installed, no network, damaged files: all the same to the caller
                raise GrammarModelUnavailable("The grammar model could not be loaded.") from error
            _loaded = (tokenizer, model)
        return _loaded


def warm_up() -> None:
    """Load the model in the background when the service starts, so the first learner does not wait for it.

    The first start downloads about 900 MB. A failure here is only logged: the next answer tries again and
    says so when it cannot use the model.
    """
    try:
        load()
        logger.info("grammar model ready")
    except GrammarModelUnavailable:
        logger.warning("grammar model could not be loaded at start", exc_info=True)


def correct_sentences(sentences: list[str]) -> list[str]:
    """Each sentence written again correctly, in the same order. Raises GrammarModelUnavailable on failure."""
    if not sentences:
        return []
    tokenizer, model = load()
    try:
        import torch

        result = [""] * len(sentences)
        order = sorted(range(len(sentences)), key=lambda i: len(sentences[i]))  # similar lengths pad less
        for start in range(0, len(order), BATCH_SIZE):
            chosen = order[start : start + BATCH_SIZE]
            batch = tokenizer(
                [PROMPT + sentences[i] for i in chosen],
                return_tensors="pt",
                padding=True,
                truncation=True,
                max_length=MAX_TOKENS,
            )
            with torch.inference_mode():
                generated = model.generate(**batch, max_new_tokens=MAX_TOKENS, num_beams=beams())
            for i, text in zip(chosen, tokenizer.batch_decode(generated, skip_special_tokens=True), strict=True):
                result[i] = text.strip()
        return result
    except Exception as error:  # noqa: BLE001
        raise GrammarModelUnavailable("The grammar model failed while reading the answer.") from error


def _key(word: str) -> str:
    """A word as it is compared: no capital letters, no punctuation around it (the apostrophe stays)."""
    return re.sub(r"[^\w']", "", word.lower())


def _words(text: str) -> list[tuple[int, int, str]]:
    """(start, end, word) of each word that has letters or digits; bare punctuation is left out."""
    return [(m.start(), m.end(), m.group()) for m in _WORD.finditer(text) if _key(m.group())]


def find_edits(sentence: str, corrected: str) -> list[Edit]:
    """The words the model changed, as small edits of `sentence`. Empty when nothing changed or it is not trusted.

    Capital letters and punctuation are not compared (Whisper sets them itself). A change that only adds or
    removes a word is widened by its neighbour, so every edit says "this part is better as that".
    """
    said = _words(sentence)
    fixed = [w for _, _, w in _words(corrected)]
    if not said or not fixed:
        return []
    said_keys = [_key(w) for _, _, w in said]
    fixed_keys = [_key(w) for w in fixed]
    if len(fixed) < len(said) * MIN_LENGTH_SHARE:
        return []

    codes = [
        c for c in difflib.SequenceMatcher(None, said_keys, fixed_keys, autojunk=False).get_opcodes() if c[0] != "equal"
    ]
    changed = sum(max(i2 - i1, j2 - j1) for _, i1, i2, j1, j2 in codes)
    if changed > max(MIN_CHANGED_ALLOWED, len(said) * MAX_CHANGED_SHARE):
        return []

    edits: list[Edit] = []
    for _, i1, i2, j1, j2 in codes:
        new = fixed[j1:j2]
        if i1 == i2:  # words were added: say it with the word before (or after, at the start of the sentence)
            span = (i1 - 1, i1) if i1 > 0 else (0, 1)
            correct = [said[i1 - 1][2], *new] if i1 > 0 else [*new, said[0][2]]
        elif j1 == j2:  # words were dropped: say it with the word before (or after, at the start)
            if i1 > 0:
                span, correct = (i1 - 1, i2), [said[i1 - 1][2]]
            elif i2 < len(said):
                span, correct = (i1, i2 + 1), [said[i2][2]]
            else:
                continue
        else:  # words were changed
            span, correct = (i1, i2), new
        start, end = _trim(sentence, said[span[0]][0], said[span[1] - 1][1])
        if edits and start < edits[-1].end:  # widened into the edit before it: keep the first one
            continue
        if any(_key(w) in SPOKEN_FORMS for _, _, w in said[span[0] : span[1]]):
            continue
        edits.append(
            Edit(start=start, end=end, said=sentence[start:end], correct=" ".join(correct).strip(_EDGE_PUNCTUATION))
        )
    return edits


def _trim(sentence: str, start: int, end: int) -> tuple[int, int]:
    """The span without the punctuation at its two ends, so a fix keeps the full stop and commas of the sentence."""
    while start < end and sentence[start] in _EDGE_PUNCTUATION:
        start += 1
    while end > start and sentence[end - 1] in _EDGE_PUNCTUATION:
        end -= 1
    return start, end
