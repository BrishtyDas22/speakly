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
# "you know" after one of these words is a real question, not a filler:
# "do you know my friend".
YOU_KNOW_QUESTION_WORDS = frozenset(
    {
        "do",
        "did",
        "does",
        "dont",
        "would",
        "could",
        "should",
        "will",
        "can",
        "if",
    }
)
# Repeats that are normal English, not hesitation: "had had", "that that"...
ALLOWED_REPEATS = frozenset({("had",), ("that",), ("very",), ("bye",)})
# Clear markers that the speaker changed their mind.
SELF_CORRECTION_MARKERS: tuple[tuple[str, ...], ...] = (
    ("no", "wait"),
    ("or", "rather"),
    ("let", "me", "rephrase"),
    ("scratch", "that"),
    ("no", "sorry"),
)
# Weak marker: "I mean" is only a correction when the sentence around it
# overlaps, so it is checked separately.
OVERLAP_MARKERS: tuple[tuple[str, ...], ...] = (("i", "mean"),)
# Function words, dropped when comparing the words around an overlap marker.
STOPWORDS = frozenset(
    {
        "the",
        "a",
        "an",
        "in",
        "on",
        "at",
        "to",
        "of",
        "is",
        "are",
        "was",
        "were",
        "i",
        "he",
        "she",
        "it",
        "we",
        "you",
        "they",
        "and",
        "but",
        "so",
        "that",
        "this",
        "there",
        "my",
        "me",
        "for",
        "with",
        "not",
        "be",
        "have",
        "has",
        "had",
        "do",
        "does",
        "did",
        "as",
        "by",
        "from",
    }
)
# Linkers that clearly connect two ideas: "however", "for example", "as a result".
STRONG_LINKERS: tuple[tuple[str, ...], ...] = (
    ("however",),
    ("therefore",),
    ("moreover",),
    ("furthermore",),
    ("although",),
    ("though",),
    ("because",),
    ("since",),
    ("while",),
    ("whereas",),
    ("instead",),
    ("besides",),
    ("meanwhile",),
    ("finally",),
    ("firstly",),
    ("secondly",),
    ("also",),
    ("for", "example"),
    ("for", "instance"),
    ("in", "addition"),
    ("as", "a", "result"),
    ("on", "the", "other", "hand"),
    ("in", "fact"),
    ("after", "that"),
    ("first", "of", "all"),
    ("in", "conclusion"),
    ("as", "well", "as"),
    ("such", "as"),
)
# Linkers that are often plain words or filler: "and", "but", "so", "then", "or".
WEAK_LINKERS: tuple[tuple[str, ...], ...] = (("and",), ("but",), ("so",), ("then",), ("or",))


@dataclass
class FillerCount:
    total: int
    counts: dict[str, int]


@dataclass
class RepetitionCount:
    total: int
    examples: list[str]


@dataclass
class SelfCorrectionCount:
    total: int
    examples: list[str]


@dataclass
class LinkerCount:
    strong: dict[str, int]
    weak: dict[str, int]
    total_strong: int
    total_weak: int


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
    """Lowercase and drop punctuation: "Umm," -> "umm".

    Digits are kept, so "2001" stays a number and can be compared with
    another number.
    """
    return re.sub(r"[^a-z0-9]", "", word.lower())


def _phrase_at(cleaned: list[str], index: int) -> tuple[str, ...] | None:
    for phrase in FILLER_PHRASES:
        if tuple(cleaned[index : index + len(phrase)]) == phrase:
            return phrase
    return None


def count_fillers(words: Sequence[Word]) -> FillerCount:
    """Count filler sounds and phrases, e.g. {"umm": 3, "uh": 2, "you know": 1}.

    "you know" is not counted when the word before it makes it a question
    ("do you know my friend"). That list is short, so it can still miss
    questions like "what do you know".
    """
    cleaned = [_clean(word.word) for word in words]
    counts: Counter[str] = Counter()
    index = 0
    while index < len(cleaned):
        phrase = _phrase_at(cleaned, index)
        if phrase:
            previous = cleaned[index - 1] if index > 0 else ""
            if previous not in YOU_KNOW_QUESTION_WORDS:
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


