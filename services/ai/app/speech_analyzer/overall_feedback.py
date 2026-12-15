"""The "Overall" and "Your strongest area" feedback cards.

Shape as in apps/web/src/lib/types.ts: FeedbackPoint {title, tone: "good" | "work", text}.
"""

from collections.abc import Sequence
from dataclasses import dataclass

from .overall import CRITERIA_LABELS, Criteria, Overall

NOT_MEASURED_NAMES = {"fluency": "fluency", "pronunciation": "pronunciation"}


@dataclass
class FeedbackPoint:
    title: str
    tone: str  # "good" | "work"
    text: str


def _best_and_worst(
    criteria: Criteria, only: Sequence[str] | None = None
) -> tuple[tuple[str, float], tuple[str, float]] | None:
    """(name, band) of the best and the weakest MEASURED criterion. A tie goes to the earlier one in CRITERIA.

    `only` limits the choice to those criteria: a criterion that only has a fixed stand-in value must not be named
    as the best or the weakest area.
    """
    entries = [(n, v) for n, v in criteria.measured().items() if only is None or n in only]
    if not entries:
        return None
    return max(entries, key=lambda e: e[1]), min(entries, key=lambda e: e[1])


def _missing(criteria: Criteria) -> str:
    names = [label for name, label in NOT_MEASURED_NAMES.items() if getattr(criteria, name) is None]
    return " and ".join(names)


def build_overall_feedback(overall: Overall, criteria: Criteria, only: Sequence[str] | None = None) -> FeedbackPoint:
    pair = _best_and_worst(criteria, only)
    if overall.ielts is None or overall.toefl is None or pair is None:
        missing = _missing(criteria)
        reason = f" because {missing} {'is' if ' and ' not in missing else 'are'} not measured yet" if missing else ""
        return FeedbackPoint(
            title="Overall",
            tone="work",
            text=f"Your overall IELTS, TOEFL and CEFR level are not estimated yet{reason}. "
            "The scores below are the parts we can measure now.",
        )
    return FeedbackPoint(
        title="Overall",
        tone="good",
        text=(
            f"Your estimated level is {overall.level} (IELTS {overall.ielts:.1f}, TOEFL {overall.toefl:.1f}). "
            f"Your quickest gains will come from {CRITERIA_LABELS[pair[1][0]].lower()}."
        ),
    )


def build_best_strength_feedback(criteria: Criteria, only: Sequence[str] | None = None) -> FeedbackPoint | None:
    """None when nothing is measured. With only some criteria measured, it says so."""
    pair = _best_and_worst(criteria, only)
    if pair is None:
        return None
    best, worst = pair
    if best[1] == worst[1]:
        text = f"Your measured scores are even ({best[1]:.1f} each). Work on all of them together to move up."
    else:
        text = (
            f"{CRITERIA_LABELS[best[0]]} was your best measured score ({best[1]:.1f}). "
            f"Keep this up while you work on {CRITERIA_LABELS[worst[0]].lower()} ({worst[1]:.1f})."
        )
    return FeedbackPoint(title="Your strongest area", tone="good", text=text)
