import asyncio
import logging

from pydantic import BaseModel

from app.roleplay.llm import providers
from app.roleplay.llm.providers import AllProvidersFailed, LLMRouter, ProviderError, estimate_tokens
from tests.roleplay.conftest import LONG, FakeProvider, make_engine, next_body, next_payload


class Ok(BaseModel):
    ok: bool


class Fake:
    """Answers {"ok": true}, or raises ProviderError while `down` is set."""

    def __init__(self, name):
        self.name = name
        self.down = False
        self.calls = 0

    async def complete(self, system, user, max_tokens):
        self.calls += 1
        if self.down:
            raise ProviderError(f"{self.name}: HTTP 429")
        return '{"ok": true}'


def run(router, key=None):
    return asyncio.run(router.generate("sys", "user", Ok, sticky_key=key))


def test_without_a_key_the_order_never_changes():
    a, b = Fake("a"), Fake("b")
    router = LLMRouter([a, b])
    a.down = True
    assert run(router)[1] == "b"
    a.down = False
    assert run(router)[1] == "a"  # no memory: the first provider is tried again


def test_a_chat_stays_on_the_provider_that_answered_it():
    a, b = Fake("a"), Fake("b")
    router = LLMRouter([a, b])
    a.down = True
    assert run(router, "chat-1")[1] == "b"  # a is limited, b takes over
    a.down = False
    calls_a = a.calls
    assert run(router, "chat-1")[1] == "b"  # a is back, but the chat stays on b
    assert a.calls == calls_a  # a was not even asked
    assert run(router, "chat-2")[1] == "a"  # a new chat starts from the top of the list again


def test_the_chat_moves_on_when_its_provider_fails_and_logs_the_switch(caplog):
    a, b = Fake("a"), Fake("b")
    router = LLMRouter([a, b])
    assert run(router, "chat-1")[1] == "a"
    a.down = True
    with caplog.at_level(logging.INFO, logger="engine.llm"):
        assert run(router, "chat-1")[1] == "b"
    assert any("chat switched provider: a -> b" in r.message for r in caplog.records)
    a.down = False
    assert run(router, "chat-1")[1] == "b"  # b is now the preferred one


def test_nothing_left_still_raises():
    a = Fake("a")
    a.down = True
    router = LLMRouter([a])
    try:
        run(router, "chat-1")
    except AllProvidersFailed:
        return
    raise AssertionError("expected AllProvidersFailed")


def test_the_router_remembers_a_limited_number_of_chats(monkeypatch):
    from app.roleplay.llm import providers

    monkeypatch.setattr(providers, "STICKY_MAX", 3)
    router = LLMRouter([Fake("a")])
    for i in range(6):
        run(router, f"chat-{i}")
    assert len(router._sticky) == 3
    assert "chat-0" not in router._sticky


def test_the_log_has_provider_and_size_but_no_text(caplog):
    router = LLMRouter([Fake("a")])
    with caplog.at_level(logging.INFO, logger="engine.llm"):
        asyncio.run(router.generate("secret system text", "secret learner text", Ok))
    line = next(r.message for r in caplog.records if "llm ok" in r.message)
    assert "provider=a" in line and "prompt_tokens~" in line
    assert "secret" not in line


def test_the_token_estimate_is_about_four_characters_per_token():
    assert estimate_tokens("a" * 400, "b" * 400) == 200


def test_a_preference_is_forgotten_after_30_minutes(monkeypatch):
    clock = [1000.0]
    monkeypatch.setattr(providers.time, "monotonic", lambda: clock[0])
    a, b = Fake("a"), Fake("b")
    router = LLMRouter([a, b])
    a.down = True
    assert run(router, "chat-1")[1] == "b"
    a.down = False
    clock[0] += 29 * 60
    assert run(router, "chat-1")[1] == "b"  # still within 30 minutes
    clock[0] += 31 * 60
    assert run(router, "chat-1")[1] == "a"  # forgotten: the order we chose comes back


# ---- engine level: two chats on the SAME scenario (Surprise Me gives many learners the same topic) ----
def _post(client_for, engine, session_id=None):
    body = next_body(LONG, 30.0)
    if session_id:
        body["session_id"] = session_id
    return client_for(engine).post("/v1/roleplay/next-question", json=body).json()["meta"]["provider"]


def test_two_chats_on_one_scenario_do_not_share_a_preference(client_for):
    # gemini fails once (chat s1 falls back to groq), then works again.
    gemini = FakeProvider(ProviderError("gemini: HTTP 429"), next_payload(), name="gemini")
    groq = FakeProvider(next_payload(), name="groq")
    engine = make_engine(gemini, groq)
    assert _post(client_for, engine, "s1") == "groq"  # s1 falls back
    assert _post(client_for, engine, "s2") == "gemini"  # another chat, same scenario: our order, gemini first
    assert _post(client_for, engine, "s1") == "groq"  # s1 stays on groq


def test_without_a_session_id_nothing_is_remembered(client_for):
    gemini = FakeProvider(ProviderError("gemini: HTTP 429"), next_payload(), name="gemini")
    groq = FakeProvider(next_payload(), name="groq")
    engine = make_engine(gemini, groq)
    assert _post(client_for, engine) == "groq"
    assert _post(client_for, engine) == "gemini"  # no key, so the chosen order is used again
