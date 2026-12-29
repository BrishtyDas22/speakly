from fastapi.testclient import TestClient

from app.main import app
from app.routers import pronunciation

# No "with" block: startup does not run, so no model is downloaded.
client = TestClient(app)
FILES = {"file": ("clip.webm", b"fake audio", "audio/webm")}


def test_practice_text_is_checked_without_transcribing(monkeypatch):
    def transcribe(wav):
        raise AssertionError("Whisper must not run when the text is given")

    monkeypatch.setattr(pronunciation, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(pronunciation, "transcribe", transcribe)
    monkeypatch.setattr(pronunciation, "analyze_pronunciation", lambda wav, text: {"score": 90, "words": []})

    response = client.post("/v1/speech/pronunciation", files=FILES, data={"text": "think"})

    assert response.status_code == 200
    assert response.json()["referenceText"] == "think"
    assert response.json()["score"] == 90
