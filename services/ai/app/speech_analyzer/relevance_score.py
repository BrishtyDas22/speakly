"""The relevance score of an answer: how well it stays on the topic.

Two measures from core/relevance.py are mixed into a score from 0 to 100, which the report shows as the
"Relevance" skill. The same score becomes an IELTS-scale band (4-9) for the TOEFL "Topic Development" area.
"""

from dataclasses import dataclass
from typing import Any

from app.core.relevance import RelevanceResult

from .scoring import FLOOR_BAND, band_for, load_settings


@dataclass
class RelevanceScore:
    score: int  # 0-100, the "Relevance" skill
    band: float  # IELTS-scale band 4-9, for TOEFL Topic Development
    reason: str  # one short line for the skill card


def _reason(result: RelevanceResult, score: int) -> str:
    if result.sentence_count == 0:
        return "There were too few full sentences to judge whether you stayed on topic."
    if score >= 75:
        return "Almost everything you said answered the question."
    if score >= 50:
        return "Most of your answer stayed on the topic, with a few lines that drifted."
    return "Much of your answer was not about the topic or the questions."


def relevance_score(result: RelevanceResult, settings: dict[str, Any] | None = None) -> RelevanceScore:
    """Work out the score. `settings` is only for tests; normally the yaml file is read."""
    rules = (settings or load_settings())["relevance"]
    if result.sentence_count == 0:
        return RelevanceScore(score=0, band=FLOOR_BAND, reason=_reason(result, 0))

    span = rules["similarity_full"] - rules["similarity_zero"]
    stretched = (result.mean_similarity - rules["similarity_zero"]) / span * 100
    stretched = min(100.0, max(0.0, stretched))
    weight = rules["on_topic_weight"]
    score = round(weight * result.on_topic_pct + (1 - weight) * stretched)
    return RelevanceScore(score=score, band=float(band_for(score, rules["score"])), reason=_reason(result, score))
