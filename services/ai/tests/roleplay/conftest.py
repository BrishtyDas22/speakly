import json
import random

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.roleplay.config import Settings
from app.roleplay.engine import Engine
from app.roleplay.llm.providers import LLMRouter
from app.roleplay.topics import TopicPool
from app.routers.roleplay import get_engine


class FakeProvider:
    """Returns queued responses (str/dict) or raises queued exceptions; repeats the last one."""

    def __init__(self, *responses, name="fake"):
        self.name = name
        self.responses = list(responses)
        self.calls = 0

    async def complete(self, system, user, max_tokens):
        self.calls += 1
        item = self.responses[min(self.calls - 1, len(self.responses) - 1)]
        if isinstance(item, Exception):
            raise item
        return item if isinstance(item, str) else json.dumps(item)


def make_engine(*providers, **settings):
    s = Settings(**settings)
    return Engine(LLMRouter(list(providers)), s, TopicPool(), random.Random(1))


@pytest.fixture
def client_for():
    def _make(engine: Engine, **_):
        app.dependency_overrides[get_engine] = lambda: engine
        return TestClient(app)

    yield _make
    app.dependency_overrides.clear()


# canned LLM payloads
def next_payload(
    quality="ok", has_reason=True, nudge="Why do you prefer villages?", nxt="What do you do in the evenings?"
):
    return {
        "answer_quality": quality,
        "has_reason": has_reason,
        "reaction": "I see.",
        "nudge": {"text": nudge, "hint": "why the learner prefers villages"},
        "next_question": {"text": nxt, "type": "explain", "hint": "evening routine"} if nxt else None,
    }


SCENARIO = {
    "setting": "A chat",
    "ai_role": "Friend",
    "user_role": "Friend",
    "goal": "Talk",
    "level": "B1",
    "listener": "friend",
}


def next_body(transcript, duration, **over):
    body = {
        "scenario": SCENARIO,
        "turn_index": 2,
        "total_turns": 5,
        "is_last_turn": False,
        "current_question": {
            "text": "Which do you prefer, city or village?",
            "type": "explain",
            "hint": "preference and reason",
            "min_seconds": 25,
        },
        "answer": {"transcript": transcript, "duration_s": duration},
        "nudges_used_this_question": 0,
        "history": [],
    }
    body.update(over)
    return body


LONG = (
    "I prefer living in a village because it is quiet and the air is clean, and also my family lives "
    "there so I can see them every day and help them with the farm work"
)
