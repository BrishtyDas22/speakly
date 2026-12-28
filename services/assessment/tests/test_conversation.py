"""Tests for the model-free parts of the conversation feedback (no model downloads needed)."""

from conversation import grammar, relevance


def test_edits_ignore_case_and_punctuation():
    assert grammar.edits("He went to the office.", "he went to the office") == []


def test_edits_report_changes_additions_and_removals():
    out = grammar.edits("He go to office yesterday.", "He went to the office yesterday.")
    assert {"said": "go", "fixed": "went", "kind": "change", "at": 1} in out
    assert {"said": "", "fixed": "the", "kind": "add", "at": 3} in out
    assert grammar.edits("We discussed about the budget.", "We discussed the budget.") == [
        {"said": "about", "fixed": "", "kind": "remove", "at": 2}
    ]
    # the second "is" is the wrong one, not the first
    assert grammar.edits("It is good and the people is kind.", "It is good and the people are kind.")[0]["at"] == 6


def test_split_sentences_drops_empty_parts_and_caps_length():
    assert grammar.split_sentences("One. Two!  Three?") == ["One.", "Two!", "Three?"]
    assert grammar.split_sentences("...") == []
    assert len(grammar.split_sentences(" ".join(["Hello there."] * 60))) == grammar.MAX_CHUNKS


def test_long_run_on_sentences_are_cut_into_short_pieces_without_losing_words():
    run_on = (
        "I use Facebook and Instagram and these two apps help me stay connected with people especially "
        "with my close friends because they live in different countries and with the help of social media "
        "it helps me stay connected with them through chatting so I can follow them very well "
        "and I can send text whenever I want and they always reply on time."
    )
    pieces = grammar.split_sentences(run_on)
    assert len(pieces) >= 3
    assert all(len(p.split()) <= grammar.MAX_WORDS for p in pieces)
    assert " ".join(pieces).split() == run_on.split()
    assert grammar.split_sentences("Short one. Another short one.") == ["Short one.", "Another short one."]


def test_check_counts_clean_sentences_with_a_fake_model(monkeypatch):
    fixes = {"I works here.": "I work here.", "It is fine.": "It is fine."}
    monkeypatch.setattr(grammar, "correct_sentence", lambda m, t, s: fixes[s])
    result = grammar.check(None, None, "I works here. It is fine.")
    assert (result["clean"], result["total"], result["score"]) == (1, 2, 50)
    assert result["sentences"][0]["corrected"] == "I work here."
    assert result["sentences"][1]["edits"] == []


def test_politeness_only_applies_to_requests():
    from language_feedback.rules import has_request

    assert has_request("Send me the file.")
    assert has_request("Could you review it?")
    assert has_request("Let me know if you have any questions.")
    assert not has_request("Children should not use social media as they are still young.")
    assert not has_request("I work in the finance team.")
    assert not has_request("It wastes our time and decreases our productivity.")


def test_relevance_score_is_clamped_to_0_100():
    assert relevance.to_score(relevance.LOW - 0.5) == 0
    assert relevance.to_score(relevance.HIGH + 0.5) == 100
    mid = relevance.to_score((relevance.LOW + relevance.HIGH) / 2)
    assert 45 <= mid <= 55


def test_nli_score_follows_the_anchors_and_labels():
    from conversation.relevance import NLI_ANCHORS, label_for, to_nli_score

    assert [to_nli_score(p) for p, _ in NLI_ANCHORS] == [s for _, s in NLI_ANCHORS]
    assert to_nli_score(1e-12) == 0 and to_nli_score(0.99) == 100
    assert to_nli_score(0.002) < to_nli_score(0.02) < to_nli_score(0.2)
    assert label_for(to_nli_score(0.05)) == "on topic"
    assert label_for(to_nli_score(0.015)) == "partly on topic"
    assert label_for(to_nli_score(0.002)) == "off topic"


