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
    fluency: float
    lexical: float
    grammar: float
    pronunciation: float


@dataclass
class ToeflDetail:
    delivery: float  # 1-6
    language_use: float
    topic_development: float


@dataclass
class CefrDetail:
    range: str
    accuracy: str
    fluency: str
    coherence: str
    phonology: str


@dataclass
class Overall:
    ielts: float
    toefl: float
    level: str
    toefl_detail: ToeflDetail
    cefr_detail: CefrDetail


def build_overall(criteria: Criteria, topic_band: float) -> Overall:
    """`topic_band` is the IELTS-scale band of the relevance score (see relevance_score.py)."""
    ielts = clamp_band((criteria.fluency + criteria.lexical + criteria.grammar + criteria.pronunciation) / 4)
    language = (criteria.lexical + criteria.grammar) / 2
    return Overall(
        ielts=ielts,
        toefl=ielts_to_toefl(ielts),
        level=ielts_to_cefr(ielts),
        toefl_detail=ToeflDetail(
            delivery=ielts_to_toefl(clamp_band((criteria.fluency + criteria.pronunciation) / 2)),
            language_use=ielts_to_toefl(clamp_band(language)),
            topic_development=ielts_to_toefl(clamp_band(topic_band)),
        ),
        cefr_detail=CefrDetail(
            range=ielts_to_cefr(clamp_band(language)),
            accuracy=ielts_to_cefr(criteria.grammar),
            fluency=ielts_to_cefr(criteria.fluency),
            # There is no separate coherence measure: it is how fluently and on-topic the answer flows.
            coherence=ielts_to_cefr(clamp_band((criteria.fluency + topic_band) / 2)),
            phonology=ielts_to_cefr(criteria.pronunciation),
        ),
    )
