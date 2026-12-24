"""Speech Analyzer endpoints."""

import logging
import shutil
import tempfile
from dataclasses import asdict
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile

from app.core.audio import AudioConversionError, to_wav_16k_mono
from app.core.filled_pauses import detect_hidden_fillers, insert_fillers
from app.core.fluency import (
    count_fillers,
    count_linkers,
    count_repetitions,
    count_self_corrections,
    find_filler_times,
    measure_pauses,
    speaking_rate_wpm,
)
from app.core.fluency_band import fluency_band
from app.core.fluency_feedback import build_feedback
from app.core.transcribe import Transcript, transcribe

logger = logging.getLogger(__name__)

router = APIRouter()


def _add_hidden_fillers(wav: Path, transcript: Transcript) -> None:
    """Find fillers Whisper removed (umm, uh) from the audio and add them to the words.

    This is an enhancement: on any error the original transcript is kept.
    """
    try:
        hidden = detect_hidden_fillers(str(wav), transcript.words)
        if hidden:
            transcript.words = insert_fillers(transcript.words, hidden)
            transcript.text = " ".join(word.word for word in transcript.words)
    except Exception:
        logger.exception("Hidden filler detection failed; using the plain transcript")


def _transcribe_upload(file: UploadFile, vad_filter: bool) -> Transcript:
    """Save the upload, convert it to wav, and transcribe it. Nothing is kept."""
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "upload"
        with source.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        try:
            wav = to_wav_16k_mono(source, Path(folder) / "audio.wav")
        except AudioConversionError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        transcript = transcribe(wav, vad_filter=vad_filter)
        _add_hidden_fillers(wav, transcript)  # the wav is deleted when this block ends
        return transcript


@router.post("/speech/transcribe")
def transcribe_audio(file: UploadFile, vad_filter: bool = False) -> Transcript:
    """Return the transcript of an uploaded recording. Nothing is kept."""
    return _transcribe_upload(file, vad_filter)


@router.post("/speech/analyze")
def analyze_audio(file: UploadFile, vad_filter: bool = False) -> dict:
    """Return the transcript and the fluency measures of an uploaded recording."""
    transcript = _transcribe_upload(file, vad_filter)
    words = transcript.words

    wpm = speaking_rate_wpm(words)
    fillers = count_fillers(words)
    reps = count_repetitions(words)
    corrections = count_self_corrections(words)
    linkers = count_linkers(words)
    pauses = measure_pauses(words)
    band = fluency_band(len(words), wpm, pauses, fillers, reps, corrections, linkers)

    fluency = {
        "wpm": wpm,
        "fillers": asdict(fillers),
        "repetitions": asdict(reps),
        "selfCorrections": asdict(corrections),
        "linkers": asdict(linkers),
        "pauses": asdict(pauses),
        "band": asdict(band),
    }

    # Feedback is an addition: if it fails, the rest of the result is still returned.
    try:
        filler_times = find_filler_times(words)
        feedback = asdict(
            build_feedback(len(words), wpm, pauses, fillers, reps, corrections, linkers, band, filler_times)
        )
        feedback["band_range"] = list(feedback["band_range"])
        fluency["feedback"] = feedback
    except Exception:
        logger.exception("Building fluency feedback failed")

    return {"transcript": asdict(transcript), "fluency": fluency}
