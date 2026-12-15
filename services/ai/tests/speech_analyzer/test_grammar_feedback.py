from app.core.grammar import GrammarError, GrammarResult
from app.speech_analyzer.grammar_feedback import build_grammar_feedback


def error(said="have", correct="has", rule="HE_VERB_AGR", sentence="He have a car.", start=0, offset=3):
    return GrammarError(
        said=said, correct=correct, rule_id=rule, message="", sentence=sentence,
        sentence_start=start, offset=offset, length=len(said),
    )  # fmt: skip


def result(errors=(), signs=("because", "although", "which"), words=60) -> GrammarResult:
    return GrammarResult(errors=list(errors), word_count=words, sentence_count=5, complex_signs=list(signs))


def test_names_the_mistake_with_the_correct_sentence_and_why():
    fb = build_grammar_feedback(result([error()]), 5.5)

    assert fb.title == "Grammar"
    assert fb.tone == "work"
    assert "You made 1 grammar mistake." in fb.text
    assert "“He have a car.”" in fb.text
    assert "“He has a car.”" in fb.text
    assert len(fb.fixes) == 1


def test_counts_all_mistakes_but_lists_a_repeated_habit_once():
    errors = [error(), error(sentence="He have a dog.", start=20, offset=23)]

    fb = build_grammar_feedback(result(errors), 5.5)

    assert "You made 2 grammar mistakes." in fb.text
    assert len(fb.fixes) == 1


def test_the_most_repeated_rule_is_shown_first():
    errors = [
        error(said="a", correct="an", rule="EN_A_VS_AN", sentence="A apple.", offset=0),
        error(),
        error(sentence="She have it.", start=30, offset=33),
    ]

    fb = build_grammar_feedback(result(errors), 5.5)

    assert "“He have a car.”" in fb.text


def test_no_mistakes_is_a_good_card():
    fb = build_grammar_feedback(result(), 8.0)

    assert fb.tone == "good"
    assert fb.text.startswith("We found no grammar mistakes")
    assert fb.fixes == []
    assert "linking words" not in fb.text


def test_few_linking_words_get_a_range_tip():
    assert "linking words" in build_grammar_feedback(result(signs=["because"]), 7.0).text
    assert "linking words" in build_grammar_feedback(result([error()], signs=[]), 5.0).text


def test_tone_changes_at_6_5():
    assert build_grammar_feedback(result([error()]), 6.5).tone == "good"
    assert build_grammar_feedback(result([error()]), 6.0).tone == "work"


def test_empty_answer_has_a_clear_message():
    fb = build_grammar_feedback(GrammarResult(), 4.0)

    assert "could not hear enough words" in fb.text
    assert fb.fixes == []
