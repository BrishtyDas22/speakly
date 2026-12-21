"""The agreed session shape: 5 main questions, 2 nudges at most, topic cycle without repeats."""

from app.roleplay.config import Settings
from app.roleplay.topics import TopicPool
from tests.roleplay.conftest import LONG, FakeProvider, make_engine, next_body, next_payload


def post(client_for, engine, body):
    return client_for(engine).post("/v1/roleplay/next-question", json=body)


def test_default_nudge_cap_is_two():
    assert Settings().max_nudges_per_question == 2


def test_two_nudges_then_move_on(client_for):
    # no max_nudges in the request: the engine default (2) applies
    e = make_engine(FakeProvider(next_payload("no_reason", False)))
    short = "I like villages and I prefer them"
    for used, expected in ((0, "nudge"), (1, "nudge"), (2, "next")):
        r = post(client_for, e, next_body(short, 3.0, nudges_used_this_question=used)).json()
        assert r["decision"] == expected, used


def test_question_type_follows_position_not_the_llm(client_for):
    # the LLM claims every next question is "explain"; code decides by position
    payload = next_payload("ok", True)
    payload["next_question"]["type"] = "explain"
    e = make_engine(FakeProvider(payload))
    expected = {1: ("short", None), 2: ("explain", 25), 3: ("explain", 25), 4: ("short", None)}
    for turn, (qtype, secs) in expected.items():
        body = next_body(LONG, 30.0, turn_index=turn)
        body["current_question"] = {"text": f"Question number {turn}?", "type": "short", "min_seconds": None}
        r = post(client_for, e, body).json()
        assert r["decision"] == "next"
        assert (r["question"]["type"], r["question"]["min_seconds"]) == (qtype, secs), turn


def test_warm_up_needs_no_reason_or_time(client_for):
    e = make_engine(FakeProvider(next_payload("ok", False)))
    body = next_body("I usually drink tea in the morning", 3.0, turn_index=1)
    body["current_question"] = {"text": "What do you drink in the morning?", "type": "short", "min_seconds": None}
    assert post(client_for, e, body).json()["decision"] == "next"


def test_ending_question_completes_session(client_for):
    e = make_engine(FakeProvider(next_payload("ok", False, nxt=None)))
    body = next_body("It was a nice talk and I enjoyed it", 5.0, turn_index=5, is_last_turn=True)
    body["current_question"] = {"text": "How was this chat?", "type": "short", "min_seconds": None}
    r = post(client_for, e, body).json()
    assert r["decision"] == "complete" and r["question"] is None


def test_worst_case_is_nine_exchanges():
    # 5 main questions + at most 2 nudges on each of the 2 explanation questions
    s = Settings()
    assert 5 + 2 * s.max_nudges_per_question == 9


def test_topic_cycle_covers_pool_before_repeating():
    pool = TopicPool()
    total = len(pool.seeds)
    used: list[str] = []
    for _ in range(total):
        used.append(pool.pick(used).id)
    assert len(set(used)) == total  # every topic exactly once in one cycle
    # the next cycle starts again (the backend sends an empty exclusion list)
    assert pool.pick([]) is not None


def test_start_accepts_a_seed_sent_by_the_backend(client_for):
    # The backend owns the topic table; the engine must work from the seed it is given
    seed = {
        "id": "db_1",
        "title": "A custom seed from the database",
        "ai_role": "Neighbour",
        "user_role": "Neighbour",
        "listener": "friend",
        "situation": "Two neighbours chat",
        "difficulty": "B1",
    }
    payload = {
        "scenario": {"setting": "A chat", "ai_role": "x", "user_role": "y", "goal": "Talk"},
        "first_question": {"text": "How long have you lived here?", "type": "short", "hint": "time"},
    }
    r = client_for(make_engine(FakeProvider(payload))).post(
        "/v1/roleplay/start", json={"mode": "surprise", "seed": seed}
    )
    body = r.json()
    assert body["status"] == "accepted" and body["topic_id"] == "db_1"
    assert body["scenario"]["ai_role"] == "Neighbour"


def test_opening_prompt_carries_a_variety_angle():
    from app.roleplay import prompts
    from app.roleplay.topics import TopicPool

    seed = TopicPool().seeds[0]
    text = prompts.start_surprise(seed, "B1", prompts.ANGLES[0])
    assert prompts.ANGLES[0] in text
    assert "For variety" not in prompts.start_surprise(seed, "B1")


def test_continue_after_question_5_gives_short_bonus_questions(client_for):
    # Bonus questions (position > total_turns) are "extra": no depth rule, so they are type "short".
    e = make_engine(FakeProvider(next_payload("ok", False)))
    body = next_body("It was nice and I would do it again", 4.0, turn_index=5, is_last_turn=False, force_advance=True)
    body["current_question"] = {"text": "What did you enjoy most?", "type": "short", "min_seconds": None}
    r = post(client_for, e, body).json()
    assert r["decision"] == "next"
    assert r["stage"] == "extra"
    assert (r["question"]["type"], r["question"]["min_seconds"]) == ("short", None)


def test_bonus_question_is_never_nudged_and_uses_a_static_fallback(client_for):
    e = make_engine(FakeProvider(next_payload("too_short", False, nxt=None)))
    body = next_body("yes", 1.0, turn_index=7, force_advance=True)
    body["current_question"] = {"text": "Bonus question?", "type": "short", "min_seconds": None}
    r = post(client_for, e, body).json()
    assert r["decision"] == "next" and r["stage"] == "extra"
    assert r["question"]["text"]
