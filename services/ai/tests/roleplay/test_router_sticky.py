import asyncio
import logging

from pydantic import BaseModel

from app.roleplay.llm.providers import AllProvidersFailed, LLMRouter, ProviderError, estimate_tokens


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
