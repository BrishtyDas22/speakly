"""Speech assessment service (FastAPI).

The scoring functions are in demo/server.py; this is the HTTP layer. It has no login, so it listens on this computer
only and refuses requests that name another host or come from a web page of another site.

Run from the project folder:   .venv\\Scripts\\python -m service.app
Interactive API page:          http://127.0.0.1:8770/docs
"""

import argparse
import json
from contextlib import asynccontextmanager
from urllib.parse import unquote, urlsplit

from fastapi import FastAPI, Request, Response
from fastapi.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

from demo.server import (
    MAX_BODY,
    PAGE,
    ROOT,
    SENTENCES,
    Models,
    gate_answer,
    save_study,
    score_pronunciation,
    score_speech,
    score_wording,
    transcribe,
    turn_feedback,
)
from language_feedback.rules import EXPECTED_REGISTER
from service import keep  # temporary: saves recordings for review when SAVE_RECORDINGS=1

NO_STORE = {"Cache-Control": "no-store"}
LOCAL_HOSTS = {"127.0.0.1", "localhost", "::1"}


@asynccontextmanager
async def lifespan(app):
    print("Loading models (about half a minute) ...")
    app.state.models = Models(ROOT)
    if keep.enabled():
        print(f"SAVING every submitted recording to {keep.FOLDER} (temporary testing aid)")
    print("Ready")
    yield


# The page and the docs are served by this app; redirects are off so unknown paths answer 404 like before.
app = FastAPI(title="Speech assessment service", version="0.2", lifespan=lifespan, redirect_slashes=False)


def send_json(code, payload):
    """Same JSON encoding as the older server (plain json.dumps)."""
    return Response(json.dumps(payload), status_code=code, media_type="application/json", headers=NO_STORE)


@app.middleware("http")
async def this_computer_only(request, call_next):
    """Stops other websites open in the browser from using the service (cross-site requests and DNS rebinding)."""
    host = urlsplit("//" + request.headers.get("host", "")).hostname
    origin = request.headers.get("origin")
    if host not in LOCAL_HOSTS or (origin is not None and urlsplit(origin).hostname not in LOCAL_HOSTS):
        return send_json(403, {"error": "Only this computer may use this service."})
    return await call_next(request)


@app.exception_handler(StarletteHTTPException)
async def not_found(request, exc):
    if exc.status_code in (404, 405):
        return send_json(404, {"error": "Not found."})
    return send_json(exc.status_code, {"error": str(exc.detail)})


async def read_body(request: Request):
    size = int(request.headers.get("content-length") or 0)
    if size > MAX_BODY:
        raise ValueError("That file is too large.")
    data = bytearray()
    async for chunk in request.stream():  # stop early: a chunked upload has no Content-Length
        data += chunk
        if len(data) > MAX_BODY:
            raise ValueError("That file is too large.")
    return bytes(data)


def kept(kind, fn, models, audio, *args):
    """Run a scoring function on a recording and keep both, also when it fails."""
    try:
        result = fn(models, audio, *args)
    except BaseException as error:
        keep.keep(kind, {"error": str(error), "args": list(args)}, audio)
        raise
    keep.keep(kind, {"args": list(args), "result": result}, audio)
    return result


def work(fn, *args):
    """Run a blocking scoring function; words missing from the dictionary arrive as SystemExit, treated as bad input."""
    try:
        return fn(*args)
    except SystemExit as error:
        raise ValueError(str(error)) from error


async def respond(job):
    """Run a request handler and map errors to the same status codes and messages as before."""
    try:
        return send_json(200, await job())
    except ValueError as error:  # includes bad JSON
        return send_json(400, {"error": str(error)})
    except Exception as error:  # keep the service up; show the cause
        print("ERROR", type(error).__name__)  # the message could quote what the learner said
        return send_json(500, {"error": type(error).__name__})


def query(request, key):
    values = request.query_params.getlist(key)
    return values[0].strip() if values else ""


@app.get("/", include_in_schema=False)
async def page():
    return Response(PAGE.read_bytes(), media_type="text/html; charset=utf-8", headers=NO_STORE)


