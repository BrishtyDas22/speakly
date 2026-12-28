from .conftest import FakeProvider, make_engine

BODY = {"level": "B1", "words": [{"word": "Good", "sentences": ["The plan is good."]}]}


def test_alternatives_come_back_only_for_the_asked_words(client_for):
    item = {"word": "good", "alternatives": [{"word": "solid", "example": "The plan is solid."}]}
    provider = FakeProvider({"items": [item, {**item, "word": "bad"}]})
    res = client_for(make_engine(provider)).post("/v1/roleplay/alternatives", json=BODY)
    assert [(i["word"], i["alternatives"][0]["word"]) for i in res.json()["items"]] == [("good", "solid")]
    assert provider.calls == 1
