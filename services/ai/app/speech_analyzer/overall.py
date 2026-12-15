"""The overall result of an answer: IELTS overall band, TOEFL 1-6 and CEFR level, from the four criteria bands.

The tables are the same as in apps/web/src/lib/level.ts (ieltsToCefr, ieltsToToefl). If one changes, change the
other, so a report looks the same wherever it is worked out.
"""

from dataclasses import dataclass

from .scoring import round_half

# (lowest IELTS band, level), as CEFR_THRESHOLDS in level.ts. Below 3.0 is A1 for now (decided in the PRD notes).
CEFR_THRESHOLDS = [("A1", 0.0), ("A2", 3.0), ("B1", 4.0), ("B2", 5.5), ("C1", 7.0), ("C2", 8.5)]

# (lowest IELTS band, TOEFL iBT Speaking on the 1-6 scale from January 2026), as ieltsToToefl in level.ts.
TOEFL_TABLE = [
    (8.0, 6.0),
    (7.5, 5.0),
    (7.0, 4.5),
    (6.5, 4.0),
    (6.0, 3.5),
    (5.5, 3.0),
    (5.0, 2.5),
    (4.5, 2.0),
    (4.0, 1.5),
]

CRITERIA = ("fluency", "lexical", "grammar", "pronunciation")
CRITERIA_LABELS = {
    "fluency": "Fluency & Coherence",
    "lexical": "Lexical Resource",
    "grammar": "Grammatical Range & Accuracy",
    "pronunciation": "Pronunciation",
}


def clamp_band(x: float) -> float:
    """Round to 0.5 and keep between 0 and 9 (roundBand in level.ts)."""
    return max(0.0, min(9.0, round_half(x)))


def ielts_to_cefr(band: float) -> str:
    level = "A1"
    for name, minimum in CEFR_THRESHOLDS:
        if band >= minimum:
            level = name
    return level


def ielts_to_toefl(band: float) -> float:
    for minimum, score in TOEFL_TABLE:
        if band >= minimum:
            return score
    return 1.0


@dataclass
class Criteria:
    """The four IELTS criteria. A criterion that is not measured yet is None: it is shown as "not estimated"."""

    fluency: float | None
    lexical: float | None
    grammar: float | None
    pronunciation: float | None

    def measured(self) -> dict[str, float]:
        return {name: v for name in CRITERIA if (v := getattr(self, name)) is not None}


@dataclass
class ToeflDetail:
    delivery: float | None  # 1-6, None until fluency and pronunciation are measured
    language_use: float | None
    topic_development: float | None


@dataclass
class CefrDetail:
    range: str | None
    accuracy: str | None
    fluency: str | None
    coherence: str | None
    phonology: str | None


@dataclass
class Overall:
    """ielts, toefl and level are None until all four criteria are measured."""

    ielts: float | None
    toefl: float | None
    level: str | None
    toefl_detail: ToeflDetail
    cefr_detail: CefrDetail


def _average(*values: float | None) -> float | None:
    """The average, or None when any of the values is missing."""
    return None if any(v is None for v in values) else sum(values) / len(values)  # type: ignore[arg-type]


def _band(x: float | None) -> float | None:
    return None if x is None else clamp_band(x)


def build_overall(criteria: Criteria, topic_band: float) -> Overall:
    """`topic_band` is the IELTS-scale band of the relevance score (see relevance_score.py).

    Only what can be worked out from measured criteria is given; the rest is None (not estimated).
    """
    c = criteria
    ielts = _band(_average(c.fluency, c.lexical, c.grammar, c.pronunciation))
    language = _band(_average(c.lexical, c.grammar))
    delivery = _band(_average(c.fluency, c.pronunciation))
    coherence = _band(_average(c.fluency, topic_band))
    return Overall(
        ielts=ielts,
        toefl=None if ielts is None else ielts_to_toefl(ielts),
        level=None if ielts is None else ielts_to_cefr(ielts),
        toefl_detail=ToeflDetail(
            delivery=None if delivery is None else ielts_to_toefl(delivery),
            language_use=None if language is None else ielts_to_toefl(language),
            topic_development=ielts_to_toefl(clamp_band(topic_band)),
        ),
        cefr_detail=CefrDetail(
            range=None if language is None else ielts_to_cefr(language),
            accuracy=None if c.grammar is None else ielts_to_cefr(c.grammar),
            fluency=None if c.fluency is None else ielts_to_cefr(c.fluency),
            # There is no separate coherence measure: it is how fluently and on-topic the answer flows.
            coherence=None if coherence is None else ielts_to_cefr(coherence),
            phonology=None if c.pronunciation is None else ielts_to_cefr(c.pronunciation),
        ),
    )
