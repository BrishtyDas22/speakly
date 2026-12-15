import pytest

from app.speech_analyzer.overall import Criteria, build_overall, clamp_band, ielts_to_cefr, ielts_to_toefl
from app.speech_analyzer.overall_feedback import build_best_strength_feedback, build_overall_feedback


# These expected values are the ones the web helpers in apps/web/src/lib/level.ts return.
@pytest.mark.parametrize(
    ("band", "cefr"),
    [
        (0, "A1"),
        (2.5, "A1"),
        (3, "A2"),
        (4, "B1"),
        (5, "B1"),
        (5.5, "B2"),
        (6.5, "B2"),
        (7, "C1"),
        (8, "C1"),
        (8.5, "C2"),
    ],
)
def test_cefr_matches_the_web_table(band, cefr):
    assert ielts_to_cefr(band) == cefr


@pytest.mark.parametrize(
    ("band", "toefl"),
    [
        (3.5, 1.0),
        (4, 1.5),
        (4.5, 2.0),
        (5, 2.5),
        (5.5, 3.0),
        (6, 3.5),
        (6.5, 4.0),
        (7, 4.5),
        (7.5, 5.0),
        (8, 6.0),
        (9, 6.0),
    ],
)
def test_toefl_matches_the_web_table(band, toefl):
    assert ielts_to_toefl(band) == toefl


def test_clamp_band_rounds_to_half_with_quarters_going_up():
    assert clamp_band(6.25) == 6.5
    assert clamp_band(6.24) == 6.0
    assert clamp_band(6.75) == 7.0
    assert clamp_band(11) == 9.0
    assert clamp_band(-1) == 0.0


def test_overall_is_the_average_of_the_four_criteria():
    # (7 + 6.5 + 6 + 6.5) / 4 = 6.5
    overall = build_overall(Criteria(7, 6.5, 6, 6.5), topic_band=7)

    assert overall.ielts == 6.5
    assert overall.toefl == 4.0
    assert overall.level == "B2"


def test_toefl_and_cefr_detail_use_the_right_criteria():
    overall = build_overall(Criteria(fluency=8, lexical=6, grammar=5, pronunciation=7), topic_band=6)

    assert overall.toefl_detail.delivery == 5.0  # (8 + 7) / 2 = 7.5
    assert overall.toefl_detail.language_use == 3.0  # (6 + 5) / 2 = 5.5
    assert overall.toefl_detail.topic_development == 3.5  # topic band 6
    assert overall.cefr_detail.range == "B2"  # 5.5
    assert overall.cefr_detail.accuracy == "B1"  # grammar 5
    assert overall.cefr_detail.fluency == "C1"  # 8
    assert overall.cefr_detail.coherence == "C1"  # (8 + 6) / 2 = 7
    assert overall.cefr_detail.phonology == "C1"  # 7


def test_overall_card_names_the_weakest_area():
    c = Criteria(7, 6.5, 5.5, 6.5)

    card = build_overall_feedback(build_overall(c, 6), c)

    assert card.title == "Overall"
    assert "B2 (IELTS 6.5, TOEFL 4.0)" in card.text
    assert "grammatical range & accuracy" in card.text


def test_strongest_area_card_names_best_and_weakest():
    card = build_best_strength_feedback(Criteria(7.5, 6.5, 5.5, 6.5))

    assert card.title == "Your strongest area"
    assert "Fluency & Coherence was your best score (7.5)" in card.text
    assert "grammatical range & accuracy (5.5)" in card.text


def test_even_scores_get_their_own_text():
    card = build_best_strength_feedback(Criteria(6, 6, 6, 6))

    assert "even (6.0 each)" in card.text
