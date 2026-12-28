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
