import asyncio

import httpx
import pytest

from app.roleplay.config import Settings
from app.roleplay.llm import providers
from app.roleplay.llm.providers import FreeLLMProvider, ProviderError, build_router, freellm_allowed


def _patch_client(monkeypatch, handler):
    real = httpx.AsyncClient

    def factory(*args, **kwargs):
        kwargs["transport"] = httpx.MockTransport(handler)
        return real(*args, **kwargs)

    monkeypatch.setattr(providers.httpx, "AsyncClient", factory)


def test_posts_to_chat_completions_with_key(monkeypatch):
    seen = {}

    def handler(request):
        seen["url"] = str(request.url)
        seen["auth"] = request.headers["authorization"]
        return httpx.Response(200, json={"choices": [{"message": {"content": '{"ok": true}'}}]})

    _patch_client(monkeypatch, handler)
    p = FreeLLMProvider("k-123", "http://gw.test/v1/", "auto", 5)
    out = asyncio.run(p.complete("sys", "user", 100))
    assert out == '{"ok": true}'
    assert seen["url"] == "http://gw.test/v1/chat/completions"
    assert seen["auth"] == "Bearer k-123"


def test_failure_does_not_leak_key(monkeypatch):
    _patch_client(monkeypatch, lambda request: httpx.Response(401, json={"error": "no"}))
    p = FreeLLMProvider("secret-key", "http://gw.test/v1", "auto", 5)
    with pytest.raises(ProviderError) as e:
        asyncio.run(p.complete("s", "u", 10))
    assert "secret-key" not in str(e.value)
    assert "gw.test" not in str(e.value)


def test_build_router_uses_freellm_only_with_key_and_order():
    base = dict(provider_order=("freellm",), freellm_api_key="k", app_env="development")
    names = [p.name for p in build_router(Settings(**base)).providers]
    assert names == ["freellm"]
    no_key = Settings(provider_order=("freellm",), app_env="development")
    assert all(p.name != "freellm" for p in build_router(no_key).providers)


@pytest.mark.parametrize("env", ["", "production", "staging"])
def test_build_router_skips_freellm_outside_development(env):
    settings = Settings(provider_order=("freellm",), freellm_api_key="k", app_env=env)
    assert build_router(settings).providers == []


def test_freellm_envs_lets_the_team_allow_staging_but_never_production():
    listed = ("development", "staging", "production")
    assert freellm_allowed(Settings(app_env="staging", freellm_envs=listed))
    assert not freellm_allowed(Settings(app_env="staging"))  # default list is development only
    assert not freellm_allowed(Settings(app_env="production", freellm_envs=listed))
    assert not freellm_allowed(Settings(app_env="", freellm_envs=listed))
