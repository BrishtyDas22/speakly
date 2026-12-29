"""What exactly the speaker did: the words behind the fluency counts. Rule-based, no model."""

from collections.abc import Sequence

from app.core.fluency import (
    PAUSE_LONG_GAP,
    PauseStats,
    find_filler_times,
    find_repetitions,
    find_self_corrections,
)
from app.core.transcribe import Word

CONTEXT_WORDS = 3  # words shown before and after a long pause


def group_repetitions(repeats: list[dict]) -> list[dict]:
    """[{"phrase": "the", "times": 4, "at": [2.0, 9.5]}]: `times` counts every time it was said in the repeats."""
    groups: dict[str, dict] = {}
    for repeat in repeats:
        group = groups.setdefault(repeat["phrase"], {"phrase": repeat["phrase"], "times": 0, "at": []})
        group["times"] += repeat["extra"] + 1
        group["at"].append(round(repeat["at"], 2))
    return sorted(groups.values(), key=lambda g: (-g["times"], g["at"][0]))


def group_fillers(found: list[dict]) -> list[dict]:
    """[{"word": "umm", "times": 2, "at": [1.0, 4.2]}], most used first."""
    groups: dict[str, dict] = {}
    for filler in found:
        group = groups.setdefault(filler["word"], {"word": filler["word"], "times": 0, "at": []})
        group["times"] += 1
        group["at"].append(round(filler["at"], 2))
    return sorted(groups.values(), key=lambda g: (-g["times"], g["at"][0]))


def long_pause_places(words: Sequence[Word], pauses: PauseStats) -> list[dict]:
    """[{"at": 12.5, "sec": 2.1, "before": "i went to", "after": "the big market"}]."""
    places = []
    for pause in pauses.all:
        if pause["sec"] < PAUSE_LONG_GAP:
            continue
        # `at` is rounded, so allow a small error when splitting the words.
        split = sum(1 for word in words if word.start <= pause["at"] + 0.01)
        places.append(
            {
                "at": pause["at"],
                "sec": pause["sec"],
                "before": " ".join(word.word for word in words[max(0, split - CONTEXT_WORDS) : split]),
                "after": " ".join(word.word for word in words[split : split + CONTEXT_WORDS]),
            }
        )
    return places


def build_details(words: Sequence[Word], pauses: PauseStats) -> dict:
    return {
        "repetitions": group_repetitions(find_repetitions(words)),
        "fillers": group_fillers(find_filler_times(words)),
        "selfCorrections": find_self_corrections(words),
        "longPauses": long_pause_places(words, pauses),
    }