@app.get("/api/health")
async def health():
    return send_json(200, {"ok": True, "sentences": SENTENCES, "listeners": sorted(EXPECTED_REGISTER)})


@app.post("/api/pronunciation")
async def pronunciation(request: Request):
    """Body: WAV bytes. Query: text (the sentence that was read)."""

    async def job():
        text = query(request, "text")
        debug = request.query_params.get("debug") == "1"  # developers only: keeps withheld scores under `withheld`
        return await run_in_threadpool(
            work,
            kept,
            "pronunciation",
            score_pronunciation,
            request.app.state.models,
            await read_body(request),
            text,
            debug,
        )

    return await respond(job)


@app.post("/api/speech")
async def speech(request: Request):
    """Body: WAV bytes (up to 120 s).
    Header X-Transcript: the transcript, URL-encoded (kept out of the address and logs)."""

    async def job():
        text = unquote(request.headers.get("x-transcript", ""))
        result = await run_in_threadpool(work, score_speech, request.app.state.models, await read_body(request), text)
        keep.keep("speech", {"text": text, "result": result})
        return result

    return await respond(job)


@app.post("/api/turn")
async def turn(request: Request):
    """Body: JSON {question, answer, listener, hint}. Returns grammar, relevance and wording."""

    async def job():
        data = json.loads(await read_body(request) or b"{}")
        result = await run_in_threadpool(
            work,
            turn_feedback,
            request.app.state.models,
            str(data.get("question", ""))[:500],
            str(data.get("answer", "")),
            str(data.get("listener", "colleague")),
            str(data.get("hint", "")),
        )
        keep.keep("feedback", {"request": data, "result": result})
        return result

    return await respond(job)


@app.post("/api/gate")
async def gate(request: Request):
    """Experimental. Body: JSON {question, answer, hint, methods}. Does the answer reply to the question?"""

    async def job():
        data = json.loads(await read_body(request) or b"{}")
        result = await run_in_threadpool(
            work,
            gate_answer,
            request.app.state.models,
            str(data.get("question", ""))[:500],
            str(data.get("answer", "")),
            str(data.get("hint", "")),
            [str(m) for m in data.get("methods") or []][:4],
        )
        keep.keep("gate", {"request": data, "result": result})
        return result

    return await respond(job)


@app.post("/api/transcribe")
async def transcribe_audio(request: Request):
    """Body: WAV bytes (up to 120 s). Returns the transcript."""

    async def job():
        return await run_in_threadpool(
            work, kept, "transcribe", transcribe, request.app.state.models, await read_body(request)
        )

    return await respond(job)


@app.post("/api/fillers")
async def fillers_only(request: Request):
    """Body: WAV bytes. The filler model alone: what it heard and how many fillers, for quick practice. Not saved."""

    async def job():
        from conversation import fillers

        heard = await run_in_threadpool(fillers.listen, await read_body(request))
        if heard is None:
            raise ValueError("The filler model is not switched on.")
        return heard

    return await respond(job)


@app.post("/api/save")
async def save(request: Request):
    """Body: WAV bytes. Query: text, speaker, rating. Keeps the recording and scores for the pilot evaluation.
    Off unless the service was started with SAVE_RECORDINGS=1."""

    async def job():
        if not keep.enabled():
            raise ValueError("Saving is switched off. Start the service with SAVE_RECORDINGS=1.")
        args = (query(request, "text"), query(request, "speaker"), query(request, "rating"))
        return await run_in_threadpool(work, save_study, request.app.state.models, await read_body(request), *args)

    return await respond(job)


@app.post("/api/wording")
async def wording(request: Request):
    """Body: JSON {text, listener}. Returns politeness per sentence, direct commands and informal words."""

    async def job():
        data = json.loads(await read_body(request) or b"{}")
        return await run_in_threadpool(
            work,
            score_wording,
            request.app.state.models,
            str(data.get("text", ""))[:2000],
            str(data.get("listener", "client")),
        )

    return await respond(job)


def main(argv=None):
    import uvicorn

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8770)
    args = parser.parse_args(argv)
    uvicorn.run(app, host="127.0.0.1", port=args.port)  # this computer only


if __name__ == "__main__":
    main()
