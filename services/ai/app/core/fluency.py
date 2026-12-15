"""Fluency measures taken from a transcript (no model needed)."""

from collections.abc import Sequence

from app.core.transcribe import Word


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
