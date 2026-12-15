"""Fluency measures taken from a transcript (no model needed)."""

import re
from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass

from app.core.transcribe import Word

# Hesitation sounds: um, umm, uh, uhh, uhm, er, err, erm, hmm, ah.
# "oh" is left out on purpose: it is often a real word ("oh, I see").
FILLER_SOUND = re.compile(r"^(?:u+[hm]+|e+r+m*|h+m+|a+h+)$")
# Fillers made of more than one word.
FILLER_PHRASES = (("you", "know"),)


@dataclass
class FillerCount:
    total: int
    counts: dict[str, int]


def speaking_rate_wpm(words: Sequence[Word]) -> float:
    """Words per minute, from the first word's start to the last word's end.

    Silence before the first word and after the last word is ignored.
    Pauses inside the speech count, because hesitation is part of fluency.
    """
    if len(words) < 2:
        return 0.0
    span = words[-1].end - words[0].start
    if span <= 0:
        return 0.0
    return round(len(words) / (span / 60), 1)


def _clean(word: str) -> str:
    """Lowercase and drop punctuation: "Umm," -> "umm"."""
    return re.sub(r"[^a-z]", "", word.lower())


def _phrase_at(cleaned: list[str], index: int) -> tuple[str, ...] | None:
    for phrase in FILLER_PHRASES:
        if tuple(cleaned[index : index + len(phrase)]) == phrase:
            return phrase
    return None


def count_fillers(words: Sequence[Word]) -> FillerCount:
    """Count filler sounds and phrases, e.g. {"umm": 3, "uh": 2, "you know": 1}."""
    cleaned = [_clean(word.word) for word in words]
    counts: Counter[str] = Counter()
    index = 0
    while index < len(cleaned):
        phrase = _phrase_at(cleaned, index)
        if phrase:
            counts[" ".join(phrase)] += 1
            index += len(phrase)
            continue
        if FILLER_SOUND.match(cleaned[index]):
            counts[cleaned[index]] += 1
        index += 1
    return FillerCount(total=sum(counts.values()), counts=dict(counts))
