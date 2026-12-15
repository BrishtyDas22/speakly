"""The "Vocabulary" feedback card and the vocabulary part of "What to fix".

The shape follows the report the web app already shows (apps/web/src/lib/types.ts):
  - FeedbackPoint {title, tone: "good" | "work", text}
  - VocabFix {word, count, better[]}
"""

from dataclasses import dataclass, field

from app.core.vocabulary import VocabularyResult

from .overused_words import OverusedWord, find_overused

GOOD_FROM_BAND = 6.5  # same line the web mock uses: LR 6.5 and above is shown as a strength
PRAISE_WORDS = 2  # how many good words are named in the text
MIN_PRAISE_LENGTH = 5  # short words (hand, plan) are not worth naming


@dataclass
class VocabFix:
    word: str
    count: int
    better: list[str]


@dataclass
class VocabularyFeedback:
    title: str = "Vocabulary"
    tone: str = "work"  # "good" | "work"
    text: str = ""
    fixes: list[VocabFix] = field(default_factory=list)


def _quote(word: str) -> str:
    return f"“{word}”"


def _quoted_list(words: list[str], joiner: str) -> str:
    return f" {joiner} ".join(_quote(w) for w in words)


def praise_words(result: VocabularyResult) -> list[str]:
    """Words worth praising: B2+ words first, then less common ones. Names and very short words are skipped."""
    seen: list[str] = []
    for word in [*result.advanced_words, *result.rare_words]:
        if len(word) >= MIN_PRAISE_LENGTH and word not in seen:
            seen.append(word)
    return seen[:PRAISE_WORDS]


def build_vocabulary_feedback(
    result: VocabularyResult, band: float, overused: list[OverusedWord] | None = None
) -> VocabularyFeedback:
    """The card text and fixes. `overused` is only for tests; normally it is worked out from the transcript."""
    if result.word_count == 0:
        return VocabularyFeedback(tone="work", text="We could not hear enough words to judge your vocabulary.")

    found = overused if overused is not None else find_overused(result.word_counts)
    good = praise_words(result)

    if good:
        praise = f"Good word choices such as {_quoted_list(good, 'and')} helped your score. "
    else:
        praise = "You used clear, everyday words. "

    if found:
        top = found[0]
        advice = (
            f"You used {_quote(top.word)} {top.count} times — try {_quoted_list(top.better[:2], 'or')} "
            "to show more range."
        )
    else:
        advice = "Add one or two less common words or phrases to each answer to show more range."

    return VocabularyFeedback(
        tone="good" if band >= GOOD_FROM_BAND else "work",
        text=praise + advice,
        fixes=[VocabFix(w.word, w.count, w.better) for w in found],
    )
