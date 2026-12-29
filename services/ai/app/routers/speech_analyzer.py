"""Speech Analyzer endpoints."""

import logging
import shutil
import tempfile
from dataclasses import asdict
from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.core import coach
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
from app.core.fluency_evidence import build_details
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

    # Details and feedback are additions: if one fails, the rest of the result is still returned.
    try:
        fluency["details"] = build_details(words, pauses)
    except Exception:
        logger.exception("Building fluency details failed")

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


class CoachRequest(BaseModel):
    transcript: str = Field(min_length=1, max_length=20_000)
    questions: list[str] = Field(min_length=1, max_length=10)
    level: str | None = Field(default=None, max_length=2)
    details: dict = Field(default_factory=dict)


@router.post("/speech/coach")
def start_coach(request: CoachRequest) -> dict:
    """Start the LLM coaching in the background. Ask GET /speech/coach/{jobId} for the result."""
    job_id = coach.start_job(request.transcript, request.questions, request.details)
    return {"jobId": job_id}


@router.get("/speech/coach/{job_id}")
def coach_status(job_id: str) -> dict:
    job = coach.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Unknown coaching job.")
    return job
