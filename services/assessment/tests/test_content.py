import numpy as np

from scorer import content

NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"]    # sound id n is NAMES[n - 1]
WORDS = ["one", "two", "three"]
PHONES = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]                              # expected sound ids per word
EXPECTED = [s for w in PHONES for s in w]


def run(heard):
    return content.check(EXPECTED, heard, [round(0.1 * i, 2) for i in range(len(heard))], WORDS, PHONES, NAMES)


def test_exact_reading_is_ok():
    out = run(EXPECTED)
    assert out["level"] == "ok" and out["ratio"] == 0 and out["extra_runs"] == [] and out["skipped_words"] == []


def test_accent_replaces_sounds_but_adds_no_runs():
    heard = [1, 2, 11, 4, 12, 6, 7, 8, 9]          # two sounds replaced one for one
    out = run(heard)
    assert out["extra_sounds"] == 0 and out["missing_sounds"] == 0 and out["level"] == "ok"


def test_one_or_two_stray_sounds_are_not_a_word():
    out = run([1, 2, 3, 10, 4, 5, 6, 7, 8, 9])            # one stray sound, as a breath or click might give
    assert out["extra_sounds"] == 0


def test_added_word_is_found_with_its_sounds_and_time():
    heard = [1, 2, 3, 10, 11, 12, 4, 5, 6, 7, 8, 9]           # a three-sound word inserted after the first word
    out = run(heard)
    assert out["extra_sounds"] == 3 and out["missing_sounds"] == 0
    assert out["extra_runs"] == [{"start_sec": 0.3, "sounds": ["J", "K", "L"]}]
    assert out["ratio"] == round(3 / 9, 2) and out["level"] == "mismatch"


def test_skipped_word_is_named():
    out = run([1, 2, 3, 7, 8, 9])                          # second word missing
    assert out["missing_sounds"] == 3 and out["skipped_words"] == ["two"] and out["level"] == "mismatch"


def test_small_extra_gives_caution_not_no_score():
    expected = list(range(1, 21))
    heard = expected[:10] + [30, 31, 32] + expected[10:]  # 3 extra of 20 sounds: 15%
    out = content.check(expected, heard, [0.0] * len(heard), ["w"], [expected], [str(i) for i in range(40)])
    assert out["level"] == "caution" and out["ratio"] == 0.15


def test_heard_sounds_collapses_repeats_and_ignores_silence():
    emissions = np.zeros((8, 5))
    for frame, sound in enumerate([0, 2, 2, 0, 3, 3, 3, 0]):
        emissions[frame, sound] = 1
    heard, times = content.heard_sounds(emissions, seconds=0.8)
    assert heard == [2, 3] and times == [0.1, 0.4]


def test_nothing_heard_is_all_missing():
    out = run([])
    assert out["missing_sounds"] == 9 and out["level"] == "mismatch" and out["skipped_words"] == WORDS
