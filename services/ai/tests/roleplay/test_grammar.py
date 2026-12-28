from .conftest import FakeProvider, make_engine

BODY = {"level": "B1", "items": [{"id": 0, "said": "I did not slept.", "corrected": "I did not sleep."}]}


def test_lessons_come_back_without_uncheckable_drills(client_for):
    lesson = {
        "id": 0,
        "valid": True,
        "rule": "Base verb after did not",
        "drills": [{"sentence": "He did not ___.", "answer": "go"}, {"sentence": "No blank here.", "answer": "x"}],
    }
    provider = FakeProvider({"items": [lesson, {**lesson, "id": 9}]})
    res = client_for(make_engine(provider)).post("/v1/roleplay/grammar", json=BODY)
    items = res.json()["items"]
    assert [i["id"] for i in items] == [0]
    assert [d["answer"] for d in items[0]["drills"]] == ["go"]
