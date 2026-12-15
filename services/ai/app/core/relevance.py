"""How well an answer stays on its topic.

Each sentence of the answer is turned into a "meaning vector" with a small pretrained model (all-MiniLM-L6-v2,
run through fastembed / ONNX, so no torch is needed). A sentence's score is its cosine similarity to the closest
reference text (the topic and its questions): about 0.3 or more reads as on topic, near 0 or below as off topic.

These are measures only. What they mean for a score and what to say about them is decided by the Speech Analyzer.
The model is downloaded into MODEL_CACHE_DIR on first use (never committed).
"""

import os
import re
from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from functools import lru_cache
from math import sqrt

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"

# A sentence at or above this similarity counts as on topic. A first guess from a few samples
# (on-topic 0.4-0.65, off-topic 0.09-0.24 with the full topic questions); to be checked in calibration.
ON_TOPIC_SIMILARITY = 0.25
MIN_WORDS = 3  # shorter pieces ("Yes.", "Okay, so") say nothing about the topic and are left out

Embedder = Callable[[Sequence[str]], list[list[float]]]

_SENTENCE_END = re.compile(r"(?<=[.!?])\s+")


@dataclass
class RelevanceResult:
    sentence_count: int = 0  # sentences measured
    mean_similarity: float = 0.0  # average score of the sentences, about -0.1 to 1
    on_topic_pct: float = 0.0  # share of sentences at or above ON_TOPIC_SIMILARITY, 0-100
    sentence_scores: list[tuple[str, float]] = field(default_factory=list)  # (sentence, score), in order
    off_topic_sentences: list[str] = field(default_factory=list)  # sentences below ON_TOPIC_SIMILARITY


@lru_cache(maxsize=1)
def _model():
    from fastembed import TextEmbedding  # imported here: loading it is slow and not needed by other features

    return TextEmbedding(MODEL_NAME, cache_dir=os.getenv("MODEL_CACHE_DIR", "./models"))


def embed(texts: Sequence[str]) -> list[list[float]]:
    """Meaning vectors of `texts`, from the real model."""
    return [vector.tolist() for vector in _model().embed(list(texts))]


def split_sentences(text: str) -> list[str]:
    """Sentences with at least MIN_WORDS words, in order."""
    pieces = (p.strip() for p in _SENTENCE_END.split(text.strip()))
    return [p for p in pieces if len(p.split()) >= MIN_WORDS]


def cosine(a: Sequence[float], b: Sequence[float]) -> float:
    norm = sqrt(sum(x * x for x in a)) * sqrt(sum(y * y for y in b))
    return sum(x * y for x, y in zip(a, b, strict=True)) / norm if norm else 0.0


def measure_relevance(text: str, references: Sequence[str], embedder: Embedder | None = None) -> RelevanceResult:
    """Score each sentence of `text` against `references` (the topic, its description and questions).

    `embedder` is only for tests; normally the real model is used.
    """
    sentences = split_sentences(text)
    references = [r for r in references if r.strip()]
    if not sentences or not references:
        return RelevanceResult()

    embed_texts = embedder or embed
    vectors = embed_texts([*references, *sentences])
    reference_vectors, sentence_vectors = vectors[: len(references)], vectors[len(references) :]

    scores = [max(cosine(v, r) for r in reference_vectors) for v in sentence_vectors]
    on_topic = sum(1 for s in scores if s >= ON_TOPIC_SIMILARITY)
    return RelevanceResult(
        sentence_count=len(sentences),
        mean_similarity=round(sum(scores) / len(scores), 3),
        on_topic_pct=round(on_topic * 100 / len(scores), 1),
        sentence_scores=[(s, round(v, 3)) for s, v in zip(sentences, scores, strict=True)],
        off_topic_sentences=[s for s, v in zip(sentences, scores, strict=True) if v < ON_TOPIC_SIMILARITY],
    )
