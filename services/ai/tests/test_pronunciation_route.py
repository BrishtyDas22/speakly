from fastapi.testclient import TestClient

from app.core import pronunciation as model
from app.main import app
from app.routers import pronunciation

# No "with" block: startup does not run, so no model is downloaded.
client = TestClient(app)
FILES = {"file": ("clip.webm", b"fake audio", "audio/webm")}


def test_practice_text_is_checked_without_transcribing(monkeypatch):
    def transcribe(wav):
        raise AssertionError("Whisper must not run when the text is given")

    monkeypatch.setenv("PRONUNCIATION_ENABLED", "true")
    monkeypatch.setattr(pronunciation, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(pronunciation, "transcribe", transcribe)
    monkeypatch.setattr(pronunciation, "analyze_pronunciation", lambda wav, text: {"score": 90, "words": []})

    response = client.post("/v1/speech/pronunciation", files=FILES, data={"text": "think"})

    assert response.status_code == 200
    assert response.json()["referenceText"] == "think"
    assert response.json()["score"] == 90


def test_model_loads_at_startup_only_when_switched_on(monkeypatch):
    loaded = []
    monkeypatch.setattr(model, "_load", lambda: loaded.append(True))

    monkeypatch.delenv("PRONUNCIATION_ENABLED", raising=False)
    model.load()
    assert loaded == []
    assert client.post("/v1/speech/pronunciation", files=FILES).status_code == 503

    monkeypatch.setenv("PRONUNCIATION_ENABLED", "true")
    model.load()
    assert loaded == [True]
