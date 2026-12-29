from app.roleplay.llm.providers import ProviderError

from .conftest import FakeProvider, make_engine

BODY = {"answers": [{"position": 2, "question": "Why do you like it?", "hint": "a reason", "answer": "It is nice."}]}


def test_one_call_returns_feedback_for_the_asked_questions(client_for):
    provider = FakeProvider(
        {
            "items": [
                {
                    "position": 2,
                    "shortfall": "No reason.",
                    "improve": "Add because.",
                    "example": "I like it because it is calm.",
                },
                {"position": 9, "shortfall": "x"},
            ]
        }
    )
    res = client_for(make_engine(provider)).post("/v1/roleplay/feedback", json=BODY)
    assert res.json()["items"] == [
        {
            "position": 2,
            "shortfall": "No reason.",
            "improve": "Add because.",
            "example": "I like it because it is calm.",
        }
    ]
    assert provider.calls == 1


def test_a_failing_provider_gives_no_items(client_for):
    res = client_for(make_engine(FakeProvider(ProviderError("429")))).post("/v1/roleplay/feedback", json=BODY)
    assert res.status_code == 200
    assert res.json() == {"items": [], "provider": "none"}
