"""Speakly AI service (FastAPI).

Shared by every part of the project. Each part adds its own router in
`app/routers/<part>.py` and registers it below with one `include_router` line.
Models are pretrained only (no training in v1) and are loaded from MODEL_CACHE_DIR.
"""

from fastapi import FastAPI

app = FastAPI(title="Speakly AI service", version="0.1.0")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# Register part routers here, for example:
# from app.routers import speech_analyzer
# app.include_router(speech_analyzer.router, prefix="/speech", tags=["speech-analyzer"])
