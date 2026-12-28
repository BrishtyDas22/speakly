from demo.server import MATCH_OK, withhold_if_unreliable


def result(reliable=True, match=0.9):
    return {
        "sentence_scores_0_100": {"total": 72.2, "accuracy": 79.7, "fluency": 68.6, "prosodic": 77.4},
        "words": [{"word": "think", "score_0_100": 99.8, "phones": []}],
        "sentence_match": match,
        "reliable": reliable,
        "content": {"level": "ok"},
        "seconds_audio": 4.7,
    }


def test_reliable_result_is_untouched():
    r = result()
    assert withhold_if_unreliable(r) is r


def test_no_match_withholds_scores_and_words_and_says_why():
    out = withhold_if_unreliable(result(reliable=False, match=0.1))
    assert out["sentence_scores_0_100"] is None and out["words"] == []
    assert out["withheld_reason"] == "no_match" and out["reliable"] is False
    assert out["sentence_match"] == 0.1 and out["seconds_audio"] == 4.7  # everything else stays


def test_added_words_give_their_own_reason():
    out = withhold_if_unreliable(result(reliable=False, match=MATCH_OK + 0.12))
    assert out["withheld_reason"] == "added_or_skipped_words"


def test_raw_numbers_come_back_only_when_debugging():
    assert "withheld" not in withhold_if_unreliable(result(reliable=False, match=0.5))
    out = withhold_if_unreliable(result(reliable=False, match=0.5), debug=True)
    assert out["withheld"]["sentence_scores_0_100"]["total"] == 72.2 and out["withheld"]["words"][0]["word"] == "think"


def test_original_result_is_not_modified():
    r = result(reliable=False, match=0.5)
    withhold_if_unreliable(r)
    assert r["sentence_scores_0_100"]["total"] == 72.2 and len(r["words"]) == 1
