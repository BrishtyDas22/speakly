"""Turn one transcript into the report the web app shows (the shape of `Report` in apps/web/src/lib/types.ts).

Real today: grammar, vocabulary, relevance, the overall level, TOEFL / CEFR and their feedback cards.
Not measured yet (a fixed middle value, listed in `placeholders` so nobody mistakes them for real scores):
fluency, pronunciation, tune, politeness, confidence. They are replaced when those parts are built.
"""

from dataclasses import asdict
from typing import Any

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

PLACEHOLDER_BAND = 6.0
PLACEHOLDERS = ["fluency", "pronunciation", "tune", "politeness", "confidence"]
NOT_MEASURED = "Not measured yet."
PAUSE_SECONDS = 0.7  # a gap between two words longer than this is a long pause (as in the web FluencyStats)
FILLERS = {"um", "umm", "uh", "uhm", "er", "erm", "hmm"}


def _percent(band: float) -> int:
    return round(band / 9 * 100)


def _fluency_stats(transcript: Transcript) -> dict[str, Any]:
    """Plain counts from the word timings. Only a stand-in until the fluency part is connected."""
    words = transcript.words
    minutes = transcript.duration / 60
    pauses = sum(1 for a, b in zip(words, words[1:], strict=False) if b.start - a.end > PAUSE_SECONDS)
    fillers = sum(1 for w in words if w.word.strip(" ,.!?").lower() in FILLERS)
    return {
        "wpm": round(len(words) / minutes) if minutes > 0 else 0,
        "longPauses": pauses,
        "fillers": fillers,
        "linkers": [],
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

    criteria = Criteria(fluency=PLACEHOLDER_BAND, lexical=lr.band, grammar=gra.band, pronunciation=PLACEHOLDER_BAND)
    overall = build_overall(criteria, topic_score.band)

    def placeholder() -> dict[str, Any]:
        return {"score": _percent(PLACEHOLDER_BAND), "reason": NOT_MEASURED}

    skills = {
        "tune": placeholder(),
        "fluency": placeholder(),
        "relevance": {"score": topic_score.score, "reason": topic_score.reason},
        "pronunciation": placeholder(),
        "grammar": {"score": _percent(gra.band), "reason": gra_feedback.text.split(". ")[0] + "."},
        "vocabulary": {"score": _percent(lr.band), "reason": lr_feedback.text.split(". ")[0] + "."},
        "politeness": placeholder(),
        "confidence": placeholder(),
    }

    feedback = [
        build_overall_feedback(overall, criteria),
        gra_feedback,
        lr_feedback,
        topic_feedback,
        build_best_strength_feedback(criteria),
    ]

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
        "placeholders": PLACEHOLDERS,
    }