def _overlaps(tokens: list[str], marker_start: int, marker_len: int) -> bool:
    """Do the words around an "I mean" marker share a content word?"""
    before = {token for token in tokens[max(0, marker_start - 3) : marker_start] if token not in STOPWORDS}
    after = {
        token for token in tokens[marker_start + marker_len : marker_start + marker_len + 3] if token not in STOPWORDS
    }
    return bool(before & after)


def _match_marker(tokens: list[str], index: int) -> tuple[tuple[str, ...], bool] | None:
    """Marker starting at `index`, if any: (marker, is_strong)."""
    for marker in SELF_CORRECTION_MARKERS:
        if tuple(tokens[index : index + len(marker)]) == marker:
            return marker, True
    for marker in OVERLAP_MARKERS:
        if tuple(tokens[index : index + len(marker)]) == marker:
            return marker, False
    return None


def count_self_corrections(words: Sequence[Word]) -> SelfCorrectionCount:
    """Count self-corrections, where the speaker changed their mind mid-sentence.

    Strong markers ("no wait", "or rather", "scratch that"...) always count.
    The weak marker "I mean" only counts when the words around it overlap,
    because "I mean" is often just a filler ("I mean, there are many...").

    Markers that follow each other directly count as one correction: "no wait,
    or rather" is one change of mind said with two markers. A chain is judged
    as a whole, so a chain that holds any strong marker counts even without
    overlap ("I mean, no wait").

    This count is approximate and a lower bound: corrections without a marker
    are missed, and Whisper may clean some markers away before we see them.
    """
    tokens = [token for token in (_clean(word.word) for word in words) if token and not FILLER_SOUND.match(token)]
    total = 0
    examples: list[str] = []
    index = 0
    while index < len(tokens):
        found = _match_marker(tokens, index)
        if found is None:
            index += 1
            continue
        # Collect the whole chain of markers that follow each other.
        chain = [found[0]]
        has_strong = found[1]
        end = index + len(found[0])
        while True:
            following = _match_marker(tokens, end)
            if following is None:
                break
            chain.append(following[0])
            has_strong = has_strong or following[1]
            end += len(following[0])
        # A chain with any strong marker always counts. A chain of only weak
        # markers needs the words around it to overlap.
        counted = has_strong or _overlaps(tokens, index, len(chain[0]))
        if counted:
            total += 1
            examples.append(" ".join(" ".join(marker) for marker in chain))
        index = end
    return SelfCorrectionCount(total=total, examples=examples)


def _match_linker(tokens: list[str], index: int) -> tuple[tuple[str, ...], bool] | None:
    """Longest linker starting at `index`, if any: (linker, is_strong).

    Strong linkers are tried first, then weak ones. Within each list the
    longest match wins, so "as well as" is one linker, not "as" plus "well".
    """
    best: tuple[tuple[str, ...], bool] | None = None
    for linker in STRONG_LINKERS:
        if tuple(tokens[index : index + len(linker)]) == linker:
            if best is None or len(linker) > len(best[0]):
                best = (linker, True)
    for linker in WEAK_LINKERS:
        if tuple(tokens[index : index + len(linker)]) == linker:
            if best is None or len(linker) > len(best[0]):
                best = (linker, False)
    return best


def count_linkers(words: Sequence[Word]) -> LinkerCount:
    """Count linkers: strong ones like "however" and weak ones like "and".

    Longest match wins, so "for example" is one strong linker, not "for" plus
    "example". An immediate repeat of the same weak linker counts once, so
    "and, and" is one linker, not a repetition counted twice.

    This count is approximate: "so", "and" and "but" are often filler or plain
    words rather than real linkers. Ranking how good a link is done later in
    the band step, not here.
    """
    tokens = [token for token in (_clean(word.word) for word in words) if token and not FILLER_SOUND.match(token)]
    strong: Counter[str] = Counter()
    weak: Counter[str] = Counter()
    index = 0
    while index < len(tokens):
        found = _match_linker(tokens, index)
        if found is None:
            index += 1
            continue
        linker, is_strong = found
        text = " ".join(linker)
        if is_strong:
            strong[text] += 1
            index += len(linker)
            continue
        # Collapse an immediate repeat of the same weak linker: "and, and".
        end = index + len(linker)
        while tuple(tokens[end : end + len(linker)]) == linker:
            end += len(linker)
        weak[text] += 1
        index = end
    return LinkerCount(
        strong=dict(strong),
        weak=dict(weak),
        total_strong=sum(strong.values()),
        total_weak=sum(weak.values()),
    )
