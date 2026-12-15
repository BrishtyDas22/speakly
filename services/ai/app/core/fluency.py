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
# Repeats that are normal English, not hesitation: "had had", "that that"...
ALLOWED_REPEATS = frozenset({("had",), ("that",), ("very",), ("bye",)})


@dataclass
class FillerCount:
    total: int
    counts: dict[str, int]


@dataclass
class RepetitionCount:
    total: int
    examples: list[str]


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


def _best_repeat(tokens: list[str], index: int) -> tuple[int, int, list[str]] | None:
    """Longest repeat starting at `index`: (copies, end_index, block).

    Tries blocks of 3, 2 and 1 words and keeps the one that covers the most
    words, so "no no no no" is one block of 3 extras, not two blocks of "no no".
    """
    best = None
    best_removed = 0
    for size in (3, 2, 1):
        block = tokens[index : index + size]
        if len(block) < size:
            continue
        copies = 1
        end = index + size
        while tokens[end : end + size] == block:
            copies += 1
            end += size
        removed = (copies - 1) * size
        if copies > 1 and removed > best_removed:
            best = (copies, end, block)
            best_removed = removed
    return best


def count_repetitions(words: Sequence[Word]) -> RepetitionCount:
    """Count immediate repeats of 1-3 word blocks: "its a, its a", "and, and".

    Each extra copy counts once ("no no no" = 2). Filler sounds are removed
    first (they are counted as fillers), so "I have, uh, I have" is a repeat.
    """
    tokens = [token for token in (_clean(word.word) for word in words) if token and not FILLER_SOUND.match(token)]
    total = 0
    examples: list[str] = []
    index = 0
    while index < len(tokens):
        found = _best_repeat(tokens, index)
        if found is None:
            index += 1
            continue
        copies, end, block = found
        if tuple(block) not in ALLOWED_REPEATS:
            total += copies - 1
            examples.append(" ".join(block))
        index = end
    return RepetitionCount(total=total, examples=examples)
