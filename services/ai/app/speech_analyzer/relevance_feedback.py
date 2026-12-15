"""The "Staying on topic" feedback card: the off-topic line of the report.

Shape as in apps/web/src/lib/types.ts: FeedbackPoint {title, tone: "good" | "work", text}.
"""

from dataclasses import dataclass

from app.core.relevance import RelevanceResult

from .relevance_score import RelevanceScore

GOOD_FROM_SCORE = 62  # the score of band 7 in scoring_settings.yaml
EXAMPLES = 2  # how many off-topic sentences are quoted


@dataclass
class RelevanceFeedback:
    title: str = "Staying on topic"
    tone: str = "work"  # "good" | "work"
    text: str = ""


def build_relevance_feedback(result: RelevanceResult, score: RelevanceScore) -> RelevanceFeedback:
    if result.sentence_count == 0:
        return RelevanceFeedback(text="Say a few full sentences so we can check that you stay on the question.")

    if not result.off_topic_sentences:
        return RelevanceFeedback(tone="good", text="Every part of your answer stayed on the topic. Well done.")

    examples = " and ".join(f"“{s.strip().rstrip('.!?')}”" for s in result.off_topic_sentences[:EXAMPLES])
    drift = (
        "These lines did not match the question"
        if score.score >= GOOD_FROM_SCORE
        else ("Much of your answer did not match the question, for example")
    )
    text = f"{drift}: {examples}. Start each answer with a direct reply, then add details about the same topic."
    return RelevanceFeedback(tone="good" if score.score >= GOOD_FROM_SCORE else "work", text=text)
