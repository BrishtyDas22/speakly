"""Speech to text for the live Role Play chat.

Off unless ROLEPLAY_STT_MODEL names a faster-whisper model (a size name or a local folder). The next question
depends on this text, so it skips word times to stay quick.
"""

from __future__ import annotations

import os
from functools import lru_cache
from typing import BinaryIO

from app.core.transcribe import get_model

# Without an example of them, Whisper quietly drops "um" and "uh".
FILLER_PROMPT = "Um, uh, I was, uh, thinking about it."


def model_name() -> str:
    return os.getenv("ROLEPLAY_STT_MODEL", "").strip()


def load() -> None:
    """Load the model at startup, so the first answer of a chat does not wait for it."""
    if model_name():
        _model(model_name())


@lru_cache(maxsize=1)
def _model(name: str):
    if name == os.getenv("WHISPER_MODEL", "small"):
        return get_model()  # the same model the service already holds
    from faster_whisper import WhisperModel

    return WhisperModel(name, device="cpu", compute_type="int8", download_root=os.getenv("MODEL_CACHE_DIR", "./models"))


def transcribe(audio: BinaryIO) -> str:
    segments, _ = _model(model_name()).transcribe(
        audio, language="en", beam_size=5, initial_prompt=FILLER_PROMPT, condition_on_previous_text=False
    )
    return " ".join(segment.text.strip() for segment in segments).strip()
