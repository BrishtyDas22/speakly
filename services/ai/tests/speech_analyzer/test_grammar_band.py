from app.core.grammar import GrammarResult
from app.speech_analyzer.grammar_band import grammar_band

# Own small limits, so these tests keep working when the real limits are tuned in calibration.
SETTINGS = {
    "grammar": {
        "error_free_pct": {"better": "higher", "limits": {9: 90, 8: 75, 7: 60, 6: 40, 5: 20}},
        "errors_per_100_words": {"better": "lower", "limits": {9: 1, 8: 3, 7: 5, 6: 8, 5: 12}},
        "complex_structures": {"better": "higher", "limits": {9: 6, 8: 5, 7: 4, 6: 3, 5: 2}},
    }
}


def result(error_free_pct: float, per_100: float, signs: int) -> GrammarResult:
    return GrammarResult(
        errors_per_100_words=per_100,
        error_free_pct=error_free_pct,
        complex_signs=[f"marker{i}" for i in range(signs)],
    )


def test_a_clean_and_varied_answer_gets_the_top_band():
    gra = grammar_band(result(97, 0.5, 6), SETTINGS)

    assert gra.band == 9.0
    assert gra.measure_bands == {"error_free_pct": 9, "errors_per_100_words": 9, "complex_structures": 9}


def test_a_weak_answer_gets_the_floor_band():
    gra = grammar_band(result(5, 20, 0), SETTINGS)

    assert gra.band == 4.0
    assert set(gra.measure_bands.values()) == {4}


def test_the_band_is_the_average_of_the_three_measure_bands():
    # 75% -> 8, 5 per 100 -> 7, 3 markers -> 6  => average 7.0
    gra = grammar_band(result(75, 5, 3), SETTINGS)

    assert gra.measure_bands == {"error_free_pct": 8, "errors_per_100_words": 7, "complex_structures": 6}
    assert gra.band == 7.0


def test_the_average_is_rounded_to_the_nearest_half_band():
    # bands 9, 8, 8 -> 8.33 -> 8.5
    assert grammar_band(result(95, 2, 5), SETTINGS).band == 8.5
    # bands 7, 7, 6 -> 6.67 -> 6.5
    assert grammar_band(result(65, 5, 3), SETTINGS).band == 6.5


def test_changing_a_limit_changes_the_band_without_any_code_change():
    answer = result(75, 5, 3)
    stricter = {
        "grammar": {**SETTINGS["grammar"], "error_free_pct": {"better": "higher", "limits": {9: 99, 8: 95, 7: 90}}}
    }

    assert grammar_band(answer, SETTINGS).measure_bands["error_free_pct"] == 8
    assert grammar_band(answer, stricter).measure_bands["error_free_pct"] == 4


def test_the_real_settings_file_gives_a_band_between_4_and_9():
    gra = grammar_band(result(70, 3, 3))

    assert 4.0 <= gra.band <= 9.0
    assert gra.band * 2 == int(gra.band * 2)  # a multiple of 0.5
    assert set(gra.measure_bands) == {"error_free_pct", "errors_per_100_words", "complex_structures"}
