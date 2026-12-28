"""Speech Analyzer endpoints."""

import shutil
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException, Response, UploadFile

from app.core.audio import AudioConversionError, to_wav_16k_mono
from app.core.transcribe import Transcript, transcribe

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