def test_check_falls_back_to_similarity_without_nli_or_hint(monkeypatch):
    from conversation import relevance

    monkeypatch.setattr(relevance, "similarity", lambda model, tok, a, b: 0.3)
    assert relevance.check(None, None, "Q?", "an answer here ok", "a hint")["method"] == "similarity"
    monkeypatch.setattr(relevance, "entailment", lambda model, tok, answer, hint: 0.2)
    with_nli = relevance.check(None, None, "Q?", "an answer here ok", "a hint", nli=(None, None))
    assert with_nli["method"] == "entailment" and with_nli["label"] == "on topic" and with_nli["entailment"] == 0.2
    assert relevance.check(None, None, "Q?", "an answer here ok", "", nli=(None, None))["method"] == "similarity"


def test_spelling_variants_and_phrasal_particles_are_not_mistakes():
    assert grammar.edits("It is cold during night time.", "It is cold during nighttime.") == []
    assert grammar.edits("I moved in last winter.", "I moved last winter.") == []
    assert grammar.edits("We discussed about the budget.", "We discussed the budget.") != []


def test_british_and_american_spellings_are_not_mistakes():
    assert grammar.edits("So I want to practice.", "So I want to practise.") == []
    assert grammar.edits("We organize the colorful neighbourhood.", "We organise the colourful neighbourhood.") == []
    assert grammar.edits("He travelled towards the center.", "He traveled toward the centre.") == []
    assert grammar.edits("I want to practice speaking.", "I want to practice speaking more.") != []
    assert grammar.edits("The four of us went.", "The for of us went.") != []


def test_a_tense_swap_is_not_counted_unless_a_time_word_makes_it_an_error():
    assert grammar.edits("I tell him to take the plate back.", "I told him to take the plate back.") == []
    assert (
        grammar.edits("Staff checked on us after the food arrives.", "Staff checked on us after the food arrived.")
        == []
    )
    assert grammar.edits("The people there are clueless.", "The people there were clueless.") == []
    assert grammar.edits("I want nothing to do with it.", "I have wanted nothing to do with it.") == []
    assert grammar.edits("He go to the office yesterday.", "He went to the office yesterday.") != []
    assert grammar.edits("The people is kind.", "The people are kind.") != []
    assert grammar.edits("He go to the shop.", "He goes to the shop.") != []


def test_other_parts_of_speech_filters_keep_real_errors():
    assert grammar.edits("I paid for hot food.", "I paid hot food.") == []
    assert grammar.edits("I'm sure.", "I am sure.") == []
    assert grammar.edits("I waited 40 minutes.", "I waited forty minutes.") == []
    assert grammar.edits("Honestly I want it.", "I want it.") == []
    assert grammar.edits("I play it in full screen.", "I play it on the full screen.") == []
    assert grammar.edits("We goed to the park.", "We went to the park.") != []
    assert grammar.edits("I am boring in this class.", "I am bored in this class.") != []
    assert grammar.edits("We discussed about the budget.", "We discussed the budget.") != []


LONG_LIST = (
    "I also liked sharing how I spend a day off since it reminded me that simple things like a walk "
    "or a cooking helped me a lot."
)


def test_a_list_is_not_cut_in_two():
    pieces = grammar.split_sentences(LONG_LIST)
    assert not any(p.startswith("or ") for p in pieces), pieces
    assert " ".join(pieces) == LONG_LIST


def test_a_run_on_is_still_cut_where_a_clause_starts():
    text = (
        "I went to the office early in the morning and I talked to my manager about the plan and "
        "we decided to move the deadline because the testing was not finished."
    )
    pieces = grammar.split_sentences(text)
    assert len(pieces) > 1 and " ".join(pieces) == text
    assert all(len(p.split()) <= grammar.HARD_MAX_WORDS for p in pieces)


def test_words_with_no_clause_start_are_not_lost():
    text = " ".join(["word"] * 80) + "."
    assert " ".join(grammar.split_sentences(text)) == text
