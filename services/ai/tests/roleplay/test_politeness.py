"""The three-turn leave request. The model's tags are canned here: this checks the scoring, not the tagging."""

import asyncio

from app.roleplay import politeness as p
from app.roleplay.llm.providers import LLMRouter

from .conftest import FakeProvider

ASK = "Could you give a two days leave?"
REFUSE = "No, it's not possible"
PLEA = "You can make it happen"
REWRITE = "Is there any way we could make it work? I'd be happy to cover my tasks beforehand."


def tags(act, strategies=(), flagged=()):
    return {
        "speech_act": act,
        "strategies": [{"bucket": b, "kind": k, "text": t} for b, k, t in strategies],
        "flagged_spans": [{"text": t, "issue": i, "severity": s, "rewrite": r} for t, i, s, r in flagged],
    }


def run(reply, **request):
    router = LLMRouter([FakeProvider(reply)])
    return asyncio.run(p.evaluate(router, p.PolitenessRequest(**request)))


def upward_ask():
    return run(
        tags("initial_request", [("softener", "modal", "Could")]),
        utterance=ASK,
        listener_role="manager",
        speech_act="initial_request",
    )


def downward_refusal():
    return run(
        tags(
            "refusal",
            [("blunt", "flat_negation", "not possible")],
            [(REFUSE, "no cushion", "high", "I'm afraid it isn't possible this week.")],
        ),
        utterance=REFUSE,
        speaker_role="manager",
        listener_role="employee",
        power_dynamic="downward",
        speech_act="refusal",
        previous_turn_tone="polite",
        turn_index=1,
        conversation_history=[{"role": "employee", "text": ASK}],
    )


def plea(tone="blunt", turn_index=2, act="follow_up_plea"):
    return run(
        tags(act, [("pushback", "persistence", "make it happen")], [(PLEA, "pushy", "medium", REWRITE)]),
        utterance=PLEA,
        listener_role="manager",
        speech_act=act,
        previous_turn_tone=tone,
        turn_index=turn_index,
    )


def test_the_modal_softener_earns_credit_for_an_upward_request():
    result = upward_ask()
    assert result.linguistic_formality_score == 60
    assert result.contextual_appropriateness_score == 70
    assert result.flagged_spans == []  # the grammar slip "a two days" is not held against politeness


def test_a_grammar_nit_on_a_softened_request_is_not_flagged():
    reply = tags(
        "initial_request",
        [("softener", "modal", "Could")],
        [("a two days leave", "article", "low", "Could you give me two days of leave?")],
    )
    assert run(reply, utterance=ASK, listener_role="manager").flagged_spans == []


def test_a_refusal_without_a_cushion_is_penalised_and_gets_a_softer_wording():
    result = downward_refusal()
    assert result.linguistic_formality_score == 20
    assert result.contextual_appropriateness_score <= 20
    assert result.flagged_spans[0].rewrite.startswith("I'm afraid")
    assert "sounds final" in result.fairness_note


def test_a_plea_after_a_blunt_no_is_not_judged_as_an_opening_order():
    reactive, opening = plea(), plea(tone="neutral", turn_index=0)
    assert 25 <= reactive.linguistic_formality_score <= 45  # low to moderate: wording is the same either way
    assert reactive.linguistic_formality_score == opening.linguistic_formality_score
    assert reactive.contextual_appropriateness_score >= opening.contextual_appropriateness_score + 15
    assert "replies to a blunt turn" in reactive.fairness_note
    assert reactive.flagged_spans[0].rewrite == REWRITE


def test_the_three_turns_rank_request_over_plea_over_refusal():
    scores = [r.contextual_appropriateness_score for r in (upward_ask(), plea(), downward_refusal())]
    assert scores == sorted(scores, reverse=True)


def test_the_previous_tone_is_read_from_the_history_when_the_caller_does_not_say():
    reply = {**tags("follow_up_plea", [("pushback", "persistence", "make it happen")]), "previous_turn_tone": "blunt"}
    request = dict(utterance=PLEA, listener_role="manager", turn_index=2)
    heard = run(reply, conversation_history=[{"role": "manager", "text": REFUSE}], **request)
    assert heard.previous_turn_tone == "blunt" and "replies to a blunt turn" in heard.fairness_note
    assert run(reply, **request).previous_turn_tone == "neutral"  # no history, nothing to read


def test_many_turns_use_one_model_call():
    provider = FakeProvider({"turns": [{"id": 1, **tags("general")}]})
    requests = [p.PolitenessRequest(utterance=ASK), p.PolitenessRequest(utterance=REFUSE)]
    results = asyncio.run(p.evaluate_many(LLMRouter([provider]), requests))
    assert provider.calls == 1
    assert results[0] is None and results[1].linguistic_formality_score == p.BASE


def test_made_up_tags_and_can_as_a_softening_modal_are_dropped():
    result = run(
        tags(
            "general",
            [
                ("softener", "modal", "can"),
                ("cushion", "apology", "sorry"),
                ("softener", "x", "You"),
                ("softener", "hedge", "Um"),
            ],
        ),
        utterance=f"Um, {PLEA}",
    )
    assert result.detected_strategies == []
    assert result.linguistic_formality_score == p.BASE


def test_a_bare_utterance_works_with_defaults():
    result = run(tags("general"), utterance="The report is ready.")
    assert (result.power_dynamic, result.speech_act) == ("peer", "general")
