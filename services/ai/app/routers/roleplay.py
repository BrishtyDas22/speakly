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

from fastapi import APIRouter, Depends, Header, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute

from app.roleplay.config import Settings, get_settings
from app.roleplay.engine import Engine, EngineError
from app.roleplay.llm.providers import build_router
from app.roleplay.schemas import (
    NextRequest,
    NextResponse,
    StartAccepted,
    StartNeedsClarification,
    StartRejected,
    StartRequest,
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
