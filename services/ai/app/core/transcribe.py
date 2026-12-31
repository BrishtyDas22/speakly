"""Speech to text with a pretrained Whisper model."""

import os
from dataclasses import dataclass
from functools import lru_cache
from inspect import signature
from pathlib import Path

from faster_whisper import WhisperModel

# Nudges Whisper to keep fillers instead of cleaning them away.
FILLER_PROMPT = (
    "Umm, so, uh, I was, you know, er, going to the, the market. I I think, we went to, to the park. "
    "It was, no wait, I mean, it was a good day. Hmm, well, actually, sorry, I mean it was fun."
)

FILLER_HOTWORDS = "umm uh er hmm"

# For the grammar check: text with mistakes in it, so Whisper writes the learner's mistakes instead of fixing them.
LEARNER_PROMPT = (
    "Umm, so, uh, yesterday she walk to market and buy two apple. He have many informations. "
    "They was, er, waiting since two hour. I am interested for this, and, uh, he can sings."
)


@dataclass
class Word:
    word: str
    start: float
    end: float
    prob: float


@dataclass
class Transcript:
    text: str
    words: list[Word]
    duration: float


@lru_cache(maxsize=1)
def get_model() -> WhisperModel:
    """Load the model once and reuse it for every request."""
    return WhisperModel(
        os.getenv("WHISPER_MODEL", "small"),
        device="cpu",
        compute_type="int8",
        download_root=os.getenv("MODEL_CACHE_DIR", "./models"),
    )


def _supports_hotwords(model: WhisperModel) -> bool:
    """Older faster-whisper versions have no `hotwords` option."""
    return "hotwords" in signature(model.transcribe).parameters


def transcribe(wav: Path, vad_filter: bool = False, keep_mistakes: bool = False) -> Transcript:
    """Return the text, word timestamps and length of an English recording."""
    model = get_model()
    options: dict = {
        "language": "en",
        "beam_size": 5,
        "word_timestamps": True,
        "initial_prompt": LEARNER_PROMPT if keep_mistakes else FILLER_PROMPT,
        "condition_on_previous_text": False,
        "vad_filter": vad_filter,
    }
    if not keep_mistakes and _supports_hotwords(model):
        options["hotwords"] = FILLER_HOTWORDS

    segments, info = model.transcribe(str(wav), **options)
    texts: list[str] = []
    words: list[Word] = []
    for segment in segments:
        texts.append(segment.text.strip())
        for item in segment.words or []:
            words.append(
                Word(
                    word=item.word.strip(),
                    start=round(item.start, 2),
                    end=round(item.end, 2),
                    prob=round(item.probability, 3),
                )
            )
    return Transcript(
        text=" ".join(texts),
        words=words,
        duration=round(info.duration, 2),
    )
