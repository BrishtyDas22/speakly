from app.core.pronunciation_words import change_advice, easy_spelling
from app.routers.pronunciation import _word_times


def test_easy_spelling_splits_on_vowel_sounds():
    assert easy_spelling(["θ", "ɪ", "ŋ", "k"]) == "thingk"
    assert easy_spelling(["w", "ɔ", "ɾ", "ɚ"]) == "waw-ter"
    assert easy_spelling(["m", "ɑ", "n", "s", "t", "ɚ"]) == "mahn-ster"
    assert easy_spelling([]) == ""


def test_advice_names_both_sounds_in_simple_words():
    assert change_advice("θ", "s", "Tip.") == 'Say "th" (as in "think"), not "s" (as in "see"). Tip.'
    assert change_advice("t", None, "") == 'We did not hear the "t" (as in "tea") sound.'
    assert change_advice("ɔɹ", "oɹ", "") == (
        'Your "or" sound was a little different. Listen to the correct word and copy it.'
    )


def test_word_times_skip_fillers():
    class Word:
        def __init__(self, word, start, end):
            self.word, self.start, self.end = word, start, end

    words = [Word("Um,", 0, 1), Word("e-mail", 1, 2), Word("me.", 2, 3)]

    assert _word_times(words) == [(1, 2), (1, 2), (2, 3)]
