"""The grammar result of one spoken answer: each sentence with its mistakes, the fix, why, and practice."""

import re
from dataclasses import asdict

from app.core.grammar import GrammarError, check_grammar
from app.speech_analyzer.grammar_why import KINDS, kind_of

_FILLER = re.compile(r"(?<![\w'])(?:u+m+|u+h+|e+r+|h+m+)(?![\w'])[,.]?\s*", re.IGNORECASE)


def without_fillers(text: str) -> str:
    """Hesitation sounds are not grammar, and they confuse the check."""
    return _FILLER.sub("", text).strip()


def _apply(sentence: str, start: int, errors: list[GrammarError]) -> str:
    for error in sorted(errors, key=lambda e: e.offset, reverse=True):
        if not error.correct:
            continue
        at = error.offset - start
        sentence = sentence[:at] + error.correct + sentence[at + error.length :]
    return sentence


def check_answer(transcript: str) -> dict:
    """Find the mistakes in a transcript. Raises GrammarUnavailable when a checker cannot be used."""
    text = without_fillers(transcript)
    result = check_grammar(text)

    by_sentence: dict[int, list[GrammarError]] = {}
    for error in result.errors:
        by_sentence.setdefault(error.sentence_start, []).append(error)

    sentences = []
    for start, errors in sorted(by_sentence.items()):
        mistakes = []
        for error in errors:
            kind = kind_of(error.rule_id, error.said, error.correct, text[start : error.offset])
            mistakes.append(
                {
                    "offset": error.offset - start,
                    "length": error.length,
                    "said": error.said,
                    "correct": error.correct,
                    "kind": kind,
                    "title": KINDS[kind].title,
                    "why": KINDS[kind].why,
                    "drills": [asdict(d) for d in KINDS[kind].drills],
                }
            )
        sentence = errors[0].sentence
        sentences.append(
            {
                "start": start,
                "said": sentence,
                "corrected": _apply(sentence, start, errors),
                "mistakes": mistakes,
            }
        )
    return {"text": text, "wordCount": result.word_count, "sentences": sentences}
