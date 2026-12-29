from fastapi.testclient import TestClient

from app.core.audio import AudioConversionError
from app.core.transcribe import Transcript, Word
from app.main import app
from app.routers import speech_analyzer

# No "with" block: startup does not run, so no model is downloaded.
client = TestClient(app)
FILES = {"file": ("clip.webm", b"fake audio", "audio/webm")}


def test_transcribe_returns_words(monkeypatch):
    result = Transcript(text="Um, hi.", words=[Word("Um,", 0.0, 0.4, 0.5)], duration=1.0)
    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(speech_analyzer, "transcribe", lambda wav, vad_filter: result)

    response = client.post("/speech/transcribe", files=FILES)

    assert response.status_code == 200
    assert response.json()["words"][0]["word"] == "Um,"


def test_transcribe_rejects_bad_audio(monkeypatch):
    def fail(source, target):
        raise AudioConversionError("Could not read the audio file.")

    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", fail)

    response = client.post("/speech/transcribe", files=FILES)

    assert response.status_code == 400


def test_wav_returns_the_converted_audio(monkeypatch):
    def convert(source, target):
        target.write_bytes(b"RIFFwav")
        return target

    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", convert)

    response = client.post("/speech/wav", files=FILES)

    assert response.status_code == 200
    assert response.content == b"RIFFwav"
    assert response.headers["content-type"] == "audio/wav"


def test_fluency_returns_the_transcript_and_measures(monkeypatch):
    words = [Word("Um,", 0.0, 0.4, 0.9), Word("I", 0.5, 0.7, 0.9), Word("agree.", 0.8, 1.2, 0.9)]
    result = Transcript(text="Um, I agree.", words=words, duration=1.5)
    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(speech_analyzer, "transcribe", lambda wav, vad_filter: result)

    response = client.post("/speech/fluency", files=FILES)

    assert response.status_code == 200
    body = response.json()
    assert body["transcript"]["text"] == "Um, I agree."
    assert {"wpm", "fillers", "pauses", "band", "details", "feedback"} <= body["fluency"].keys()
