from app.core.relevance import RelevanceResult
from app.speech_analyzer.relevance_feedback import build_relevance_feedback
from app.speech_analyzer.relevance_score import relevance_score
from app.speech_analyzer.scoring import load_settings, validate_rule

# Own small limits, so these tests keep working when the real limits are tuned in calibration.
SETTINGS = {
    "relevance": {
        "similarity_zero": 0.1,
        "similarity_full": 0.5,
        "on_topic_weight": 0.5,
        "score": {"better": "higher", "limits": {9: 90, 8: 80, 7: 60, 6: 45, 5: 30}},
    }
}


def result(similarity, on_topic_pct, off=()) -> RelevanceResult:
    return RelevanceResult(
        sentence_count=5, mean_similarity=similarity, on_topic_pct=on_topic_pct, off_topic_sentences=list(off)
    )


def test_a_fully_on_topic_answer_scores_100_and_the_top_band():
    r = relevance_score(result(0.6, 100), SETTINGS)

    assert (r.score, r.band) == (100, 9.0)


def test_score_mixes_on_topic_share_and_stretched_similarity():
    # similarity 0.3 -> (0.3-0.1)/0.4 = 50;  on-topic 80  =>  0.5*80 + 0.5*50 = 65
    r = relevance_score(result(0.3, 80), SETTINGS)

    assert r.score == 65
    assert r.band == 7.0


def test_a_completely_off_topic_answer_gets_the_floor_band():
    r = relevance_score(result(0.05, 0), SETTINGS)

    assert (r.score, r.band) == (0, 4.0)


def test_nothing_to_judge_gives_zero_and_says_so():
    r = relevance_score(RelevanceResult(), SETTINGS)

    assert (r.score, r.band) == (0, 4.0)
    assert "too few full sentences" in r.reason


def test_the_real_settings_file_is_valid():
    validate_rule("relevance.score", load_settings()["relevance"]["score"])
    assert 4.0 <= relevance_score(result(0.4, 90)).band <= 9.0


def test_feedback_for_a_fully_on_topic_answer():
    fb = build_relevance_feedback(result(0.6, 100), relevance_score(result(0.6, 100), SETTINGS))

    assert fb.tone == "good"
    assert "stayed on the topic" in fb.text


def test_feedback_quotes_the_off_topic_lines():
    res = result(0.3, 60, off=["I bought a phone.", "Football is fun.", "A third line here."])
    fb = build_relevance_feedback(res, relevance_score(res, SETTINGS))

    assert "“I bought a phone” and “Football is fun”" in fb.text
    assert "third line" not in fb.text


def test_feedback_is_a_work_card_when_most_of_the_answer_drifted():
    res = result(0.1, 20, off=["Football is fun."])
    fb = build_relevance_feedback(res, relevance_score(res, SETTINGS))

    assert fb.tone == "work"
    assert "Much of your answer" in fb.text


def test_feedback_without_sentences_asks_for_full_sentences():
    fb = build_relevance_feedback(RelevanceResult(), relevance_score(RelevanceResult(), SETTINGS))

    assert fb.tone == "work"
    assert "full sentences" in fb.text


def test_a_quoted_off_topic_sentence_does_not_end_with_two_full_stops():
    res = result(0.3, 60, off=["I bought a phone."])
    fb = build_relevance_feedback(res, relevance_score(res, SETTINGS))

    assert "“I bought a phone”." in fb.text
    assert ".”." not in fb.text
