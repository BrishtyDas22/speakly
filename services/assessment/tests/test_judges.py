"""The experimental relevance gate: pass or ask again, and never trap the learner."""

import threading
from types import SimpleNamespace

from conversation import grammar, judges, relevance
from demo import server

QUESTION, HINT = "How do you start your day?", "my morning routine"
ANSWER = "I check my emails and plan the day."


def fake(value):
    return lambda loaded, method, question, answer, hint: value


def test_passes_at_the_cut_and_asks_again_below_it(monkeypatch):
    for value, passed in ((42.0, True), (41.9, False)):
        monkeypatch.setattr(judges, "score", fake(value))
        assert judges.judge(lambda method: None, "current", QUESTION, ANSWER, HINT)["passed"] is passed


def test_very_short_answer_is_asked_again_without_a_model():
    result = judges.judge(None, "deberta", QUESTION, "Yes I do.", HINT)
    assert result["passed"] is False and result["reason"] == "too_short"


def test_broken_method_lets_the_learner_through():
    def missing(method):
        raise OSError("model folder not found")

    result = judges.judge(missing, "deberta", QUESTION, ANSWER, HINT)
    assert result["passed"] is True and result["reason"] == "unavailable"


def test_deberta_scale_puts_the_cut_at_50():
    assert judges.to_deberta_score(0.012) == 50
    assert judges.to_deberta_score(1.0) == 100 and judges.to_deberta_score(0.0) == 0


def test_advice_words_are_dropped_from_a_hint():
    assert judges.topic("Try to mention what you plan to do next.") == "what you plan to do next"
    assert judges.topic("Name a favourite snack.") == "a favourite snack"
    assert judges.topic("Try talking about how your friend shared it.") == "how your friend shared it"
    assert judges.topic("my morning routine") == "my morning routine"


def test_backup_hints_from_role_play_are_read_as_the_topic(monkeypatch):
    assert judges.topic("the learner's experience or opinion about two more days") == "two more days"
    assert judges.is_generic("an answer with a reason or an example")
    assert not judges.is_generic("Mention your favourite coffee.")
    called = []
    monkeypatch.setattr(judges, "score", lambda *a: called.append(a) or 10)
    kept = {"score": 70, "label": "on topic"}
    assert judges.relevance_from_deberta(None, ANSWER, "an answer with a reason or an example", kept) == kept
    assert called == []


def test_a_two_part_hint_is_read_as_two_subjects():
    assert judges.topics("Try to explain the condition of the insulation and how long you have noticed it.") == [
        "the condition of the insulation",
        "how long you have noticed it",
    ]
    assert judges.topics("Describe salt and pepper.") == ["salt and pepper"]


def test_a_hint_about_the_answer_keeps_the_question_check():
    assert judges.is_generic("A good answer compares both choices and explains your reasons.")
    kept = {"score": 90, "label": "on topic"}
    assert judges.relevance_from_deberta(None, ANSWER, "A good answer gives an example.", kept, "Why?") == kept


def test_an_echoed_instruction_is_not_a_topic():
    assert judges.is_generic("one short English sentence describing what a good answer contains")
    assert not judges.is_generic("Describe one short trip you took.")


def test_a_hint_that_names_no_subject_leaves_only_the_question(monkeypatch):
    seen = []
    monkeypatch.setattr(
        relevance, "check", lambda model, tokenizer, question, answer, hint="", nli=None: seen.append(hint) or {}
    )
    monkeypatch.setattr(grammar, "check", lambda *a: {})
    monkeypatch.setattr(server, "score_wording", lambda *a: {})
    models = SimpleNamespace(lock=threading.Lock(), gec=(None, None), rel=(None, None), nli=False, judges={})
    server.turn_feedback(models, "Why?", ANSWER, "colleague", "A good answer explains your reasons.")
    assert seen == [""]


def test_without_a_topic_the_better_of_the_two_checks_counts(monkeypatch):
    seen = []
    monkeypatch.setattr(judges, "nli_probability", lambda model, tokenizer, text, hint: seen.append(hint) or 0.012)
    for similarity, score, label in ((0, 50, "on topic"), (83, 83, "on topic")):
        result = judges.relevance_from_question((None, None), "Why?", ANSWER, {"score": similarity})
        assert (result["score"], result["label"]) == (score, label)
    assert set(seen) == {"the question: Why?"}


def test_deberta_reads_the_hint_without_advice_words(monkeypatch):
    seen = []
    monkeypatch.setattr(judges, "nli_probability", lambda model, tokenizer, text, hint: seen.append(hint) or 0.5)
    judges.score((None, None), "deberta", "", ANSWER, "Mention your favourite coffee.")
    assert seen == ["your favourite coffee"]


def test_sentence_method_also_looks_at_each_sentence():
    answer = "We met on Monday. We decided to test it."
    assert judges.pieces(answer) == [answer, "We met on Monday.", "We decided to test it."]


def test_turn_relevance_uses_deberta_and_agrees_with_the_gate(monkeypatch):
    for value, score, label in ((49.7, 49, "partly on topic"), (50.0, 50, "on topic"), (12.0, 12, "off topic")):
        monkeypatch.setattr(judges, "score", fake(value))
        result = judges.relevance_from_deberta(None, ANSWER, HINT, {"words": 8, "short": False})
        assert (result["score"], result["label"], result["method"], result["words"]) == (score, label, "deberta", 8)


def test_a_long_answer_is_also_judged_by_its_opening(monkeypatch):
    # the whole answer wanders (low), the first words reply to the question (high)
    def fake(loaded, method, question, answer, hint):
        return 80 if len(answer.split()) <= 45 else 9

    monkeypatch.setattr(judges, "score", fake)
    result = judges.relevance_from_deberta(None, "word " * 100, "one task for today", {"score": 0}, "What first?")
    assert result["score"] == 80 and result["label"] == "on topic"
    short = judges.relevance_from_deberta(None, "word " * 50, "one task for today", {"score": 0}, "What first?")
    assert short["score"] == 9
