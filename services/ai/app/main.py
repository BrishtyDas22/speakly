"""Speakly AI service (FastAPI).

Shared by every part of the project. Each part adds its own router in
`app/routers/<part>.py` and registers it below with one `include_router` line.
Models are pretrained only (no training in v1) and are loaded from MODEL_CACHE_DIR.
"""

import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core import grammar_model
from app.core import pronunciation as pronunciation_model
from app.core.transcribe import get_model
from app.roleplay import stt
from app.routers import pronunciation, roleplay, speech_analyzer

DEFAULT_CORS_ORIGINS = "http://localhost:3000"


def cors_origins() -> list[str]:
    """Browsers allowed to call this service (AI_CORS_ORIGINS, comma separated)."""
    raw = os.getenv("AI_CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_model()  # load the Whisper model once, at startup
    stt.load()  # only when ROLEPLAY_STT_MODEL is set
    pronunciation_model.load()  # only when PRONUNCIATION_ENABLED=true
    threading.Thread(target=grammar_model.warm_up, daemon=True).start()  # ~900 MB on the first start
    yield


app = FastAPI(title="Speakly AI service", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(speech_analyzer.router)
app.include_router(roleplay.router, prefix="/v1/roleplay", tags=["roleplay"])
app.include_router(pronunciation.router, prefix="/v1", tags=["pronunciation"])


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
