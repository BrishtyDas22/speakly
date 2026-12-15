from app.core.vocabulary import VocabularyResult, analyze_vocabulary
from app.speech_analyzer.scoring import load_settings, validate_rule
from app.speech_analyzer.vocabulary_band import vocabulary_band

# Own small limits, so these tests keep working when the real limits are tuned in calibration.
SETTINGS = {
    "vocabulary": {
        "b2_plus_pct": {"better": "higher", "limits": {9: 20, 8: 15, 7: 10, 6: 5, 5: 2}},
        "rare_words_per_100": {"better": "higher", "limits": {9: 6, 8: 4, 7: 3, 6: 2, 5: 1}},
        "variety": {"better": "higher", "limits": {9: 9, 8: 8, 7: 7, 6: 6, 5: 5}},
        "overused_words": {"better": "lower", "limits": {9: 0, 8: 1, 7: 2, 6: 3, 5: 4}},
    }
}


def result(b2=0.0, rare=0, variety=0.0, counts=None, words=100) -> VocabularyResult:
    return VocabularyResult(
        word_count=words,
        b2_plus_pct=b2,
        rare_words=[f"rare{i}" for i in range(rare)],
        variety=variety,
        word_counts=counts or {},
    )


def test_a_rich_answer_gets_the_top_band():
    lr = vocabulary_band(result(b2=25, rare=7, variety=9.5), SETTINGS)

    assert lr.band == 9.0
    assert set(lr.measure_bands.values()) == {9}


def test_a_poor_answer_gets_the_floor_band():
    lr = vocabulary_band(result(variety=2, counts={w: 5 for w in ("very", "good", "nice", "big", "many")}), SETTINGS)

    assert lr.band == 4.0
    assert set(lr.measure_bands.values()) == {4}


def test_the_band_is_the_average_of_the_four_measure_bands():
    # 10% -> 7, 3 rare per 100 -> 7, variety 6 -> 6, two overused words -> 7  => 6.75 -> 7.0
    lr = vocabulary_band(result(b2=10, rare=3, variety=6, counts={"very": 3, "good": 4}), SETTINGS)

    assert lr.measure_bands == {"b2_plus_pct": 7, "rare_words_per_100": 7, "variety": 6, "overused_words": 7}
    assert lr.band == 7.0


def test_rare_words_are_counted_per_100_words_so_length_does_not_matter():
    short = vocabulary_band(result(rare=2, words=50), SETTINGS)
    long = vocabulary_band(result(rare=4, words=100), SETTINGS)

    assert short.measure_bands["rare_words_per_100"] == long.measure_bands["rare_words_per_100"] == 8


def test_an_empty_answer_gets_the_floor_band():
    lr = vocabulary_band(VocabularyResult(), SETTINGS)

    assert lr.band == 4.0


def test_the_real_settings_file_is_valid_and_gives_a_band_on_real_text():
    settings = load_settings()
    for name, rule in settings["vocabulary"].items():
        validate_rule(name, rule)

    text = "I like my town. It is very nice and very big. The food is very good and the people are good."
    lr = vocabulary_band(analyze_vocabulary(text))

    assert 4.0 <= lr.band <= 9.0
