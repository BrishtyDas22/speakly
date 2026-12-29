from conversation.disfluency import check, long_stretches, repeats
from conversation.hard_set import ITEMS, ITEMS_FRESH


def phrases(text):
    return [(r["phrase"], r["times"]) for r in repeats(text)]


def test_phrase_repeat_is_one_finding():
    assert phrases("I go I go to my home eat rest sleep and then watch TV") == [("I go", 2)]


def test_word_repeats_and_stutters():
    assert phrases("I I usually usually start with a cup of tea") == [("I", 2), ("usually", 2)]
    assert phrases("It is it is a very good plan") == [("It is", 2)]
    assert phrases("We we we need more time") == [("We", 3)]


def test_correct_repeats_and_sentence_boundaries_are_not_flagged():
    assert phrases("I know that that is true") == []
    assert phrases("It was very very good") == []
    assert phrases("She had had enough") == []
    assert phrases("I like it. It is good") == []  # "it. It" crosses a sentence end
    assert phrases("I will call you tomorrow") == []


def test_repeats_keep_original_spelling():
    assert repeats("Um, I, I think so")[0]["text"] == "I I"


def test_long_unlinked_stretch():
    long_run = (
        "I wake up early take a shower wear my clothes drink some tea "
        "read the paper walk to the station catch the bus reach office"
    )
    assert [s["words"] for s in long_stretches(long_run)] == [len(long_run.split())]
    assert long_stretches(long_run.replace("read", "and read")) == []  # has a linking word
    assert long_stretches(long_run.replace("tea", "tea,")) == []  # has a pause mark
    assert long_stretches("I wake up early.") == []


def test_check_counts_everything():
    out = check("I go I go to my home. I I like it")
    assert out["count"] == len(out["repeats"]) + len(out["long_stretches"]) == 2


def test_no_false_alarms_on_the_clean_answers_in_the_test_sets():
    clean = [i[1] for i in ITEMS + ITEMS_FRESH if "I go I go" not in i[1]]
    flagged = [a for a in clean if check(a)["count"]]
    assert flagged == []
