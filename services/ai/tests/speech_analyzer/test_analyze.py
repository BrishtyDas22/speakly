from fastapi.testclient import TestClient

from app.core.grammar import GrammarResult, GrammarUnavailable
from app.core.transcribe import Transcript, Word
from app.main import app
from app.routers import speech_analyzer
from app.speech_analyzer import analyze

client = TestClient(app)
FILES = {"file": ("clip.webm", b"fake audio", "audio/webm")}
FORM = {"topic": "Your hometown", "description": "Where you grew up.", "questions": '["What is it called?"]'}

TEXT = "My hometown is Sylhet. It is famous for tea. I like the food there."


def transcript() -> Transcript:
    words = [
        Word("My", 0.0, 0.3, 0.9),
        Word("um", 1.5, 1.8, 0.8),
        Word("hometown", 1.9, 2.4, 0.9),
        Word("is", 2.5, 2.7, 0.9),
        Word("Sylhet", 2.8, 3.2, 0.9),
    ]
    return Transcript(text=TEXT, words=words, duration=30.0)


def fake_embed(texts):
    return [[1.0, 0.0] if "hometown" in t.lower() or "sylhet" in t.lower() else [0.0, 1.0] for t in texts]


def fake_relevance(text, references):
    return real_measure(text, references, fake_embed)


real_measure = analyze.measure_relevance


def patch_checks(monkeypatch):
    monkeypatch.setattr(
        analyze, "check_grammar", lambda text: GrammarResult(word_count=14, sentence_count=3, error_free_pct=100.0)
    )
    monkeypatch.setattr(analyze, "measure_relevance", fake_relevance)


def test_the_report_has_every_field_the_web_report_needs(monkeypatch):
    patch_checks(monkeypatch)

    report = analyze.analyze_answer(transcript(), "Your hometown", "", ["What is it called?"])

    assert set(report) >= {
        "ielts",
        "toefl",
        "level",
        "criteria",
        "skills",
        "toeflDetail",
        "cefrDetail",
        "fixes",
        "feedback",
        "timedWords",
    }
    assert set(report["skills"]) == {
        "tune",
        "fluency",
        "relevance",
        "pronunciation",
        "grammar",
        "vocabulary",
        "politeness",
        "confidence",
    }
    assert set(report["criteria"]) == {"fluency", "lexical", "grammar", "pronunciation"}
    assert [f["title"] for f in report["feedback"]] == [
        "Overall", "Grammar", "Vocabulary", "Staying on topic", "Your strongest area",
    ]  # fmt: skip
    assert report["ielts"] is not None
    assert all({"score", "reason"} <= set(s) for s in report["skills"].values())


def test_endpoint_returns_the_report(monkeypatch):
    patch_checks(monkeypatch)
    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(speech_analyzer, "transcribe", lambda wav, vad_filter: transcript())

    response = client.post("/speech/analyze", files=FILES, data=FORM)

    assert response.status_code == 200
    assert response.json()["timedWords"][0]["word"] == "My"


def test_endpoint_says_503_when_the_grammar_checker_is_down(monkeypatch):
    def down(text):
        raise GrammarUnavailable("down")

    monkeypatch.setattr(analyze, "check_grammar", down)
    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(speech_analyzer, "transcribe", lambda wav, vad_filter: transcript())

    assert client.post("/speech/analyze", files=FILES, data=FORM).status_code == 503


def test_endpoint_rejects_a_recording_without_speech(monkeypatch):
    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(speech_analyzer, "transcribe", lambda wav, vad_filter: Transcript("", [], 3.0))

    response = client.post("/speech/analyze", files=FILES, data=FORM)

    assert response.status_code == 422
    assert "No speech" in response.json()["detail"]


def test_endpoint_rejects_bad_questions():
    response = client.post("/speech/analyze", files=FILES, data={"topic": "x", "questions": "not json"})

    assert response.status_code == 422


def test_what_is_not_measured_has_a_fixed_value_and_says_so(monkeypatch):
    patch_checks(monkeypatch)

    report = analyze.analyze_answer(transcript(), "Your hometown", "", [])

    assert report["notEstimated"] == ["fluency", "pronunciation", "tune", "politeness", "confidence"]
    assert report["criteria"]["fluency"] == report["criteria"]["pronunciation"] == 6.0
    for name in report["notEstimated"]:
        assert report["skills"][name] == {"score": 67, "reason": "Not measured yet."}
    assert report["skills"]["grammar"]["reason"] != "Not measured yet."
    assert report["skills"]["relevance"]["reason"] != "Not measured yet."


def test_the_overall_level_is_worked_out_with_the_fixed_values(monkeypatch):
    patch_checks(monkeypatch)

    report = analyze.analyze_answer(transcript(), "Your hometown", "", [])

    assert 4 <= report["ielts"] <= 9
    assert report["level"] is not None
    assert report["toeflDetail"]["delivery"] is not None  # (6.0 + 6.0) / 2
    assert report["feedback"][0]["title"] == "Overall"
    assert "Your estimated level is" in report["feedback"][0]["text"]


def test_fluency_counts_come_from_the_fluency_code(monkeypatch):
    patch_checks(monkeypatch)

    fluency = analyze.analyze_answer(transcript(), "t", "", [])["fixes"]["fluency"]

    assert fluency["fillers"] == 1  # "um"
    assert fluency["longPauses"] == 1  # the gap between "My" and "um"
    assert fluency["wpm"] > 0
    assert fluency["linkers"] == []


def test_skill_reasons_end_with_one_full_stop(monkeypatch):
    patch_checks(monkeypatch)

    skills = analyze.analyze_answer(transcript(), "Your hometown", "", [])["skills"]

    assert not skills["grammar"]["reason"].endswith("..")
    assert not skills["vocabulary"]["reason"].endswith("..")


def test_the_overall_card_does_not_name_a_stand_in_criterion(monkeypatch):
    patch_checks(monkeypatch)

    feedback = analyze.analyze_answer(transcript(), "Your hometown", "", [])["feedback"]

    text = " ".join(f["text"] for f in feedback if f["title"] in ("Overall", "Your strongest area"))
    assert "fluency" not in text.lower()
    assert "pronunciation" not in text.lower()


def test_a_few_dots_from_a_silent_recording_are_not_speech():
    dots = [Word("...", 0.0, 2.0, 0.0), Word("...", 33.0, 35.0, 0.0)]

    assert analyze.has_speech(Transcript(text="... ...", words=dots, duration=35.0)) is False


def test_real_words_count_as_speech():
    short = [Word("Yes", 0.0, 0.3, 0.9), Word("okay", 0.4, 0.8, 0.9)]
    assert analyze.has_speech(Transcript(text="Yes okay", words=short, duration=1.0)) is False  # only 2 words
    words = [Word(w, i, i + 0.5, 0.9) for i, w in enumerate("I like my hometown very much".split())]
    assert analyze.has_speech(Transcript(text="I like my hometown very much", words=words, duration=5.0)) is True


def test_endpoint_rejects_a_recording_with_only_dots(monkeypatch):
    dots = [Word("...", 0.0, 2.0, 0.0), Word("...", 33.0, 35.0, 0.0)]
    monkeypatch.setattr(speech_analyzer, "to_wav_16k_mono", lambda source, target: target)
    monkeypatch.setattr(speech_analyzer, "transcribe", lambda wav, vad_filter: Transcript("... ...", dots, 35.0))

    response = client.post("/speech/analyze", files=FILES, data=FORM)

    assert response.status_code == 422
    assert "No speech" in response.json()["detail"]
