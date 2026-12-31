"""Speech Analyzer endpoints."""

import logging
import shutil
import tempfile
from dataclasses import asdict
from pathlib import Path

from fastapi import APIRouter, HTTPException, Response, UploadFile
from pydantic import BaseModel, Field

from app.core import coach
from app.core.audio import AudioConversionError, to_wav_16k_mono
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
from app.core.grammar import GrammarUnavailable
from app.core.transcribe import Transcript, transcribe
from app.speech_analyzer import vocabulary_check
from app.speech_analyzer.grammar_check import check_answer, without_fillers

logger = logging.getLogger(__name__)

router = APIRouter()


@router.post("/speech/transcribe")
def transcribe_audio(file: UploadFile, vad_filter: bool = False) -> Transcript:
    """Return the transcript of an uploaded recording. Nothing is kept."""
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "upload"
        with source.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        try:
            wav = to_wav_16k_mono(source, Path(folder) / "audio.wav")
        except AudioConversionError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        return transcribe(wav, vad_filter=vad_filter)


@router.post("/speech/grammar")
def check_grammar_of_audio(file: UploadFile) -> dict:
    """Return what was said, mistakes included, and each grammar mistake in it. Nothing is kept."""
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "upload"
        with source.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        try:
            wav = to_wav_16k_mono(source, Path(folder) / "audio.wav")
        except AudioConversionError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        transcript = transcribe(wav, keep_mistakes=True)
    try:
        grammar = check_answer(transcript.text)
    except GrammarUnavailable as error:
        logger.exception("Grammar check is not available")
        raise HTTPException(status_code=503, detail=str(error)) from error
    return {"transcript": asdict(transcript), "grammar": grammar}


@router.post("/speech/vocabulary")
def check_vocabulary_of_audio(file: UploadFile) -> dict:
    """Return what was said and the words that could be better. Nothing is kept."""
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "upload"
        with source.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        try:
            wav = to_wav_16k_mono(source, Path(folder) / "audio.wav")
        except AudioConversionError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        transcript = transcribe(wav, keep_mistakes=True)  # a wrong word must stay as it was said
    vocabulary = vocabulary_check.check_answer(without_fillers(transcript.text))
    return {"transcript": asdict(transcript), "vocabulary": vocabulary}


@router.post("/speech/wav")
def wav_audio(file: UploadFile) -> Response:
    """Return an uploaded recording as 16 kHz mono wav. Nothing is kept."""
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "upload"
        with source.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        try:
            wav = to_wav_16k_mono(source, Path(folder) / "audio.wav")
        except AudioConversionError as error:
            raise HTTPException(status_code=400, detail=str(error)) from error
        return Response(wav.read_bytes(), media_type="audio/wav")


@router.post("/speech/fluency")
def measure_fluency(file: UploadFile, vad_filter: bool = False) -> dict:
    """Return the transcript and the fluency measures of an uploaded recording."""
    transcript = transcribe_audio(file, vad_filter)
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
