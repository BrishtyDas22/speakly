import httpx

from app.speech_analyzer import vocabulary_check as vc

TEXT = "I did a big mistake. The office is good, good and good."


def test_repeated_words_leave_out_small_words():
    assert vc.repeated_words(TEXT) == [{"word": "good", "count": 3, "better": []}]


def test_only_words_that_were_said_are_kept():
    found = [
        {"said": "did", "better": "made", "why": "We make mistakes."},
        {"said": "never said", "better": "x"},
        {"said": "big", "better": "big"},
    ]
    items = vc.checked_items(TEXT, found)
    assert [(i["said"], i["sentence"]) for i in items] == [("did", "I did a big mistake.")]


def test_check_answer_uses_the_model(monkeypatch):
    answer = {"items": [{"said": "did", "better": "made"}], "repeated": [{"word": "good", "better": ["great"]}]}
    monkeypatch.setattr(vc, "ask_model", lambda user: answer)

    result = vc.check_answer(TEXT)

    assert result["aiChecked"] is True
    assert result["items"][0]["better"] == "made"
    assert result["repeated"][0]["better"] == ["great"]


def test_repeated_words_stay_when_no_model_answers(monkeypatch):
    monkeypatch.setattr(vc, "_targets", lambda: [("http://llm", "k", "m", 1.0)])

    def fail(*args, **kwargs):
        raise httpx.ConnectError("down")

    monkeypatch.setattr(vc.httpx, "post", fail)

    result = vc.check_answer(TEXT)

    assert result["aiChecked"] is False
    assert result["items"] == []
    assert result["repeated"][0]["word"] == "good"
