"""The "Grammar" feedback card.

The shape follows the report the web app already shows (apps/web/src/lib/types.ts):
FeedbackPoint {title, tone: "good" | "work", text}. The "What to fix" list itself comes from grammar_why.build_fixes.
"""

from collections import Counter
from dataclasses import dataclass

from app.core.grammar import GrammarResult

from .grammar_why import GrammarFix, build_fixes

GOOD_FROM_BAND = 6.5  # GRA 6.5 and above is shown as a strength (same line as Vocabulary)
RANGE_TIP_BELOW = 3  # fewer kinds of linking words than this -> suggest more


@dataclass
class GrammarFeedback:
    title: str = "Grammar"
    tone: str = "work"  # "good" | "work"
    text: str = ""
    fixes: list[GrammarFix] | None = None


def _quote(text: str) -> str:
    return f"“{text.strip()}”"


def _plural(n: int, word: str) -> str:
    return f"{n} {word}{'' if n == 1 else 's'}"


def _main_fix(result: GrammarResult, fixes: list[GrammarFix]) -> GrammarFix:
    """The habit to show first: the rule that went wrong most often (the earliest one when it is a tie)."""
    counts = Counter(e.rule_id for e in result.errors)
    return max(fixes, key=lambda f: (counts[f.rule_id], -fixes.index(f)))


def build_grammar_feedback(result: GrammarResult, band: float) -> GrammarFeedback:
    """The card text and the "What to fix" list for the grammar of one answer."""
    if result.word_count == 0:
        return GrammarFeedback(text="We could not hear enough words to judge your grammar.", fixes=[])

    fixes = build_fixes(result.errors)
    tone = "good" if band >= GOOD_FROM_BAND else "work"

    if not fixes:
        text = "We found no grammar mistakes in your answer. "
    else:
        main = _main_fix(result, fixes)
        text = (
            f"You made {_plural(len(result.errors), 'grammar mistake')}. "
            f"For example, you said {_quote(main.said)} — the correct form is {_quote(main.correct)}. "
            f"{main.why} Fix this pattern first because it comes up again and again in speaking."
        )

    if len(result.complex_signs) < RANGE_TIP_BELOW:
        text += (
            " Try longer sentences with linking words like “because”, “although” or “which” to show more range."
            if fixes
            else "Try longer sentences with linking words like “because”, “although” or “which” to show more range."
        )

    return GrammarFeedback(tone=tone, text=text.strip(), fixes=fixes)
