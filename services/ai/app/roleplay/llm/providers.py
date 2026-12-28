"""LLM providers (Gemini, Groq, FreeLLMAPI) over plain HTTP, and a router with fallback."""

from __future__ import annotations

import json
import logging
import re
from typing import Protocol, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from ..config import Settings

log = logging.getLogger("engine.llm")

T = TypeVar("T", bound=BaseModel)


class ProviderError(Exception):
    """A provider call failed (timeout, 429, 5xx, network). Try the next provider."""


class AllProvidersFailed(Exception):
    """Every configured provider failed or returned unusable output."""


def _describe(e: Exception) -> str:
    """Error kind plus HTTP status, never the URL or headers (they can carry the key)."""
    if isinstance(e, httpx.HTTPStatusError):
        return f"HTTP {e.response.status_code}"
    return type(e).__name__


class LLMProvider(Protocol):
    name: str

    async def complete(self, system: str, user: str, max_tokens: int) -> str: ...


class GeminiProvider:
    name = "gemini"

    def __init__(self, api_key: str, model: str, timeout: float):
        self.api_key, self.model, self.timeout = api_key, model, timeout

    async def complete(self, system: str, user: str, max_tokens: int) -> str:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        body = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "maxOutputTokens": max_tokens,
                "temperature": 0.8,
            },
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                r = await client.post(url, json=body, headers={"x-goog-api-key": self.api_key})
                r.raise_for_status()
                data = r.json()
            return data["candidates"][0]["content"]["parts"][0]["text"]
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
            # Never include the URL/headers in the message (they can carry the key).
            raise ProviderError(f"gemini: {_describe(e)}") from None


class GroqProvider:
    name = "groq"

    def __init__(self, api_key: str, model: str, timeout: float):
        self.api_key, self.model, self.timeout = api_key, model, timeout

    async def complete(self, system: str, user: str, max_tokens: int) -> str:
        body = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "response_format": {"type": "json_object"},
            "max_tokens": max_tokens,
            "temperature": 0.8,
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                r = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    json=body,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                )
                r.raise_for_status()
                data = r.json()
            return data["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
            raise ProviderError(f"groq: {_describe(e)}") from None


class FreeLLMProvider:
    """FreeLLMAPI (https://github.com/tashfeenahmed/freellmapi) or any other OpenAI-compatible router.

    It is a router you run yourself that holds the free-tier keys of many AI providers behind one address and one key.
    Set FREELLM_API_KEY (the unified key from its dashboard), and FREELLM_BASE_URL / FREELLM_MODEL if they differ
    from the defaults, then put "freellm" in LLM_PROVIDER_ORDER. Free tiers can be slow: raise LLM_TIMEOUT_SECONDS.
    """

    name = "freellm"

    def __init__(self, api_key: str, base_url: str, model: str, timeout: float):
        self.api_key, self.base_url, self.model, self.timeout = api_key, base_url.rstrip("/"), model, timeout

    async def complete(self, system: str, user: str, max_tokens: int) -> str:
        body = {
            "model": self.model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "response_format": {"type": "json_object"},
            "max_tokens": max_tokens,
            "temperature": 0.8,
        }
        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                r = await client.post(
                    f"{self.base_url}/chat/completions",
                    json=body,
                    headers={"Authorization": f"Bearer {self.api_key}"},
                )
                r.raise_for_status()
                data = r.json()
            return data["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as e:
            # Never include the URL/headers in the message (they can carry the key).
            raise ProviderError(f"freellm: {_describe(e)}") from None


def extract_json(raw: str) -> dict:
    """Parse a JSON object, tolerating markdown fences or text around it."""
    text = raw.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end == -1 or end < start:
        raise ValueError("no JSON object found")
    return json.loads(text[start : end + 1])


class LLMRouter:
    """Tries providers in order. Invalid output gets one retry, then the next provider."""

    def __init__(self, providers: list[LLMProvider]):
        self.providers = providers

    @property
    def available(self) -> bool:
        return bool(self.providers)

    async def generate(self, system: str, user: str, model_cls: type[T], max_tokens: int = 400) -> tuple[T, str]:
        for provider in self.providers:
            for attempt in (1, 2):
                try:
                    raw = await provider.complete(system, user, max_tokens)
                except ProviderError as e:
                    log.warning("provider failed: %s", e)
                    break  # next provider; retrying a failing provider wastes quota
                try:
                    return model_cls.model_validate(extract_json(raw)), provider.name
                except (ValueError, ValidationError):
                    log.warning("invalid output from %s (attempt %d)", provider.name, attempt)
        raise AllProvidersFailed()


def freellm_allowed(settings: Settings) -> bool:
    """FreeLLMAPI is for the test phase: APP_ENV must be in FREELLM_ENVS (default "development"). Never "production"."""
    return settings.app_env not in ("", "production") and settings.app_env in settings.freellm_envs


def build_router(settings: Settings) -> LLMRouter:
    providers: list[LLMProvider] = []
    for name in settings.provider_order:
        if name == "gemini" and settings.gemini_api_key:
            providers.append(
                GeminiProvider(settings.gemini_api_key, settings.gemini_model, settings.llm_timeout_seconds)
            )
        elif name == "groq" and settings.groq_api_key:
            providers.append(GroqProvider(settings.groq_api_key, settings.groq_model, settings.llm_timeout_seconds))
        elif name == "freellm" and settings.freellm_api_key and freellm_allowed(settings):
            providers.append(
                FreeLLMProvider(
                    settings.freellm_api_key,
                    settings.freellm_base_url,
                    settings.freellm_model,
                    settings.llm_timeout_seconds,
                )
            )
    return LLMRouter(providers)
