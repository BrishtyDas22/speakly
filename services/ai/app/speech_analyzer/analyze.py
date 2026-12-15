"""Turn one transcript into the report the web app shows (the shape of `Report` in apps/web/src/lib/types.ts).

Measured today: grammar, vocabulary and relevance, with the plain fluency counts of core/fluency.py.
NOT estimated yet: the fluency and pronunciation scores, tune, politeness and confidence. They are `null`
(never a made-up number), and the overall IELTS, TOEFL and CEFR level stay `null` until fluency and pronunciation
are measured. `notEstimated` lists them, so the web app can say "Not estimated yet". When a part is built, its
score replaces the `None` here and everything that needs it shows up by itself.
"""

from dataclasses import asdict
from typing import Any

from app.core.fluency import count_fillers, count_linkers, speaking_rate_wpm
from app.core.grammar import check_grammar
from app.core.relevance import measure_relevance
from app.core.transcribe import Transcript
from app.core.vocabulary import analyze_vocabulary

from .grammar_band import grammar_band
from .grammar_feedback import build_grammar_feedback
from .overall import Criteria, build_overall
from .overall_feedback import build_best_strength_feedback, build_overall_feedback
from .relevance_feedback import build_relevance_feedback
from .relevance_score import relevance_score
from .vocabulary_band import vocabulary_band
from .vocabulary_feedback import build_vocabulary_feedback

NOT_ESTIMATED = ["fluency", "pronunciation", "tune", "politeness", "confidence"]
NOT_ESTIMATED_REASON = "Not estimated yet."
PAUSE_SECONDS = 0.7  # a gap between two words longer than this is a long pause (as in the web FluencyStats)


def _percent(band: float) -> int:
    return round(band / 9 * 100)


def _fluency_stats(transcript: Transcript) -> dict[str, Any]:
    """The plain counts the report shows. Scores for fluency come later; these are only counts."""
    words = transcript.words
    pauses = sum(1 for a, b in zip(words, words[1:], strict=False) if b.start - a.end > PAUSE_SECONDS)
    return {
        "wpm": round(speaking_rate_wpm(words)),
        "longPauses": pauses,
        "fillers": count_fillers(words).total,
        "linkers": sorted(count_linkers(words).strong),
    }


def analyze_answer(transcript: Transcript, topic: str, description: str, questions: list[str]) -> dict[str, Any]:
    """Measure the transcript and build the report. Raises GrammarUnavailable when LanguageTool is down."""
    text = transcript.text

    grammar = check_grammar(text)
    gra = grammar_band(grammar)
    gra_feedback = build_grammar_feedback(grammar, gra.band)

    vocab = analyze_vocabulary(text)
    lr = vocabulary_band(vocab)
    lr_feedback = build_vocabulary_feedback(vocab, lr.band)

    relevance = measure_relevance(text, [topic, description, *questions])
    topic_score = relevance_score(relevance)
    topic_feedback = build_relevance_feedback(relevance, topic_score)

    # fluency and pronunciation are None until those parts are built
    criteria = Criteria(fluency=None, lexical=lr.band, grammar=gra.band, pronunciation=None)
    overall = build_overall(criteria, topic_score.band)

    def not_estimated() -> dict[str, Any]:
        return {"score": None, "reason": NOT_ESTIMATED_REASON}

    skills = {
        "tune": not_estimated(),
        "fluency": not_estimated(),
        "relevance": {"score": topic_score.score, "reason": topic_score.reason},
        "pronunciation": not_estimated(),
        "grammar": {"score": _percent(gra.band), "reason": gra_feedback.text.split(". ")[0] + "."},
        "vocabulary": {"score": _percent(lr.band), "reason": lr_feedback.text.split(". ")[0] + "."},
        "politeness": not_estimated(),
        "confidence": not_estimated(),
    }

    strongest = build_best_strength_feedback(criteria)
    feedback = [build_overall_feedback(overall, criteria), gra_feedback, lr_feedback, topic_feedback]
    if strongest:
        feedback.append(strongest)

    return {
        "ielts": overall.ielts,
        "toefl": overall.toefl,
        "level": overall.level,
        "criteria": asdict(criteria),
        "skills": skills,
        "toeflDetail": {
            "delivery": overall.toefl_detail.delivery,
            "languageUse": overall.toefl_detail.language_use,
            "topicDevelopment": overall.toefl_detail.topic_development,
        },
        "cefrDetail": asdict(overall.cefr_detail),
        "fixes": {
            "pronunciation": [],
            "grammar": [{"said": f.said, "correct": f.correct, "why": f.why} for f in gra_feedback.fixes or []],
            "vocabulary": [asdict(f) for f in lr_feedback.fixes],
            "fluency": _fluency_stats(transcript),
        },
        "feedback": [{"title": f.title, "tone": f.tone, "text": f.text} for f in feedback],
        "timedWords": [{"word": w.word, "start": w.start, "end": w.end, "prob": w.prob} for w in transcript.words],
        "transcript": text,
        "durationSec": transcript.duration,
        "notEstimated": NOT_ESTIMATED,
    }
