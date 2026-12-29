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
# Clear markers that the speaker changed their mind (always count).
STRONG_CORRECTION_MARKERS: tuple[tuple[str, ...], ...] = (
    ("no", "wait"),
    ("or", "rather"),
    ("let", "me", "rephrase"),
    ("scratch", "that"),
    ("no", "sorry"),
    ("sorry",),
    ("what", "i", "meant"),
    ("i", "meant"),
    ("let", "me", "say"),
    ("or", "maybe"),
    ("i", "mean", "to", "say"),
)
# "sorry" at the very start of an answer is politeness, not a correction.
SORRY_MIN_WORDS_BEFORE = 3
# Weak markers: only count when the sentence around them overlaps,
# because "I mean" and "actually" are often just filler words.
OVERLAP_MARKERS: tuple[tuple[str, ...], ...] = (
    ("i", "mean"),
    ("actually",),
)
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

# Pause rules (seconds).
PAUSE_MIN_GAP = 0.5  # a gap this long or longer is a pause
PAUSE_LONG_GAP = 1.5  # a gap this long or longer is a long pause
STRETCH_MIN_EXTRA = 1.0  # extra duration beyond expected that hides a pause

# Restart rules: "I went to the, I went to the market".
RESTART_MAX_BETWEEN = 3  # at most this many words between the two copies
RESTART_SINGLE_MIN_LEN = 4  # a single repeated word needs at least this many letters
# Words that join two ideas. "I like tea and I like coffee" is not a restart.
COORDINATORS = frozenset({"and", "but", "or", "so", "then", "because"})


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


@dataclass
class PauseStats:
    total: int  # pauses of 0.5 s or more
    long_total: int  # pauses of 1.5 s or more
    total_sec: float
    longest: float
    per_minute: float
    examples: list[dict]  # [{"after": "called", "sec": 1.8}, ...] first 5
    all: list[dict]  # [{"at": 2.5, "after": "called", "sec": 1.8}, ...] every pause, by time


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


def measure_pauses(
    words: Sequence[Word],
    min_gap: float = PAUSE_MIN_GAP,
    long_gap: float = PAUSE_LONG_GAP,
) -> PauseStats:
    """Measure pauses: gaps between words, and hidden pauses inside stretched words.

    Whisper timestamps show a pause in two ways:
    1. a long gap between two words (e.g. 3.7 s);
    2. a word that is stretched (e.g. "and" 27.16 to 29.88 = 2.7 s).
    Both are measured. For a stretched word only the extra time counts.
    """
    pauses: list[dict] = []
    for index, word in enumerate(words):
        label = _clean(word.word)
        # 1) gap between this word and the next one
        if index + 1 < len(words):
            gap = words[index + 1].start - word.end
            if gap >= min_gap:
                pauses.append({"at": word.end, "after": label, "sec": gap})
        # 2) stretched word: expected duration = 0.3 + 0.06 * letters
        duration = word.end - word.start
        expected = 0.3 + 0.06 * len(label)
        extra = duration - expected
        if extra >= STRETCH_MIN_EXTRA:
            pauses.append({"at": word.start + expected, "after": label, "sec": extra})

    pauses.sort(key=lambda p: p["at"])
    rounded = [{"at": round(p["at"], 2), "after": p["after"], "sec": round(p["sec"], 1)} for p in pauses]
    span = (words[-1].end - words[0].start) if len(words) > 1 else 0.0
    return PauseStats(
        total=len(pauses),
        long_total=sum(1 for p in pauses if p["sec"] >= long_gap),
        total_sec=round(sum(p["sec"] for p in pauses), 1),
        longest=round(max((p["sec"] for p in pauses), default=0.0), 1),
        per_minute=round(len(pauses) / (span / 60), 1) if span > 0 else 0.0,
        examples=[{"after": p["after"], "sec": p["sec"]} for p in rounded[:5]],
        all=rounded,
    )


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


def find_filler_times(words: Sequence[Word]) -> list[dict]:
    """Where each filler was said: [{"word": "umm", "at": 3.2}, ...].

    Uses the same rules as count_fillers, so both always agree.
    """
    cleaned = [_clean(word.word) for word in words]
    found: list[dict] = []
    index = 0
    while index < len(cleaned):
        phrase = _phrase_at(cleaned, index)
        if phrase:
            previous = cleaned[index - 1] if index > 0 else ""
            if previous not in YOU_KNOW_QUESTION_WORDS:
                found.append({"word": " ".join(phrase), "at": words[index].start})
            index += len(phrase)
            continue
        if FILLER_SOUND.match(cleaned[index]):
            found.append({"word": cleaned[index], "at": words[index].start})
        index += 1
    return found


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


