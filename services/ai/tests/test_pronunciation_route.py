from fastapi.testclient import TestClient

from app.core import pronunciation as model
from app.core.transcribe import Transcript, Word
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


def test_read_aloud_scores_the_given_text_with_times_from_the_recording(monkeypatch):
    words = [Word("The", 0.0, 0.2, 0.9), Word("cache.", 0.2, 0.7, 0.9)]
    heard = Transcript(text="The cache.", words=words, duration=0.7)
    result = {"score": 80, "words": [{"word": "the", "index": 0}, {"word": "cache", "index": 1}]}

    monkeypatch.setenv("PRONUNCIATION_ENABLED", "true")
    monkeypatch.setattr(pronunciation, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(pronunciation, "transcribe", lambda wav: heard)
    monkeypatch.setattr(pronunciation, "analyze_pronunciation", lambda wav, text: result)

    data = {"text": "The cache.", "read_aloud": "true"}
    response = client.post("/v1/speech/pronunciation", files=FILES, data=data)

    assert response.status_code == 200
    assert response.json()["referenceText"] == "The cache."
    assert response.json()["words"][1]["start"] == 0.2


def test_read_aloud_misheard_words_still_get_their_place_in_the_recording():
    words = [
        Word("You", 0.0, 0.3, 0.9),  # "We" heard as "You"
        Word("will", 0.3, 0.5, 0.9),
        Word("deploy", 0.5, 1.0, 0.9),
        Word("the", 1.0, 1.1, 0.9),
        Word("new", 1.1, 1.3, 0.9),
        Word("Barshan", 1.3, 1.9, 0.9),  # "version"
        Word("to", 1.9, 2.0, 0.9),
        Word("the", 2.0, 2.1, 0.9),
        Word("Sar", 2.1, 2.4, 0.9),  # "server" heard as two words
        Word("bar", 2.4, 2.7, 0.9),
        Word("tonight.", 2.7, 3.2, 0.9),
    ]
    times = pronunciation._read_times("We will deploy the new version to the server tonight.", words)

    assert times[0] == (0.0, 0.3)
    assert times[5] == (1.3, 1.9)
    assert times[8] == (2.1, 2.7)
    assert times[9] == (2.7, 3.2)


def test_read_aloud_word_with_nothing_heard_gets_no_time():
    words = [Word("Please", 0.0, 0.4, 0.9), Word("review", 0.4, 0.9, 0.9), Word("it.", 0.9, 1.1, 0.9)]
    times = pronunciation._read_times("Please review my branch it.", words)

    assert 2 not in times and 3 not in times
    assert times[4] == (0.9, 1.1)
