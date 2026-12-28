# ruff: noqa: B008  (FastAPI Depends in defaults is the standard pattern)
"""Role Play conversation engine endpoints.

Registered in `app/main.py` with prefix `/v1/roleplay`. The engine code lives in `app/roleplay/`.
"""

from __future__ import annotations

import hmac
import logging
import time
from collections.abc import Callable, Coroutine
from functools import lru_cache
from typing import Any

from fastapi import APIRouter, Depends, Header, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute

from app.roleplay import stt
from app.roleplay.config import Settings, get_settings
from app.roleplay.engine import Engine, EngineError
from app.roleplay.llm.providers import build_router
from app.roleplay.politeness import PolitenessBatchRequest, PolitenessBatchResponse
from app.roleplay.schemas import (
    AlternativesRequest,
    AlternativesResponse,
    FeedbackRequest,
    FeedbackResponse,
    GrammarRequest,
    GrammarResponse,
    NextRequest,
    NextResponse,
    StartAccepted,
    StartNeedsClarification,
    StartRejected,
    StartRequest,
    WordRequest,
    WordResponse,
)

log = logging.getLogger("roleplay.api")


def _error(code: str, message: str, status: int) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


class RoleplayRoute(APIRoute):
    """Turns errors of this router into `{"error": {"code", "message"}}` without touching other parts."""

    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        original = super().get_route_handler()

        async def handler(request: Request) -> Response:
            try:
                return await original(request)
            except EngineError as exc:
                return _error(exc.code, exc.message, exc.status)
            except RequestValidationError as exc:
                first = exc.errors()[0] if exc.errors() else {}
                where = ".".join(str(p) for p in first.get("loc", [])[1:])
                return _error("INVALID_REQUEST", f"{where}: {first.get('msg', 'invalid request')}", 400)

        return handler


router = APIRouter(route_class=RoleplayRoute)


@lru_cache
def get_engine() -> Engine:
    settings = get_settings()
    return Engine(build_router(settings), settings)


def require_service_key(
    x_service_key: str | None = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> None:
    """Service-to-service auth. Skipped when ENGINE_SERVICE_KEY is empty (development)."""
    if not settings.service_key:
        return
    if not x_service_key or not hmac.compare_digest(x_service_key, settings.service_key):
        raise EngineError("UNAUTHORIZED", "invalid service key", 401)


@router.get("/health")
async def health(engine: Engine = Depends(get_engine)) -> dict[str, Any]:
    return {
        "status": "ok",
        "providers": [p.name for p in engine.router.providers],
        "llm_available": engine.router.available,
        "topics": len(engine.topics.seeds),
    }


@router.post(
    "/start",
    response_model=StartAccepted | StartNeedsClarification | StartRejected,
    dependencies=[Depends(require_service_key)],
)
async def start(req: StartRequest, engine: Engine = Depends(get_engine)):
    t0 = time.perf_counter()
    result = await engine.start(req)
    log.info(
        "start mode=%s status=%s provider=%s ms=%d",
        req.mode,
        result.status,
        result.meta.provider,
        (time.perf_counter() - t0) * 1000,
    )
    return result


@router.post("/next-question", response_model=NextResponse, dependencies=[Depends(require_service_key)])
async def next_question(req: NextRequest, engine: Engine = Depends(get_engine)):
    t0 = time.perf_counter()
    result = await engine.next_question(req)
    # Log ids and decisions only, never learner text.
    log.info(
        "next turn=%d/%d decision=%s quality=%s nudges=%d provider=%s fallback=%s ms=%d",
        req.turn_index,
        req.total_turns,
        result.decision,
        result.answer_quality,
        req.nudges_used_this_question,
        result.meta.provider,
        result.meta.fallback,
        (time.perf_counter() - t0) * 1000,
    )
    return result


@router.post("/politeness", response_model=PolitenessBatchResponse, dependencies=[Depends(require_service_key)])
async def politeness(req: PolitenessBatchRequest, engine: Engine = Depends(get_engine)):
    return await engine.politeness(req)


@router.post("/feedback", response_model=FeedbackResponse, dependencies=[Depends(require_service_key)])
async def feedback(req: FeedbackRequest, engine: Engine = Depends(get_engine)):
    result = await engine.feedback(req)
    # Log counts only, never learner text.
    log.info("feedback answers=%d items=%d provider=%s", len(req.answers), len(result.items), result.provider)
    return result


@router.post("/alternatives", response_model=AlternativesResponse, dependencies=[Depends(require_service_key)])
async def alternatives(req: AlternativesRequest, engine: Engine = Depends(get_engine)):
    result = await engine.alternatives(req)
    log.info("alternatives words=%d items=%d provider=%s", len(req.words), len(result.items), result.provider)
    return result


@router.post("/grammar", response_model=GrammarResponse, dependencies=[Depends(require_service_key)])
async def grammar(req: GrammarRequest, engine: Engine = Depends(get_engine)):
    result = await engine.grammar(req)
    log.info("grammar corrections=%d items=%d provider=%s", len(req.items), len(result.items), result.provider)
    return result


@router.post("/word", response_model=WordResponse, dependencies=[Depends(require_service_key)])
async def word(req: WordRequest, engine: Engine = Depends(get_engine)):
    return await engine.word(req.word)


@router.post("/transcribe", dependencies=[Depends(require_service_key)])
def transcribe_answer(file: UploadFile) -> dict[str, str]:
    """Text of one spoken answer, for choosing the next question. The audio is not kept."""
    if not stt.model_name():
        raise EngineError("STT_OFF", "live transcription is not switched on", 503)
    t0 = time.perf_counter()
    try:
        text = stt.transcribe(file.file)
    except Exception as error:
        log.warning("transcribe failed: %s", type(error).__name__)
        raise EngineError("STT_FAILED", "the recording could not be transcribed", 422) from error
    log.info("transcribe ms=%d", (time.perf_counter() - t0) * 1000)
    return {"text": text}
