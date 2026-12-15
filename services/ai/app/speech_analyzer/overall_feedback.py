"""The "Overall" and "Your strongest area" feedback cards.

Shape as in apps/web/src/lib/types.ts: FeedbackPoint {title, tone: "good" | "work", text}.
"""

from dataclasses import dataclass

from .overall import CRITERIA, CRITERIA_LABELS, Criteria, Overall


@dataclass
class FeedbackPoint:
    title: str
    tone: str  # "good" | "work"
    text: str


def _best_and_worst(criteria: Criteria) -> tuple[tuple[str, float], tuple[str, float]]:
    """(name, band) of the best and the weakest criterion. A tie goes to the earlier one in CRITERIA."""
    entries = [(name, getattr(criteria, name)) for name in CRITERIA]
    best = max(entries, key=lambda e: e[1])
    worst = min(entries, key=lambda e: e[1])
    return best, worst


def build_overall_feedback(overall: Overall, criteria: Criteria) -> FeedbackPoint:
    _, worst = _best_and_worst(criteria)
    return FeedbackPoint(
        title="Overall",
        tone="good",
        text=(
            f"Your estimated level is {overall.level} (IELTS {overall.ielts:.1f}, TOEFL {overall.toefl:.1f}). "
            f"Your quickest gains will come from {CRITERIA_LABELS[worst[0]].lower()}."
        ),
    )


def build_best_strength_feedback(criteria: Criteria) -> FeedbackPoint:
    best, worst = _best_and_worst(criteria)
    if best[1] == worst[1]:
        text = f"Your four scores are even ({best[1]:.1f} each). Work on all of them together to move up."
    else:
        text = (
            f"{CRITERIA_LABELS[best[0]]} was your best score ({best[1]:.1f}). "
            f"Keep this up while you work on {CRITERIA_LABELS[worst[0]].lower()} ({worst[1]:.1f})."
        )
    return FeedbackPoint(title="Your strongest area", tone="good", text=text)