def _find_restart(tokens: list[str], index: int) -> tuple[int, int] | None:
    """A restart starting at `index`: (block_size, start_of_second_copy).

    A restart is a block of 1-3 words that comes again after 1-3 other words:
    "I went to the, I went to the market". Immediate repeats are handled
    elsewhere. Blocks made only of function words ("in the") are ignored, and so
    are blocks joined by "and/but/or" ("I like tea and I like coffee").
    """
    for size in (3, 2, 1):
        block = tokens[index : index + size]
        if len(block) < size:
            continue
        if all(token in STOPWORDS for token in block):
            continue
        if size == 1 and len(block[0]) < RESTART_SINGLE_MIN_LEN:
            continue
        for between in range(1, RESTART_MAX_BETWEEN + 1):
            second = index + size + between
            if tokens[second : second + size] != block:
                continue
            middle = tokens[index + size : second]
            if any(token in COORDINATORS for token in middle):
                continue
            return size, second
    return None


def _spoken(words: Sequence[Word]) -> list[tuple[str, int]]:
    """(cleaned token, index in `words`) for every word that is not empty or a filler sound."""
    pairs = ((_clean(word.word), position) for position, word in enumerate(words))
    return [(token, position) for token, position in pairs if token and not FILLER_SOUND.match(token)]


def count_repetitions(words: Sequence[Word]) -> RepetitionCount:
    """Count repeats: "its a, its a", "and, and", and restarts like "I went to the, I went to the market".

    Each extra copy of an immediate repeat counts once ("no no no" = 2). A
    restart (the same 1-3 words again after a few other words) counts once.
    Filler sounds are removed first (they are counted as fillers), so
    "I have, uh, I have" is a repeat.
    """
    found = find_repetitions(words)
    return RepetitionCount(total=sum(r["extra"] for r in found), examples=[r["phrase"] for r in found])


def find_repetitions(words: Sequence[Word]) -> list[dict]:
    """Each repeat: [{"phrase": "i went", "extra": 1, "at": 3.2}], in spoken order."""
    spoken = _spoken(words)
    tokens = [token for token, _ in spoken]
    repeats: list[dict] = []

    def add(index: int, block: list[str], extra: int) -> None:
        repeats.append({"phrase": " ".join(block), "extra": extra, "at": words[spoken[index][1]].start})

    index = 0
    while index < len(tokens):
        found = _best_repeat(tokens, index)
        if found is not None:
            copies, end, block = found
            if tuple(block) not in ALLOWED_REPEATS:
                add(index, block, copies - 1)
            index = end
            continue
        restart = _find_restart(tokens, index)
        if restart is not None:
            size, second = restart
            add(index, tokens[index : index + size], 1)
            index = second  # carry on from the second copy, so nothing is counted twice
            continue
        index += 1
    return repeats


def _overlaps(tokens: list[str], marker_start: int, marker_len: int) -> bool:
    """Do the words around a weak marker ("I mean", "actually") share a content word?"""
    before = {token for token in tokens[max(0, marker_start - 3) : marker_start] if token not in STOPWORDS}
    after = {
        token for token in tokens[marker_start + marker_len : marker_start + marker_len + 3] if token not in STOPWORDS
    }
    return bool(before & after)


def _match_marker(tokens: list[str], index: int) -> tuple[tuple[str, ...], bool] | None:
    """Marker starting at `index`, if any: (marker, is_strong)."""
    for marker in STRONG_CORRECTION_MARKERS:
        if marker == ("sorry",) and index < SORRY_MIN_WORDS_BEFORE:
            continue
        if tuple(tokens[index : index + len(marker)]) == marker:
            return marker, True
    for marker in OVERLAP_MARKERS:
        if tuple(tokens[index : index + len(marker)]) == marker:
            return marker, False
    return None


def count_self_corrections(words: Sequence[Word]) -> SelfCorrectionCount:
    """Count self-corrections, where the speaker changed their mind mid-sentence.

    Strong markers ("no wait", "or rather", "scratch that", "sorry"...) always count.
    The weak markers "I mean" and "actually" only count when the words around
    them overlap, because they are often just filler ("I mean, there are many...").

    Markers that follow each other directly count as one correction: "no wait,
    or rather" is one change of mind said with two markers. A chain is judged
    as a whole, so a chain that holds any strong marker counts even without
    overlap ("I mean, no wait").

    This count is approximate and a lower bound: corrections without a marker
    are missed, and Whisper may clean some markers away before we see them.
    """
    found = find_self_corrections(words)
    return SelfCorrectionCount(total=len(found), examples=[c["marker"] for c in found])


def find_self_corrections(words: Sequence[Word]) -> list[dict]:
    """Each correction: [{"marker": "no wait", "at": 3.2, "context": "on monday no wait on friday"}]."""
    spoken = _spoken(words)
    tokens = [token for token, _ in spoken]
    corrections: list[dict] = []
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
            first = spoken[max(0, index - 4)][1]
            last = spoken[min(len(spoken), end + 4) - 1][1]
            corrections.append(
                {
                    "marker": " ".join(" ".join(marker) for marker in chain),
                    "at": words[spoken[index][1]].start,
                    "context": " ".join(word.word for word in words[first : last + 1]),
                }
            )
        index = end
    return corrections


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
