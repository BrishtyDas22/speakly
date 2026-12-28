from scorer.heard_words import compare, differs, words_of

TARGET = "I think this is very good"


def test_clean_reading_has_no_differences():
    segments = compare(TARGET, "I think this is very good.")
    assert segments == [{"op": "same", "text": "I think this is very good"}] and not differs(segments)


def test_case_and_punctuation_are_ignored():
    assert not differs(compare(TARGET, "i THINK, this is... very good!"))


def test_extra_and_replaced_words_s03():
    segments = compare(TARGET, "I don't think this is so not good.")
    assert segments == [
        {"op": "same", "text": "I"},
        {"op": "extra", "text": "don't"},
        {"op": "same", "text": "think this is"},
        {"op": "replaced", "said": "so not", "expected": "very"},
        {"op": "same", "text": "good"},
    ]


def test_two_extra_phrases_s02():
    segments = compare(TARGET, "I don't think this is very not so good.")
    extra = [s["text"] for s in segments if s["op"] == "extra"]
    assert extra == ["don't", "not so"]


def test_skipped_words_are_named():
    segments = compare(TARGET, "I think very good")
    assert {"op": "missing", "text": "this is"} in segments


def test_curly_apostrophe_and_empty_text():
    assert words_of("I don’t know") == ["I", "don't", "know"]
    assert compare(TARGET, "") == [{"op": "missing", "text": TARGET}]


def _word(flags):
    return {"phones": [{"possibly_wrong": f} for f in flags]}


def _result(level="ok", words=()):
    return {"content": {"level": level, "heard_sounds": 20}, "words": list(words)}


def test_transcript_is_only_wanted_when_the_sounds_disagree():
    from demo.server import sounds_disagree

    assert not sounds_disagree(_result())  # clean reading
    assert not sounds_disagree(_result(words=[_word([True, True, False, False])]))  # accent: half the sounds flagged
    assert sounds_disagree(_result(level="caution"))  # added or skipped words
    assert sounds_disagree(_result(level="mismatch"))
    assert sounds_disagree(_result(words=[_word([True, True, True, True])]))  # a whole word replaced
    assert not sounds_disagree(_result(words=[_word([True, True])]))  # two-sound words are too short to say
