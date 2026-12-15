import re

import pytest

from app.speech_analyzer.scoring import (
    SETTINGS_FILE,
    ScoringSettingsError,
    band_for,
    load_settings,
    round_half,
    validate_rule,
)

HIGHER = {"better": "higher", "limits": {9: 95, 8: 80, 7: 65}}
LOWER = {"better": "lower", "limits": {9: 1.0, 8: 2.5, 7: 4.0}}


@pytest.mark.parametrize(
    ("value", "band"),
    [(100, 9), (95, 9), (94.9, 8), (80, 8), (79.9, 7), (65, 7), (64.9, 4), (0, 4)],
)
def test_band_when_higher_is_better(value, band):
    assert band_for(value, HIGHER) == band


@pytest.mark.parametrize(
    ("value", "band"),
    [(0, 9), (1.0, 9), (1.1, 8), (2.5, 8), (2.6, 7), (4.0, 7), (4.1, 4), (50, 4)],
)
def test_band_when_lower_is_better(value, band):
    assert band_for(value, LOWER) == band


@pytest.mark.parametrize(
    ("value", "expected"),
    [(6.0, 6.0), (6.2, 6.0), (6.25, 6.5), (6.49, 6.5), (6.75, 7.0), (5.74, 5.5), (8.33, 8.5)],
)
def test_round_half_matches_the_web_app(value, expected):
    # The web app rounds with Math.round(x * 2) / 2, so .25 and .75 go up. Python's round() would not.
    assert round_half(value) == expected


def test_a_rule_with_a_wrong_direction_is_refused():
    with pytest.raises(ScoringSettingsError):
        validate_rule("x", {"better": "bigger", "limits": {9: 1}})


def test_a_rule_with_a_band_outside_5_to_9_is_refused():
    with pytest.raises(ScoringSettingsError):
        validate_rule("x", {"better": "higher", "limits": {10: 99, 9: 95}})
    with pytest.raises(ScoringSettingsError):
        validate_rule("x", {"better": "higher", "limits": {4: 10}})


def test_limits_that_do_not_get_stricter_with_the_band_are_refused():
    with pytest.raises(ScoringSettingsError):
        validate_rule("x", {"better": "higher", "limits": {9: 50, 8: 80}})
    with pytest.raises(ScoringSettingsError):
        validate_rule("x", {"better": "lower", "limits": {9: 5.0, 8: 2.0}})


def test_the_settings_file_is_valid():
    settings = load_settings()

    for section, rules in settings.items():
        for name, rule in rules.items():
            if not isinstance(rule, dict):  # a plain number is a setting, not a band rule
                continue
            validate_rule(f"{section}.{name}", rule)
    assert set(settings["grammar"]) == {"error_free_pct", "errors_per_100_words", "complex_structures"}


def test_every_limit_in_the_settings_file_has_a_comment():
    # Each limit must say which IELTS descriptor it follows, so it can be checked and tuned later.
    limit_lines = [
        line for line in SETTINGS_FILE.read_text(encoding="utf-8").splitlines() if re.match(r"^\s+[4-9]:\s", line)
    ]

    assert limit_lines, "no limits found"
    for line in limit_lines:
        assert "#" in line, f"limit without a comment: {line.strip()}"
