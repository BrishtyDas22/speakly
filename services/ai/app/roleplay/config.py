"""Settings read from environment variables (and a local .env file)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


def _float(name: str, default: float) -> float:
    try:
        return float(os.environ.get(name, default))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    gemini_api_key: str = ""
    groq_api_key: str = ""
    # FreeLLMAPI (or any OpenAI-compatible router). Used only when "freellm" is in LLM_PROVIDER_ORDER and a key is set.
    freellm_envs: tuple[str, ...] = ("development",)  # APP_ENV values where FreeLLMAPI may be used ("production" never)
    app_env: str = ""  # "development" on a developer PC. FreeLLMAPI is skipped in any other environment.
    freellm_api_key: str = ""
    freellm_base_url: str = "http://localhost:3001/v1"
    freellm_model: str = "auto"
    provider_order: tuple[str, ...] = ("gemini", "groq")
    gemini_model: str = "gemini-3.5-flash-lite"
    groq_model: str = "llama-3.3-70b-versatile"
    llm_timeout_seconds: float = 8.0
    service_key: str = ""
    min_explain_seconds: int = 25
    # The speaking-time rule is also met by saying enough words (about 25 s at 130 words per minute),
    # so a fast speaker with a full answer is not nudged for being quick.
    min_explain_words: int = 55
    max_nudges_per_question: int = 2
    # Used only when the LLM is unavailable and the engine decides on its own.
    fallback_min_words: int = 20
    min_short_words: int = 4
    topic_min_chars: int = 3
    topic_max_chars: int = 200


@lru_cache
def get_settings() -> Settings:
    order = os.environ.get("LLM_PROVIDER_ORDER", "gemini,groq")
    return Settings(
        gemini_api_key=os.environ.get("GEMINI_API_KEY", "").strip(),
        groq_api_key=os.environ.get("GROQ_API_KEY", "").strip(),
        app_env=os.environ.get("APP_ENV", "").strip().lower(),
        freellm_envs=tuple(
            e.strip().lower() for e in os.environ.get("FREELLM_ENVS", "development").split(",") if e.strip()
        ),
        freellm_api_key=os.environ.get("FREELLM_API_KEY", "").strip(),
        freellm_base_url=os.environ.get("FREELLM_BASE_URL", "").strip() or "http://localhost:3001/v1",
        freellm_model=os.environ.get("FREELLM_MODEL", "").strip() or "auto",
        provider_order=tuple(p.strip().lower() for p in order.split(",") if p.strip()),
        gemini_model=os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        groq_model=os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile"),
        llm_timeout_seconds=_float("LLM_TIMEOUT_SECONDS", 8.0),
        service_key=os.environ.get("ENGINE_SERVICE_KEY", "").strip(),
        min_explain_seconds=_int("MIN_EXPLAIN_SECONDS", 25),
        min_explain_words=_int("MIN_EXPLAIN_WORDS", 55),
        max_nudges_per_question=_int("MAX_NUDGES_PER_QUESTION", 2),
    )
