import httpx
from fastapi.testclient import TestClient

from app.core import coach
from app.core.fluency import count_repetitions, count_self_corrections, measure_pauses
from app.core.fluency_band import fluency_band
from app.core.fluency_evidence import build_details
from app.core.fluency_feedback import build_feedback
from app.core.transcribe import Word
from app.main import app

client = TestClient(app)  # no "with": startup does not run, so no model is loaded

TRANSCRIPT = "Umm, I I went to the market. On Monday, no wait, on Friday."
TIP = {
    "quote": "I went to the market",
    "better": "I visited the market",
    "explain": "Start once.",
    "practice": "Say it.",
}


def words(text: str, long_pause_after: int = -1) -> list[Word]:
    found, start = [], 0.0
    for index, token in enumerate(text.split()):
        found.append(Word(token, start, start + 0.3, 0.9))
        start += 2.5 if index == long_pause_after else 0.4
    return found


def test_details_name_the_words_behind_the_counts():
    said = words(TRANSCRIPT, long_pause_after=5)
    details = build_details(said, measure_pauses(said))

    assert details["repetitions"] == [{"phrase": "i", "times": 2, "at": [said[1].start]}]
    assert details["fillers"] == [{"word": "umm", "times": 1, "at": [0.0]}]
    assert details["selfCorrections"][0]["marker"] == "no wait"
    assert "Monday, no wait, on Friday." in details["selfCorrections"][0]["context"]
    pause = details["longPauses"][0]
    assert (pause["before"], pause["after"]) == ("went to the", "market. On Monday,")
    # The counts used by the band did not change.
    assert count_repetitions(said).total == 1
    assert count_self_corrections(said).total == 1


def test_summary_is_readable_english():
    said = words("however " + " ".join(f"w{i}" for i in range(40)), long_pause_after=10)
    from app.core.fluency import count_fillers, count_linkers, speaking_rate_wpm

    parts = (measure_pauses(said), count_fillers(said), count_repetitions(said), count_self_corrections(said))
    pauses, fillers, reps, fixes = parts
    linkers, wpm = count_linkers(said), speaking_rate_wpm(said)
    band = fluency_band(len(said), wpm, pauses, fillers, reps, fixes, linkers)
    summary = build_feedback(len(said), wpm, pauses, fillers, reps, fixes, linkers, band, []).summary

    assert "Strong point: comfortable speaking pace." in summary
    assert "To work on: 1 long pause (" in summary


def test_quote_must_be_in_the_transcript():
    assert coach.quote_in_transcript("i went to the MARKET!", TRANSCRIPT)
    assert not coach.quote_in_transcript("I went to the shop", TRANSCRIPT)
    assert not coach.quote_in_transcript("went to the mark", TRANSCRIPT)  # part of a word
    assert not coach.quote_in_transcript("", TRANSCRIPT)


def test_tip_targets_are_the_sentences_with_problems():
    assert coach.pick_targets(TRANSCRIPT, {}) == [
        ("Umm, I I went to the market.", [("filler", ["umm"]), ("repeated", ["i"])]),
        ("On Monday, no wait, on Friday.", [("self-correction", ["no wait"])]),
    ]


def test_advice_is_about_the_words_the_learner_said():
    tip = coach.advice("I I went home.", "I went home.", [("repeated", ["i"])])

    assert 'You said "i" more than once.' in tip["explain"]
    assert tip["practice"].endswith('"I went home."')
    assert coach.advice("I went home.", "I went home.", [("not linked", [])])["better"] == ""


def test_a_rewrite_with_new_facts_is_not_used():
    said = "Umm, I I went to the park with my friends. We play games."

    assert coach.faithful("I went to the park with my friends and we played games.", said)
    assert not coach.faithful("I went to a sunny beach and swam with many colourful ducks.", said)
    assert not coach.faithful("Umm, I went to the park with my friends.", said)
    assert coach.clean_speech(said) == "I went to the park with my friends. We play games."


