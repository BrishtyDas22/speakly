from app.core.vocabulary import (
    ADVANCED_LEVELS,
    LEVELS,
    analyze_vocabulary,
    cefr_levels,
    level_of,
    words_of,
)

# A tiny word list of our own, so the tests do not depend on the real data.
LEVELS_FOR_TESTS = {
    "big": "A1",
    "like": "A1",
    "study": "A1",
    "stop": "A1",
    "watch": "A1",
    "go": "A1",
    "do": "A1",
    "huge": "B2",
    "sustainable": "C1",
}


def test_names_and_fillers_are_left_out():
    words = words_of("Um, I met Rahim in Dhaka. Dhaka is big, uh, and old.")

    # "Dhaka" starting the second sentence cannot be told from any other word, so it stays
    assert words == ["i", "met", "in", "dhaka", "is", "big", "and", "old"]


def test_contractions_are_counted_as_their_base_word():
    assert words_of("I don't like it, it's big and I can't stop. We're here, I'm sure.") == [
        "i", "do", "like", "it", "it", "big", "and", "i", "can", "stop", "we", "here", "i", "sure",
    ]  # fmt: skip


def test_a_capital_letter_at_the_start_of_a_sentence_is_not_a_name():
    words = words_of("Sustainable ideas matter. Hills are green.")

    assert words == ["sustainable", "ideas", "matter", "hills", "are", "green"]


def test_the_level_of_a_word_is_found_through_its_plain_form():
    for form in ("liked", "likes", "liking", "studies", "studied", "stopped", "watches", "goes"):
        assert level_of(form, LEVELS_FOR_TESTS) == "A1", form
    assert level_of("unknownword", LEVELS_FOR_TESTS) is None


def test_common_irregular_forms_are_found():
    levels = {"child": "A1", "go": "A1", "good": "A1"}

    for form in ("children", "went", "gone", "better", "best"):
        assert level_of(form, levels) == "A1", form


def test_the_share_of_b2_plus_words_counts_only_words_that_have_a_level():
    # big, huge, sustainable, big are known; "zzzz" has no level and is left out of the share
    result = analyze_vocabulary("big huge sustainable big zzzz", LEVELS_FOR_TESTS)

    assert result.word_count == 5
    assert result.known_count == 4
    assert result.b2_plus_pct == 50.0
    assert result.level_counts["A1"] == 2
    assert result.level_counts["B2"] == 1
    assert result.level_counts["C1"] == 1
    assert result.advanced_words == ["huge", "sustainable"]


def test_no_known_words_gives_a_zero_share():
    result = analyze_vocabulary("zzzz yyyy", LEVELS_FOR_TESTS)

    assert result.known_count == 0
    assert result.b2_plus_pct == 0.0


def test_variety_is_different_words_over_the_square_root_of_all_words():
    assert analyze_vocabulary("a a a a", {}).variety == 0.5  # 1 different / sqrt(4)
    assert analyze_vocabulary("a b c d", {}).variety == 2.0  # 4 different / sqrt(4)


def test_it_counts_how_often_each_word_was_used():
    result = analyze_vocabulary("very good, very very nice", LEVELS_FOR_TESTS)

    assert result.word_counts["very"] == 3
    assert result.word_counts["good"] == 1
    assert result.unique_count == 3


def test_less_common_words_are_found_and_everyday_words_are_not():
    result = analyze_vocabulary("The gregarious neighbour was good and nice about the hills.", {})

    assert "gregarious" in result.rare_words
    for everyday in ("good", "nice", "hills", "the"):
        assert everyday not in result.rare_words


def test_very_short_words_are_never_called_rare():
    assert analyze_vocabulary("yak zed", {}).rare_words == []


def test_an_empty_text_gives_an_empty_result():
    result = analyze_vocabulary("  ", LEVELS_FOR_TESTS)

    assert result.word_count == 0
    assert result.word_counts == {}
    assert result.variety == 0.0


def test_the_real_word_list_is_loaded_and_sane():
    levels = cefr_levels()

    assert len(levels) > 8000
    assert set(levels.values()) <= set(LEVELS)
    assert levels["the"] == "A1"
    assert levels["sustainable"] in ADVANCED_LEVELS
    # the same word through the real list, with an ending
    assert level_of("goes") == level_of("go")
