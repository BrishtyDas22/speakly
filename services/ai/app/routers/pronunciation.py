"""Pronunciation analysis endpoint.

POST /speech/pronunciation
  multipart/form-data:
    - file: audio recording (any format ffmpeg can read)
    - text: reference text (optional; if omitted it comes from Whisper, fillers removed)
"""

import re
import tempfile
from dataclasses import asdict
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException

from app.core.audio import to_wav_16k_mono
from app.core.fluency import FILLER_SOUND
from app.core.pronunciation import analyze_pronunciation
from app.core.transcribe import transcribe

router = APIRouter(prefix="/speech", tags=["pronunciation"])


def _is_filler(word: str) -> bool:
    """'Umm,' -> True. Same filler rule as the fluency code."""
    return bool(FILLER_SOUND.match(re.sub(r"[^a-z0-9]", "", word.lower())))


@router.post("/pronunciation")
def pronunciation_endpoint(file: bytes = File(...), text: str = Form(default="")) -> dict:
    """Pronunciation result only. No fluency data in this response."""
    with tempfile.TemporaryDirectory() as tmpdir:
        source = Path(tmpdir) / "upload"
        source.write_bytes(file)
        try:
            wav_path = to_wav_16k_mono(source, Path(tmpdir) / "audio.wav")
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Audio conversion failed: {exc}") from exc

        try:
            transcript = transcribe(wav_path)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Transcription failed: {exc}") from exc

        reference_text = text.strip() or " ".join(w.word for w in transcript.words if not _is_filler(w.word))
        if not re.search(r"[A-Za-z0-9]", reference_text):
            raise HTTPException(
                status_code=400,
                detail="We couldn't hear any speech in your recording. Please try again.",
            )

        try:
            result = analyze_pronunciation(wav_path, reference_text)
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Pronunciation analysis failed: {exc}") from exc

    return {
        **result,
        "pronunciation": result,
        "transcript": {
            "text": transcript.text,
            "words": [asdict(w) for w in transcript.words],
            "duration": transcript.duration,
        },
        "referenceText": reference_text,
    }
