"""Pronunciation analysis endpoint.

POST /speech/pronunciation
  multipart/form-data:
    - file: audio recording (any format ffmpeg can read)
    - text: reference text (optional; if omitted it comes from Whisper, fillers removed)
    - read_aloud: with `text`, also run Whisper so each word of the text can be played back
"""

import re
import tempfile
from dataclasses import asdict
from difflib import SequenceMatcher
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException

from app.core.audio import to_wav_16k_mono
from app.core.fluency import FILLER_SOUND
from app.core.pronunciation import analyze_pronunciation, enabled
from app.core.transcribe import transcribe

router = APIRouter(prefix="/speech", tags=["pronunciation"])


def _is_filler(word: str) -> bool:
    """'Umm,' -> True. Same filler rule as the fluency code."""
    return bool(FILLER_SOUND.match(re.sub(r"[^a-z0-9]", "", word.lower())))


def _word_times(words: list) -> list[tuple[float, float]]:
    """(start, end) for every word of the reference text built from these transcript words."""
    return [(w.start, w.end) for w in words if not _is_filler(w.word) for _ in re.findall(r"[A-Za-z0-9']+", w.word)]


def _plain(text: str) -> list[str]:
    return [w.lower() for w in re.findall(r"[A-Za-z0-9']+", text)]


def _read_times(reference: str, words: list) -> dict[int, tuple[float, float]]:
    """Read aloud: (start, end) of each reference word in the recording, by its position in the text.

    A word Whisper heard differently ("version" heard as "Barshan") gets the time of what was heard in its place,
    so the learner can still listen to it. A word with nothing heard in its place gets no time.
    """
    heard = [(part, (w.start, w.end)) for w in words for part in _plain(w.word)]
    matcher = SequenceMatcher(a=_plain(reference), b=[part for part, _ in heard], autojunk=False)
    times: dict[int, tuple[float, float]] = {}
    for tag, a1, a2, b1, b2 in matcher.get_opcodes():
        if tag == "equal" or (tag == "replace" and a2 - a1 == b2 - b1):
            times.update({a1 + i: heard[b1 + i][1] for i in range(a2 - a1)})
        elif tag == "replace":
            # Different number of words: share the time of what was heard evenly.
            start, end = heard[b1][1][0], heard[b2 - 1][1][1]
            step = (end - start) / (a2 - a1)
            for i in range(a2 - a1):
                times[a1 + i] = (round(start + i * step, 2), round(start + (i + 1) * step, 2))
    return times


@router.post("/pronunciation")
def pronunciation_endpoint(
    file: bytes = File(...), text: str = Form(default=""), read_aloud: bool = Form(default=False)
) -> dict:
    """Pronunciation result only. No fluency data in this response."""
    if not enabled():
        raise HTTPException(status_code=503, detail="Pronunciation check is not switched on.")
    with tempfile.TemporaryDirectory() as tmpdir:
        source = Path(tmpdir) / "upload"
        source.write_bytes(file)
        try:
            wav_path = to_wav_16k_mono(source, Path(tmpdir) / "audio.wav")
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Audio conversion failed: {exc}") from exc

        # With a given text (word practice) there is nothing to transcribe.
        reference_text = text.strip()
        transcript = None
        if not reference_text or read_aloud:
            try:
                transcript = transcribe(wav_path)
            except Exception as exc:
                raise HTTPException(status_code=400, detail=f"Transcription failed: {exc}") from exc
        if not reference_text:
            reference_text = " ".join(w.word for w in transcript.words if not _is_filler(w.word))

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

    # Where each word is in the recording, so the learner can listen to it.
    if transcript:
        if text.strip():
            times = _read_times(reference_text, transcript.words)
        else:
            times = dict(enumerate(_word_times(transcript.words)))
        for word in [*result.get("words", []), *result.get("problemWords", [])]:
            if word.get("index") in times:
                word["start"], word["end"] = times[word["index"]]

    return {
        **result,
        "pronunciation": result,
        "transcript": {
            "text": transcript.text if transcript else "",
            "words": [asdict(w) for w in transcript.words] if transcript else [],
            "duration": transcript.duration if transcript else 0,
        },
        "referenceText": reference_text,
    }
