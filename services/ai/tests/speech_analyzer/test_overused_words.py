from app.core.vocabulary import analyze_vocabulary
from app.speech_analyzer.overused_words import BETTER_WORDS, find_overused, overused_count


def test_word_used_often_is_reported_with_better_words():
    result = find_overused({"very": 4, "the": 9})
    assert [(w.word, w.count) for w in result] == [("very", 4)]
    assert "extremely" in result[0].better


def test_word_used_only_twice_is_not_reported():
    assert find_overused({"good": 2}) == []


def test_most_used_first_and_at_most_three():
    counts = {"nice": 3, "good": 6, "big": 4, "very": 5}
    assert [w.word for w in find_overused(counts)] == ["good", "very", "big"]


def test_tie_keeps_list_order():
    assert [w.word for w in find_overused({"good": 3, "very": 3})] == ["very", "good"]


def test_changing_the_result_does_not_change_the_list():
    find_overused({"very": 5})[0].better.append("x")
    assert "x" not in BETTER_WORDS["very"]


def test_count_for_band_is_not_cut():
    counts = {"very": 3, "good": 3, "nice": 3, "big": 3}
    assert overused_count(counts) == 4
    assert len(find_overused(counts)) == 3


def test_works_on_a_real_transcript():
    text = "The park is very nice. It is very big and very good. The food is good and the people are good."
    words = [w.word for w in find_overused(analyze_vocabulary(text).word_counts)]
    assert words == ["very", "good"]
