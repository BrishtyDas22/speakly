"""Free-speech pronunciation: sentence splitting and when scores are withheld. No models needed."""

import numpy as np

from scorer import speech

LEXICON = {w: [["AA"]] for w in "i walk for thirty minutes every day sleep is good hi there seven hours".split()}


def test_reference_spells_numbers_and_joins_short_sentences():
    sentences, skipped = speech.reference("Hi there. I walk for 30 minutes every day. Sleep is good. Zzz.", LEXICON)
    assert [[w.lower() for w, _ in s] for s in sentences] == [
        ["hi", "there", "i", "walk", "for", "thirty", "minutes", "every", "day"],
        ["sleep", "is", "good"],
    ]
    assert skipped == 1


def fake_score(emissions, words, phones, models_dir):
    return {
        "sentence_scores_0_100": {"total": 80.0, "accuracy": 90.0},
        "words": [
            {"word": w, "score_0_100": 50 if w.lower() == "sleep" else 90, "phones": [{"start_sec": i * 0.1}]}
            for i, w in enumerate(words)
        ],
    }


def test_assess_withholds_a_poor_match_and_averages_sentences():
    emissions = np.zeros((200, 40))
    text = "I walk every day. Sleep is good."
    poor = speech.assess(emissions, text, None, lambda *_: 0.2, fake_score, LEXICON)
    assert poor["level"] == "withheld" and poor["score"] is None
    low = speech.assess(emissions, text, None, lambda *_: 0.5, fake_score, LEXICON)
    assert low["level"] == "low" and low["score"] == 80.0
    good = speech.assess(emissions, text, None, lambda *_: 0.8, fake_score, LEXICON)
    assert good["level"] == "ok" and good["accuracy"] == 90.0 and good["weak_words"] == ["sleep"]
    assert len(good["sentences"]) == 2
    assert speech.assess(emissions, "Zzz qqq.", None, lambda *_: 1.0, fake_score, LEXICON)["level"] == "withheld"


def test_possible_mistakes_skips_little_words():
    def phone(p, bad, heard):
        return {"phone": p, "possibly_wrong": bad, "heard": heard, "score_0_2": 0.9 if bad else 2.0}

    words = [
        {"word": "Three", "phones": [phone("TH", True, "T"), phone("R", False, "R"), phone("IY1", False, "IY")]},
        {"word": "the", "phones": [phone("DH", True, "D")]},
        {"word": "good", "phones": [phone("G", False, "G")]},
    ]
    found = speech.possible_mistakes(words)
    assert [f["word"] for f in found] == ["three"]
    assert found[0]["sounds"] == [{"sound": "θ", "heard": "t"}]


def test_other_dictionary_pronunciation_is_not_a_mistake():
    def word(heard):
        phones = [
            {
                "phone": p,
                "possibly_wrong": p == "EH1",
                "heard": heard if p == "EH1" else p.rstrip("1"),
                "score_0_2": 1.0,
            }
            for p in ("R", "EH1", "D")
        ]
        return [{"word": "read", "phones": phones}]

    lexicon = {"read": [["R", "EH1", "D"], ["R", "IY1", "D"]]}
    assert speech.possible_mistakes(word("IY"), lexicon) == []
    assert [f["word"] for f in speech.possible_mistakes(word("AY"), lexicon)] == ["read"]


def test_a_flagged_word_says_where_it_is_in_the_recording():
    words = [
        {
            "word": "walk",
            "phones": [
                {"phone": "W", "possibly_wrong": True, "score_0_2": 0.4, "start_sec": 0.5, "end_sec": 0.6},
                {"phone": "K", "possibly_wrong": False, "score_0_2": 1.9, "start_sec": 0.6, "end_sec": 0.9},
            ],
        }
    ]
    found = speech.possible_mistakes(words, offset=10.0)[0]
    assert (found["start"], found["end"]) == (10.5, 10.9)
