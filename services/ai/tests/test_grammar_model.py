import sys

import pytest

from app.core import grammar_model
from app.core.grammar_model import (
    GrammarModelUnavailable,
    beams,
    correct_sentences,  # the real one: imported before the fixture replaces it on the module
    find_edits,
)


def fixed(sentence: str, corrected: str) -> str:
    """The sentence with every edit applied, to check that edits keep the rest of the sentence as it was."""
    result = sentence
    for edit in reversed(find_edits(sentence, corrected)):
        result = result[: edit.start] + edit.correct + result[edit.end :]
    return result


def test_finds_a_changed_word():
    sentence = "When I was a child, I live in a small village."

    edits = find_edits(sentence, "When I was a child, I lived in a small village.")

    assert [(e.said, e.correct) for e in edits] == [("live", "lived")]
    assert sentence[edits[0].start : edits[0].end] == "live"


def test_a_fix_keeps_the_full_stop_and_the_commas():
    sentence = "Yesterday, she go home."

    assert fixed(sentence, "Yesterday, she goes home.") == "Yesterday, she goes home."


def test_nothing_changed_gives_no_edits():
    assert find_edits("I live in Sylhet.", "I live in Sylhet.") == []


def test_capital_letters_and_punctuation_are_not_mistakes():
    assert find_edits("i live in sylhet", "I live in Sylhet.") == []
    assert find_edits("I live, in Sylhet.", "I live in Sylhet") == []


def test_a_word_added_is_said_with_the_word_before_it():
    sentence = "I went to market."

    edits = find_edits(sentence, "I went to the market.")

    assert [(e.said, e.correct) for e in edits] == [("to", "to the")]
    assert fixed(sentence, "I went to the market.") == "I went to the market."


def test_a_word_dropped_is_said_with_the_word_before_it():
    sentence = "He explained me the problem."

    edits = find_edits(sentence, "He explained the problem.")

    assert [(e.said, e.correct) for e in edits] == [("explained me", "explained")]
    assert fixed(sentence, "He explained the problem.") == "He explained the problem."


def test_a_word_dropped_at_the_start_is_said_with_the_word_after_it():
    edits = find_edits("So I live here.", "I live here.")

    assert [(e.said, e.correct) for e in edits] == [("So I", "I")]


def test_finds_two_separate_mistakes():
    sentence = "Yesterday I go to the market and buy some vegetables."

    edits = find_edits(sentence, "Yesterday I went to the market and bought some vegetables.")

    assert [(e.said, e.correct) for e in edits] == [("go", "went"), ("buy", "bought")]


def test_a_rewritten_sentence_is_not_trusted():
    sentence = "My friends and I usually spend weekends playing cricket."

    assert find_edits(sentence, "Most of my friends enjoy playing football during the long weekends.") == []


def test_an_answer_that_lost_much_of_the_sentence_is_not_trusted():
    assert find_edits("We went to the old market near the river yesterday.", "We went.") == []


def test_a_short_sentence_may_change_a_few_words():
    assert [(e.said, e.correct) for e in find_edits("She go home.", "She goes home.")] == [("go", "goes")]


def test_spoken_forms_are_not_mistakes():
    assert find_edits("I am gonna go home now.", "I am going to go home now.") == []
    assert find_edits("I wanna sleep now.", "I want to sleep now.") == []


def test_an_empty_sentence_or_answer_gives_no_edits():
    assert find_edits("", "I live here.") == []
    assert find_edits("I live here.", "") == []


def test_two_edits_never_overlap():
    edits = find_edits("He explained me the problem quick.", "He explained the problem quickly.")

    assert all(a.end <= b.start for a, b in zip(edits, edits[1:], strict=False))


def test_no_sentences_needs_no_model(monkeypatch):
    monkeypatch.setattr(grammar_model, "load", lambda: pytest.fail("the model must not be loaded"))

    assert correct_sentences([]) == []


def test_says_so_when_the_model_cannot_be_loaded(monkeypatch):
    monkeypatch.setattr(grammar_model, "_loaded", None)
    monkeypatch.setitem(sys.modules, "transformers", None)  # as if it was not installed

    with pytest.raises(GrammarModelUnavailable):
        correct_sentences(["I live here."])


def test_beams_come_from_the_setting(monkeypatch):
    monkeypatch.delenv("GRAMMAR_MODEL_BEAMS", raising=False)
    assert beams() == grammar_model.DEFAULT_BEAMS
    monkeypatch.setenv("GRAMMAR_MODEL_BEAMS", "1")
    assert beams() == 1
    monkeypatch.setenv("GRAMMAR_MODEL_BEAMS", "many")
    assert beams() == grammar_model.DEFAULT_BEAMS
    monkeypatch.setenv("GRAMMAR_MODEL_BEAMS", "0")
    assert beams() == 1


def test_warm_up_loads_the_model_once(monkeypatch):
    calls: list[int] = []
    monkeypatch.setattr(grammar_model, "load", lambda: calls.append(1))

    grammar_model.warm_up()

    assert calls == [1]


def test_warm_up_only_logs_when_the_model_cannot_be_loaded(monkeypatch, caplog):
    def broken():
        raise GrammarModelUnavailable("no network")

    monkeypatch.setattr(grammar_model, "load", broken)

    grammar_model.warm_up()  # must not raise: the service still starts

    assert "could not be loaded" in caplog.text
