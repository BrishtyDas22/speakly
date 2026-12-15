"""Vocabulary measures of a spoken answer.

What is measured, from the words of the transcript:
  - the share of words that are B2 or higher (CEFR levels from app/core/data/cefr_words.tsv)
  - the less common words that were used (wordfreq: how often a word appears in everyday English)
  - how varied the words are (Guiraud's index: different words divided by the square root of all words)
  - how many times each word was used, so a caller can spot words that are used too often

Names (a capital letter in the middle of a sentence) and fillers (um, uh) are left out. These are measures
only. What they mean for a band, and which words are "overused", is decided by the Speech Analyzer.
"""

import re
from collections import Counter
from dataclasses import dataclass, field
from functools import lru_cache
from math import sqrt
from pathlib import Path

from wordfreq import zipf_frequency

WORDS_FILE = Path(__file__).with_name("data") / "cefr_words.tsv"
LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
ADVANCED_LEVELS = frozenset({"B2", "C1", "C2"})

# A word is "less common" below this value of wordfreq's Zipf scale (3 = once in a million words).
# A first guess, to be checked in calibration.
RARE_BELOW_ZIPF = 3.4
MIN_RARE_LENGTH = 4

FILLERS = frozenset({"um", "umm", "uh", "uhm", "er", "erm", "hmm", "mm", "mhm"})
IRREGULAR_CONTRACTIONS = {"can't": "can", "won't": "will", "shan't": "shall", "ain't": "be"}

# Forms that do not follow the -s / -ed / -ing rules. Only the most common ones; a form missing here just has no
# level and is left out of the B2+ share.
IRREGULAR_FORMS = {
    "children": "child", "men": "man", "women": "woman", "feet": "foot", "teeth": "tooth", "mice": "mouse",
    "am": "be", "is": "be", "are": "be", "was": "be", "were": "be", "been": "be",
    "had": "have", "has": "have", "did": "do", "done": "do", "does": "do",
    "went": "go", "gone": "go", "saw": "see", "seen": "see", "took": "take", "taken": "take",
    "made": "make", "said": "say", "came": "come", "got": "get", "gave": "give", "given": "give",
    "knew": "know", "known": "know", "thought": "think", "told": "tell", "felt": "feel",
    "found": "find", "left": "leave", "kept": "keep", "bought": "buy", "brought": "bring",
    "ate": "eat", "eaten": "eat", "spoke": "speak", "spoken": "speak", "wrote": "write",
    "written": "write", "began": "begin", "begun": "begin", "ran": "run", "sat": "sit",
    "better": "good", "best": "good", "worse": "bad", "worst": "bad",
}  # fmt: skip

_WORD = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)*")


@dataclass
class VocabularyResult:
    word_count: int = 0  # words counted (names and fillers are left out)
    unique_count: int = 0  # different words
    known_count: int = 0  # words that have a level in the CEFR list
    b2_plus_pct: float = 0.0  # share of the known words that are B2 or higher, 0-100
    level_counts: dict[str, int] = field(default_factory=dict)  # known words per level
    advanced_words: list[str] = field(default_factory=list)  # different B2+ words, in order of first use
    rare_words: list[str] = field(default_factory=list)  # different less common words, in order of first use
    variety: float = 0.0  # Guiraud's index, usually between 3 and 10 for speech
    word_counts: dict[str, int] = field(default_factory=dict)  # times each word was used


@lru_cache(maxsize=1)
def cefr_levels() -> dict[str, str]:
    """word -> CEFR level, read once."""
    levels: dict[str, str] = {}
    with WORDS_FILE.open(encoding="utf-8") as f:
        for line in f:
            word, _, level = line.rstrip("\n").partition("\t")
            if word and level:
                levels[word] = level
    return levels


def _base(word: str) -> str:
    """'don't' -> 'do', "it's" -> 'it', "I'm" -> 'i'."""
    word = word.lower()
    if "'" not in word:
        return word
    if word in IRREGULAR_CONTRACTIONS:
        return IRREGULAR_CONTRACTIONS[word]
    if word.endswith("n't"):
        return word[:-3]
    return word.split("'")[0]


def words_of(text: str) -> list[str]:
    """The words to measure, lowercase, in order. Fillers and names are left out."""
    words: list[str] = []
    for match in _WORD.finditer(text):
        word = match.group()
        before = text[: match.start()].rstrip()
        starts_sentence = not before or before[-1] in ".!?"
        # A capital letter inside a sentence marks a name (Dhaka, Rahim). "I" is not a name.
        if word[0].isupper() and not starts_sentence and not (word == "I" or word.startswith("I'")):
            continue
        base = _base(word)
        if base and base not in FILLERS:
            words.append(base)
    return words


def _forms(word: str):
    """The word, then the plain forms it may come from (goes -> go, stopped -> stop, studies -> study)."""
    yield word
    if word in IRREGULAR_FORMS:
        yield IRREGULAR_FORMS[word]
    if word.endswith("ies") and len(word) > 4:
        yield word[:-3] + "y"
    if word.endswith("ied") and len(word) > 4:
        yield word[:-3] + "y"
    if word.endswith("iest") and len(word) > 5:
        yield word[:-4] + "y"
    if word.endswith("ier") and len(word) > 4:
        yield word[:-3] + "y"
    for suffix in ("es", "s", "ed", "ing", "er", "est", "ly"):
        if word.endswith(suffix) and len(word) - len(suffix) >= 2:
            stem = word[: -len(suffix)]
            yield stem
            if suffix in ("ed", "ing", "er", "est"):
                yield stem + "e"  # liked -> like, making -> make
                if len(stem) >= 3 and stem[-1] == stem[-2]:
                    yield stem[:-1]  # stopped -> stop


def level_of(word: str, levels: dict[str, str] | None = None) -> str | None:
    """The CEFR level of a word, or None when the list does not have it."""
    levels = levels if levels is not None else cefr_levels()
    for form in _forms(word):
        if form in levels:
            return levels[form]
    return None


def analyze_vocabulary(text: str, levels: dict[str, str] | None = None) -> VocabularyResult:
    """Measure the vocabulary of `text`. `levels` is only for tests; normally the CEFR file is used."""
    words = words_of(text)
    if not words:
        return VocabularyResult()

    counts = Counter(words)
    level_counts = Counter({level: 0 for level in LEVELS})
    advanced: list[str] = []
    rare: list[str] = []
    seen: set[str] = set()
    known = 0
    advanced_tokens = 0

    for word in words:
        level = level_of(word, levels)
        if level is not None:
            known += 1
            level_counts[level] += 1
            if level in ADVANCED_LEVELS:
                advanced_tokens += 1
        if word in seen:
            continue
        seen.add(word)
        if level in ADVANCED_LEVELS:
            advanced.append(word)
        if len(word) >= MIN_RARE_LENGTH and zipf_frequency(word, "en") < RARE_BELOW_ZIPF:
            rare.append(word)

    return VocabularyResult(
        word_count=len(words),
        unique_count=len(counts),
        known_count=known,
        b2_plus_pct=round(advanced_tokens * 100 / known, 1) if known else 0.0,
        level_counts=dict(level_counts),
        advanced_words=advanced,
        rare_words=rare,
        variety=round(len(counts) / sqrt(len(words)), 2),
        word_counts=dict(counts),
    )