def test_new_lines_split_sentences_and_short_pieces_join():
    lines = "Every morning I wake up at 7\nNo wait\nfirst I walk to the main road"

    assert coach.split_sentences(lines) == ["Every morning I wake up at 7 No wait", "first I walk to the main road"]


def test_either_method_can_find_an_answer():
    # One call missed question 1; the call for question 1 found it. 12 belongs to question 3.
    matched = [[], [5, 6, 7], [12, 13]]
    single = [[1, 2], [6, 11, 12], [12, 13]]
    assert coach.answer_starts(matched, single) == [1, 6, 12]
    # Sentences the first call gave to question 3 do not make question 2 "answered".
    assert coach.answer_starts([[], [], [1]], [[], [1], [1]]) == [None, None, 1]


def test_answers_run_until_the_next_one_starts():
    sentences = ["a.", "b.", "c.", "d."]

    assert coach.split_answers([None, 2, None], sentences) == [[], sentences, []]
    assert coach.split_answers([1, 3, None], sentences) == [["a.", "b."], ["c.", "d."], []]
    assert coach.split_answers([None, None], sentences) == [[], []]


def test_answers_mark_what_was_not_answered(monkeypatch):
    replies = iter(
        [
            '{"Q1": [1], "Q2": [], "Q3": [2, 7]}',
            "not json",  # the second look at question 2
            '{"better": "I went to the market."}',
            "{}",
        ]
    )
    monkeypatch.setattr(coach, "call_llm", lambda *args, **kwargs: next(replies))

    questions = ["a?", "b?", "c?"]
    answers = coach.make_answers(questions, coach.match_questions(TRANSCRIPT, questions))

    assert [a["answered"] for a in answers] == [True, False, True]
    assert answers[0]["better"] == "I went to the market."
    assert (answers[1]["said"], answers[1]["better"], answers[1]["add"]) == ("", "", [])
    assert answers[2]["better"] == "On Monday, no wait, on Friday."  # no rewrite: the cleaned words
    assert answers[0]["add"]


def _run(monkeypatch, post):
    monkeypatch.setattr(coach.httpx, "post", post)
    job = {"status": "running", "answered": None, "tips": None, "answers": None, "error": None, "seconds": {}}
    coach.run_job(job, TRANSCRIPT, ["a?"], {})
    return job


def test_llm_off_gives_a_failed_job(monkeypatch):
    def refuse(*args, **kwargs):
        raise httpx.ConnectError("refused")

    job = _run(monkeypatch, refuse)

    assert job["status"] == "failed"
    assert job["tips"] is None and job["answers"] is None
    assert job["error"] == "The coach is not available right now."


def test_bad_json_gives_a_failed_job(monkeypatch):
    def nonsense(url, **kwargs):
        body = {"choices": [{"message": {"content": "not json"}}]}
        return httpx.Response(200, json=body, request=httpx.Request("POST", url))

    job = _run(monkeypatch, nonsense)

    assert job["status"] == "failed"
    assert job["error"] == "The coach sent an unreadable reply."


def test_nothing_answered_stops_the_job(monkeypatch):
    calls = []
    empty = '{"Q1": [], "Q2": [], "sentences": []}'
    monkeypatch.setattr(coach, "call_llm", lambda *args, **kwargs: calls.append(1) or empty)
    job = {"status": "running", "answered": None, "tips": None, "answers": None, "error": None, "seconds": {}}
    coach.run_job(job, TRANSCRIPT, ["a?", "b?"], {})

    assert (job["status"], job["answered"], job["tips"], len(calls)) == ("done", [False, False], None, 3)


def test_coach_endpoints(monkeypatch):
    monkeypatch.setattr(coach, "start_job", lambda *args: "abc")
    body = {"transcript": TRANSCRIPT, "questions": ["a?"], "level": "B1", "details": {}}

    assert client.post("/speech/coach", json=body).json() == {"jobId": "abc"}
    assert client.post("/speech/coach", json={**body, "transcript": ""}).status_code == 422
    assert client.get("/speech/coach/unknown").status_code == 404
