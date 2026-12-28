"""The live-chat transcription route: off by default, and it returns only the text."""

from fastapi.testclient import TestClient

from app.main import app
from app.roleplay import stt

AUDIO = {"file": ("answer", b"audio", "audio/webm")}


def test_off_without_a_model(monkeypatch):
    monkeypatch.delenv("ROLEPLAY_STT_MODEL", raising=False)
    assert TestClient(app).post("/v1/roleplay/transcribe", files=AUDIO).status_code == 503


def test_returns_the_text(monkeypatch):
    monkeypatch.setenv("ROLEPLAY_STT_MODEL", "some-model")
    monkeypatch.setattr(stt, "transcribe", lambda audio: "hello there")
    response = TestClient(app).post("/v1/roleplay/transcribe", files=AUDIO)
    assert response.json() == {"text": "hello there"}


def test_the_startup_model_is_reused_when_the_names_match(monkeypatch):
    startup = object()
    monkeypatch.setattr(stt, "get_model", lambda: startup)
    monkeypatch.setenv("WHISPER_MODEL", "small")
    stt._model.cache_clear()
    assert stt._model("small") is startup
    stt._model.cache_clear()


def test_the_model_is_loaded_at_startup_only_when_switched_on(monkeypatch):
    loaded = []
    monkeypatch.setattr(stt, "_model", loaded.append)
    monkeypatch.delenv("ROLEPLAY_STT_MODEL", raising=False)
    stt.load()
    monkeypatch.setenv("ROLEPLAY_STT_MODEL", "some-model")
    stt.load()
    assert loaded == ["some-model"]
