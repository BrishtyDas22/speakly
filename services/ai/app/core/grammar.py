"""Grammar check of a spoken answer: a self-hosted LanguageTool server, then a pretrained model.

The model (see grammar_model.py) finds what the written rules miss, such as a tense that does not match.
A mistake both of them point at is counted once.

LanguageTool is made for writing, so the rules that only make sense on paper (spelling, capital letters,
punctuation, spacing, style) are switched off. Whisper adds the punctuation and capitals itself, so they say
nothing about how the learner spoke.
"""

import os
import re
from dataclasses import dataclass, field

import httpx

from app.core import grammar_model

DEFAULT_URL = "http://localhost:8010"
TIMEOUT_SECONDS = 60.0

# Writing-only checks, never counted for speech.
DISABLED_CATEGORIES = ("TYPOS", "CASING", "PUNCTUATION", "TYPOGRAPHY", "STYLE", "REDUNDANCY")
DISABLED_RULES = (
    "UPPERCASE_SENTENCE_START",
    "WHITESPACE_RULE",
    "COMMA_PARENTHESIS_WHITESPACE",
    "EN_UNPAIRED_BRACKETS",
    "EN_QUOTES",
)

# Words that join a main part to a side part. Their presence is a sign of a complex sentence.
COMPLEX_MARKERS = (
    "because",
    "although",
    "though",
    "while",
    "whereas",
    "when",
    "whenever",
    "if",
    "unless",
    "since",
    "until",
    "which",
    "who",
    "whom",
    "whose",
    "where",
    "so that",
)

_WORD = re.compile(r"[A-Za-z']+")
_SENTENCE_END = re.compile(r"(?<=[.!?])\s+")


class GrammarUnavailable(Exception):
    """LanguageTool or the grammar model could not be used. The analysis cannot go on without them."""


@dataclass
class GrammarError:
    said: str  # the words the learner said
    correct: str  # LanguageTool's first suggestion ("" when it has none)
    rule_id: str  # stable id of the rule, used to look up our own "why"
    message: str  # LanguageTool's own explanation
    sentence: str  # the whole sentence, for examples in the feedback
    sentence_start: int  # position of the sentence in the text
    offset: int  # position of the mistake in the text
    length: int


@dataclass
class GrammarResult:
    errors: list[GrammarError] = field(default_factory=list)
    word_count: int = 0
    sentence_count: int = 0
    errors_per_100_words: float = 0.0
    error_free_pct: float = 0.0  # share of sentences without any mistake, 0-100
    complex_signs: list[str] = field(default_factory=list)  # distinct markers used, e.g. ["because", "which"]


def languagetool_url() -> str:
    return os.getenv("LANGUAGETOOL_URL", DEFAULT_URL).rstrip("/")


def _sentences(text: str) -> list[tuple[int, str]]:
    """(start position, sentence) for each sentence of the text."""
    result: list[tuple[int, str]] = []
    position = 0
    for part in _SENTENCE_END.split(text.strip()):
        if not part:
            continue
        start = text.find(part, position)
        result.append((start, part))
        position = start + len(part)
    return result


def _complex_signs(text: str) -> list[str]:
    lowered = text.lower()
    return [m for m in COMPLEX_MARKERS if re.search(rf"\b{re.escape(m)}\b", lowered)]


MODEL_RULE_ID = "AI_CORRECTION"
MIN_WORDS_FOR_MODEL = 3  # a fragment such as "Yes, sure." has no grammar to check


def _model_errors(sentences: list[tuple[int, str]], found: list[GrammarError]) -> list[tuple[int, GrammarError]]:
    """The mistakes only the model sees, as (index of its sentence, error). Raises GrammarUnavailable."""
    wanted = [
        (i, start, sentence)
        for i, (start, sentence) in enumerate(sentences)
        if len(_WORD.findall(sentence)) >= MIN_WORDS_FOR_MODEL
    ]
    try:
        corrected = grammar_model.correct_sentences([sentence for _, _, sentence in wanted])
    except grammar_model.GrammarModelUnavailable as error:
        raise GrammarUnavailable("The grammar model did not give a usable answer.") from error

    result: list[tuple[int, GrammarError]] = []
    for (index, start, sentence), fixed in zip(wanted, corrected, strict=True):
        for edit in grammar_model.find_edits(sentence, fixed):
            offset = start + edit.start
            length = edit.end - edit.start
            if any(offset < f.offset + f.length and f.offset < offset + length for f in found):
                continue  # LanguageTool already points at this part
            result.append(
                (
                    index,
                    GrammarError(
                        said=edit.said,
                        correct=edit.correct,
                        rule_id=MODEL_RULE_ID,
                        message=f"Say “{edit.correct}” instead of “{edit.said}”.",
                        sentence=sentence,
                        sentence_start=start,
                        offset=offset,
                        length=length,
                    ),
                )
            )
    return result


def check_grammar(text: str, client: httpx.Client | None = None) -> GrammarResult:
    """Find the grammar mistakes in `text` and measure how accurate it is.

    `client` is only for tests; normally a short-lived client is used.
    """
    text = text.strip()
    words = _WORD.findall(text)
    if not words:
        return GrammarResult()

    data = {
        "language": "en-US",
        "text": text,
        "disabledCategories": ",".join(DISABLED_CATEGORIES),
        "disabledRules": ",".join(DISABLED_RULES),
    }
    own_client = client is None
    http = client or httpx.Client(timeout=TIMEOUT_SECONDS)
    try:
        response = http.post(f"{languagetool_url()}/v2/check", data=data)
        response.raise_for_status()
        matches = response.json()["matches"]
    except (httpx.HTTPError, ValueError, KeyError) as error:
        raise GrammarUnavailable("LanguageTool did not give a usable answer.") from error
    finally:
        if own_client:
            http.close()

    sentences = _sentences(text)

    def sentence_at(offset: int) -> tuple[int, int, str]:
        """(index, start, text) of the sentence that holds `offset`."""
        found = (0, 0, text)
        for i, (start, sentence) in enumerate(sentences):
            if start <= offset:
                found = (i, start, sentence)
        return found

    errors: list[GrammarError] = []
    sentences_with_errors: set[int] = set()
    for match in matches:
        offset, length = match["offset"], match["length"]
        index, sentence_start, sentence = sentence_at(offset)
        sentences_with_errors.add(index)
        suggestions = match.get("replacements") or []
        errors.append(
            GrammarError(
                said=text[offset : offset + length],
                correct=suggestions[0]["value"] if suggestions else "",
                rule_id=match["rule"]["id"],
                message=match.get("message", ""),
                sentence=sentence,
                sentence_start=sentence_start,
                offset=offset,
                length=length,
            )
        )

    for index, error in _model_errors(sentences, errors):
        sentences_with_errors.add(index)
        errors.append(error)
    errors.sort(key=lambda e: e.offset)

    sentence_count = max(len(sentences), 1)
    return GrammarResult(
        errors=errors,
        word_count=len(words),
        sentence_count=sentence_count,
        errors_per_100_words=round(len(errors) * 100 / len(words), 1),
        error_free_pct=round((sentence_count - len(sentences_with_errors)) * 100 / sentence_count, 1),
        complex_signs=_complex_signs(text),
    )
