from app.roleplay.engine import stage_for, type_for
from app.roleplay.llm.providers import ProviderError
from app.roleplay.topics import TopicPool
from tests.roleplay.conftest import FakeProvider, make_engine

SURPRISE_OK = {
    "scenario": {"setting": "A store", "ai_role": "x", "user_role": "y", "goal": "Get a refund"},
    "first_question": {"text": "Hello! How can I help you today?", "type": "explain", "hint": "the problem"},
}


def start(client_for, engine, **body):
    return client_for(engine).post("/v1/roleplay/start", json=body)


# ---- topics
def test_topic_pool_size_and_coverage():
    pool = TopicPool()
    assert len(pool.seeds) >= 100  # a big pool: regular learners should rarely see a repeat
    assert len({s.id for s in pool.seeds}) == len(pool.seeds)
    assert len({s.category for s in pool.seeds}) >= 8
    assert all(s.difficulty in ("A2", "B1", "B2") for s in pool.seeds)
    assert {s.listener for s in pool.seeds} <= {"client", "manager", "colleague", "friend"}


def test_pick_respects_exclusion():
    pool = TopicPool()
    exclude = [s.id for s in pool.seeds[:-1]]
    assert all(pool.pick(exclude).id == pool.seeds[-1].id for _ in range(10))
    # everything excluded: falls back to the full pool instead of failing
    assert pool.pick([s.id for s in pool.seeds]) is not None


# ---- stages
def test_stage_map():
    # 5 main questions: 2 warm-ups, 2 explanations, 1 ending
    assert [stage_for(i, 5) for i in range(1, 6)] == ["warm_up", "warm_up", "explanation", "explanation", "ending"]
    assert [type_for(stage_for(i, 5)) for i in range(1, 6)] == ["short", "short", "explain", "explain", "short"]


# ---- /start surprise
def test_surprise_start(client_for):
    r = start(client_for, make_engine(FakeProvider(SURPRISE_OK)), mode="surprise", total_turns=5).json()
    assert r["status"] == "accepted" and r["topic_id"].startswith("t_")
    q = r["first_question"]
    # the first question is a warm-up: short type, no speaking-time minimum
    assert q["type"] == "short" and q["min_seconds"] is None
    assert q["listener"] in ("client", "manager", "colleague", "friend")
    assert r["stage"] == "warm_up"
    # roles come from the seed, not from the LLM
    assert r["scenario"]["ai_role"] != "x"


def test_surprise_with_llm_down_still_starts(client_for):
    r = start(client_for, make_engine(FakeProvider(ProviderError("down"))), mode="surprise").json()
    assert r["status"] == "accepted" and r["meta"]["fallback"] is True and r["first_question"]["text"]


def test_surprise_excludes_recent(client_for):
    pool = TopicPool()
    keep = pool.seeds[10].id
    r = start(
        client_for,
        make_engine(FakeProvider(SURPRISE_OK)),
        mode="surprise",
        exclude_topic_ids=[s.id for s in pool.seeds if s.id != keep],
    ).json()
    assert r["topic_id"] == keep


def test_unknown_seed_is_400(client_for):
    r = start(client_for, make_engine(FakeProvider(SURPRISE_OK)), mode="surprise", seed_id="nope")
    assert r.status_code == 400 and r.json()["error"]["code"] == "INVALID_REQUEST"


# ---- /start custom
def test_custom_accepted(client_for):
    payload = {
        "status": "accepted",
        "normalized_topic": "Planning a trip",
        "listener": "friend",
        "scenario": {"setting": "Chat", "ai_role": "Friend", "user_role": "Friend", "goal": "Plan"},
        "first_question": {"text": "Where would you like to go?", "type": "explain", "hint": "a place"},
    }
    r = start(client_for, make_engine(FakeProvider(payload)), mode="custom", topic="trip with friends").json()
    assert r["status"] == "accepted" and r["topic_id"] == "custom" and r["topic_title"] == "Planning a trip"


def test_custom_needs_clarification_and_rejected(client_for):
    vague = {"status": "needs_clarification", "message": "More specific?", "suggestions": ["a", "b", "c", "d"]}
    r = start(client_for, make_engine(FakeProvider(vague)), mode="custom", topic="life").json()
    assert r["status"] == "needs_clarification" and len(r["suggestions"]) == 3

    bad = {"status": "rejected", "reason_code": "UNSAFE_TOPIC", "message": "No."}
    r = start(client_for, make_engine(FakeProvider(bad)), mode="custom", topic="something bad").json()
    assert r["status"] == "rejected" and r["reason_code"] == "UNSAFE_TOPIC"


def test_custom_length_validation_before_llm(client_for):
    p = FakeProvider(SURPRISE_OK)
    e = make_engine(p)
    assert start(client_for, e, mode="custom", topic="ab").status_code == 400
    assert start(client_for, e, mode="custom", topic="x" * 201).status_code == 400
    assert start(client_for, e, mode="custom").status_code == 400
    assert p.calls == 0


def test_custom_llm_down_blocklist_and_generic(client_for):
    e = make_engine(FakeProvider(ProviderError("down")))
    assert start(client_for, e, mode="custom", topic="how to make a bomb").json()["status"] == "rejected"
    ok = start(client_for, e, mode="custom", topic="my favourite football team").json()
    assert ok["status"] == "accepted" and ok["meta"]["fallback"] is True


def test_accepted_but_missing_question_uses_fallback(client_for):
    r = start(
        client_for,
        make_engine(FakeProvider({"status": "accepted", "normalized_topic": "x"})),
        mode="custom",
        topic="gardening",
    ).json()
    assert r["status"] == "accepted" and r["meta"]["fallback"] is True


# ---- auth / errors / health
def test_service_key_required_when_configured(client_for, monkeypatch):
    from app.main import app
    from app.roleplay.config import Settings, get_settings

    app.dependency_overrides[get_settings] = lambda: Settings(service_key="secret")
    c = client_for(make_engine(FakeProvider(SURPRISE_OK)))
    body = {"mode": "surprise"}
    assert c.post("/v1/roleplay/start", json=body).status_code == 401
    assert c.post("/v1/roleplay/start", json=body, headers={"X-Service-Key": "wrong"}).status_code == 401
    assert c.post("/v1/roleplay/start", json=body, headers={"X-Service-Key": "secret"}).status_code == 200
    assert c.get("/v1/roleplay/health").status_code == 200  # health needs no key


def test_validation_error_format(client_for):
    r = client_for(make_engine(FakeProvider(SURPRISE_OK))).post("/v1/roleplay/next-question", json={"x": 1})
    assert r.status_code == 400 and r.json()["error"]["code"] == "INVALID_REQUEST"


def test_health(client_for):
    r = client_for(make_engine(FakeProvider(SURPRISE_OK))).get("/v1/roleplay/health").json()
    assert r["status"] == "ok" and r["topics"] >= 50


def test_llm_null_fields_are_accepted(client_for):
    # Real LLMs return null for unused fields (the prompt allows it); that must not count as invalid output
    payload = {
        "status": "accepted",
        "normalized_topic": "Planning a trip with friends",
        "reason_code": None,
        "message": None,
        "suggestions": None,
        "listener": "friend",
        "scenario": {"setting": "A chat", "ai_role": "Friend", "user_role": "Friend", "goal": "Plan"},
        "first_question": {"text": "Where would you like to go?", "type": "short", "hint": None},
    }
    r = start(client_for, make_engine(FakeProvider(payload)), mode="custom", topic="Planning a trip").json()
    assert r["status"] == "accepted" and r["meta"]["fallback"] is False
