import pytest

from app.core.grammar import GrammarError, GrammarResult
from app.speech_analyzer import grammar_check
from app.speech_analyzer.grammar_why import KINDS, kind_of


@pytest.mark.parametrize(
    ("said", "correct", "before", "kind"),
    [
        ("go", "goes", "He ", "agreement"),
        ("year", "years", "I have three ", "plural"),
        ("go", "went", "Yesterday I ", "tense"),
        ("friends is", "friends are", "My ", "agreement"),
        ("am agree", "agree", "I ", "verb_pattern"),
        ("discussed about", "discussed", "We ", "preposition"),
        ("to read", "reading", "I enjoy ", "verb_pattern"),
        ("I am engineer", "I am an engineer", "", "article"),
    ],
)
def test_kind_of_a_model_mistake(said, correct, before, kind):
    assert kind_of("AI_CORRECTION", said, correct, before) == kind


def test_every_kind_has_a_reason():
    assert all(k.why for k in KINDS.values())


def test_fillers_are_left_out():
    assert grammar_check.without_fillers("Um, I, uh, go. Her umbrella.") == "I, go. Her umbrella."


def test_check_answer_marks_and_fixes(monkeypatch):
    text = "He go to school."
    error = GrammarError("go", "goes", "HE_VERB_AGR", "", text, 0, 3, 2)
    monkeypatch.setattr(grammar_check, "check_grammar", lambda t: GrammarResult(errors=[error], word_count=4))

    result = grammar_check.check_answer(text)

    sentence = result["sentences"][0]
    assert sentence["corrected"] == "He goes to school."
    assert sentence["mistakes"][0]["kind"] == "agreement"
    assert sentence["mistakes"][0]["drills"]
