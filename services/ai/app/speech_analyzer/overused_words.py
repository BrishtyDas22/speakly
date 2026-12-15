"""Words that speakers use too often, and better words to use instead.

The list is written by hand. Each word is a plain, general word that learners lean on (very, good, nice) and the
options are a step up that fit most sentences. A word is only reported when it is used at least MIN_USES times:
saying "good" once is fine, saying it five times is a small vocabulary.
"""

from dataclasses import dataclass

MIN_USES = 3  # a word used fewer times than this is not reported
MAX_REPORTED = 3  # the "What to fix" card shows only the words that matter most

# word -> better options, most useful first
BETTER_WORDS: dict[str, list[str]] = {
    "very": ["really", "extremely", "or a stronger adjective (very good → excellent)"],
    "really": ["truly", "genuinely"],
    "good": ["great", "excellent", "valuable"],
    "bad": ["poor", "unpleasant", "harmful"],
    "nice": ["pleasant", "lovely", "charming"],
    "big": ["huge", "major", "significant"],
    "small": ["tiny", "compact", "minor"],
    "many": ["plenty of", "a large number of", "countless"],
    "happy": ["delighted", "cheerful", "glad"],
    "sad": ["unhappy", "upset", "disappointed"],
    "friendly": ["welcoming", "warm-hearted"],
    "important": ["essential", "vital", "significant"],
    "interesting": ["fascinating", "engaging", "intriguing"],
    "beautiful": ["stunning", "gorgeous", "picturesque"],
    "easy": ["simple", "effortless", "straightforward"],
    "hard": ["challenging", "demanding", "tough"],
    "things": ["a more specific noun"],
    "thing": ["a more specific noun"],
    "stuff": ["a more specific noun"],
}


@dataclass
class OverusedWord:
    word: str
    count: int
    better: list[str]


def find_overused(word_counts: dict[str, int], min_uses: int = MIN_USES) -> list[OverusedWord]:
    """The words from the list that were used at least `min_uses` times, most used first (at most MAX_REPORTED)."""
    found = [
        OverusedWord(word, count, list(BETTER_WORDS[word]))
        for word, count in word_counts.items()
        if word in BETTER_WORDS and count >= min_uses
    ]
    # most used first; the list order breaks ties so the result is always the same
    order = list(BETTER_WORDS)
    found.sort(key=lambda w: (-w.count, order.index(w.word)))
    return found[:MAX_REPORTED]


def overused_count(word_counts: dict[str, int], min_uses: int = MIN_USES) -> int:
    """How many different listed words were overused, for the band. Not cut to MAX_REPORTED."""
    return sum(1 for w, c in word_counts.items() if w in BETTER_WORDS and c >= min_uses)
