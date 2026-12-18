import numpy as np
import pytest

from app.voice_assessment import relevance


def test_topic_of_turns_a_role_play_hint_into_a_topic_phrase():
    assert (
        relevance.topic_of("A good answer says how the learner travels to work.") == "how the speaker travels to work"
    )
    assert relevance.topic_of("A good answer is a short apology for being late.") == "a short apology for being late"
    assert relevance.topic_of("how you get to work") == "how you get to work"


def test_no_answer_scores_nothing():
    assert relevance.check("   ", "q", "hint")["score"] is None


def test_without_a_hint_cosine_is_mapped_to_0_100(monkeypatch):
    vectors = {"a": np.array([1.0, 0.0]), "q": np.array([0.275, np.sqrt(1 - 0.275**2)])}
    monkeypatch.setattr(relevance, "embed", lambda text: vectors[text])
    result = relevance.check("a", "q")
    assert (
        result["method"] == "embedding"
        and result["score"] == 50
        and result["label"] == "partly on topic"
        and result["short"]
    )


@pytest.mark.parametrize(("p", "label"), [(0.9, "on topic"), (0.05, "partly on topic"), (0.0001, "off topic")])
def test_with_a_hint_entailment_is_scored_on_a_log_scale(monkeypatch, p, label):
    seen = []
    monkeypatch.setattr(relevance, "entailment", lambda answer, hypothesis: seen.append(hypothesis) or p)
    result = relevance.check(
        "I take the bus because it is cheaper than a car.", None, "A good answer says how the learner travels to work."
    )
    assert result["method"] == "nli" and result["label"] == label and not result["short"]
    assert seen == ["The speaker mentions how the speaker travels to work."]


def test_an_unrelated_answer_is_capped_even_if_nli_is_unsure(monkeypatch):
    monkeypatch.setattr(relevance, "entailment", lambda answer, hypothesis: 0.5)
    monkeypatch.setattr(
        relevance,
        "embed",
        lambda text: np.array([1.0, 0.0]) if text == "answer words here now ok" else np.array([0.0, 1.0]),
    )
    result = relevance.check("answer words here now ok", "the question", "A good answer says something.")
    assert result["score"] == relevance.LOW_SIMILARITY and result["guard"] and result["label"] == "off topic"
