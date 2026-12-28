from app.roleplay.llm.providers import ProviderError

from .conftest import FakeProvider, make_engine


def test_word_lookup(client_for):
    provider = FakeProvider({"say": "dih-VEL-uh-per", "meaning": "A person who writes software.", "example": "Hi."})
    res = client_for(make_engine(provider)).post("/v1/roleplay/word", json={"word": "developer"})
    assert res.status_code == 200
    assert res.json()["say"] == "dih-VEL-uh-per"


def test_only_one_word_is_accepted(client_for):
    res = client_for(make_engine(FakeProvider({}))).post("/v1/roleplay/word", json={"word": "two words"})
    assert res.status_code in (400, 422)


def test_no_provider_gives_503(client_for):
    res = client_for(make_engine(FakeProvider(ProviderError("429")))).post("/v1/roleplay/word", json={"word": "hi"})
    assert res.status_code == 503
