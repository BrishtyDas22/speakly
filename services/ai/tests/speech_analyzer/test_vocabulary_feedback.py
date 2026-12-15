from app.core.vocabulary import VocabularyResult, analyze_vocabulary
from app.speech_analyzer.overused_words import OverusedWord
from app.speech_analyzer.vocabulary_feedback import build_vocabulary_feedback, praise_words


def result(**kw) -> VocabularyResult:
    return VocabularyResult(word_count=kw.pop("word_count", 50), **kw)


def test_praises_good_words_and_names_the_most_overused_word():
    r = result(advanced_words=["sustainable", "reluctant"], word_counts={"very": 4})

    fb = build_vocabulary_feedback(r, 7.0)

    assert fb.title == "Vocabulary"
    assert fb.tone == "good"
    assert "“sustainable” and “reluctant”" in fb.text
    assert "“very” 4 times — try “really” or “extremely”" in fb.text
    assert [(f.word, f.count) for f in fb.fixes] == [("very", 4)]
    assert fb.fixes[0].better[0] == "really"


def test_no_good_words_and_nothing_overused_gives_a_general_tip():
    fb = build_vocabulary_feedback(result(word_counts={"cat": 1}), 5.5)

    assert fb.tone == "work"
    assert fb.text.startswith("You used clear, everyday words.")
    assert "less common words" in fb.text
    assert fb.fixes == []


def test_tone_changes_at_6_5():
    r = result()
    assert build_vocabulary_feedback(r, 6.5).tone == "good"
    assert build_vocabulary_feedback(r, 6.0).tone == "work"


def test_short_words_are_not_praised_and_rare_words_fill_in():
    r = result(advanced_words=["plan"], rare_words=["meticulous", "plan"])

    assert praise_words(r) == ["meticulous"]


def test_at_most_two_praised_words():
    r = result(advanced_words=["alpha1", "beta12", "gamma3"])

    assert praise_words(r) == ["alpha1", "beta12"]


def test_empty_answer_has_a_clear_message():
    fb = build_vocabulary_feedback(VocabularyResult(), 4.0)

    assert fb.tone == "work"
    assert "could not hear enough words" in fb.text


def test_given_overused_list_is_used_as_is():
    fb = build_vocabulary_feedback(result(), 6.0, [OverusedWord("nice", 3, ["pleasant", "lovely"])])

    assert [f.word for f in fb.fixes] == ["nice"]


def test_on_a_real_transcript():
    text = (
        "My town is very nice. The market is very big and the people are very friendly. "
        "I think sustainable growth is important, but the traffic is a very serious problem."
    )
    r = analyze_vocabulary(text)

    fb = build_vocabulary_feedback(r, 6.0)

    assert [f.word for f in fb.fixes] == ["very"]
    assert fb.fixes[0].count == 4
    assert "“very” 4 times" in fb.text
