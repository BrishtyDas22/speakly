"""Speech Analyzer endpoints."""

import json
import shutil
import tempfile
from pathlib import Path
from typing import Annotated, Any

from fastapi import APIRouter, Form, HTTPException, UploadFile

from app.core.audio import AudioConversionError, to_wav_16k_mono
from app.core.grammar import GrammarUnavailable
from app.core.transcribe import Transcript, transcribe
from app.speech_analyzer.analyze import analyze_answer, has_speech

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


@router.post("/speech/analyze")
def analyze_audio(
    file: UploadFile,
    topic: Annotated[str, Form()],
    description: Annotated[str, Form()] = "",
    questions: Annotated[str, Form(description="A JSON list of the question texts")] = "[]",
) -> dict[str, Any]:
    """Transcribe the recording and return the full report: scores, feedback and fixes. Nothing is kept."""
    try:
        question_list = json.loads(questions)
        if not isinstance(question_list, list) or not all(isinstance(q, str) for q in question_list):
            raise ValueError
    except ValueError as error:
        raise HTTPException(status_code=422, detail="questions must be a JSON list of strings.") from error

    transcript = transcribe_audio(file)
    if not has_speech(transcript):
        raise HTTPException(status_code=422, detail="No speech was found in the recording.")
    try:
        return analyze_answer(transcript, topic, description, question_list)
    except GrammarUnavailable as error:
        raise HTTPException(status_code=503, detail="The grammar checker is not available right now.") from error
