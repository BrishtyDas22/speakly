from app.core.fluency import speaking_rate_wpm
from app.core.transcribe import Word


def make_words(count: int, start: float, end: float) -> list[Word]:
    """`count` words spread evenly between `start` and `end` seconds."""
    step = (end - start) / count
    return [
        Word(
            word=f"w{i}",
            start=round(start + i * step, 2),
            end=round(start + (i + 1) * step, 2),
            prob=0.9,
        )
        for i in range(count)
    ]


def test_ten_words_in_five_seconds_is_120_wpm():
    assert speaking_rate_wpm(make_words(10, 0.0, 5.0)) == 120.0


def test_silence_before_first_word_is_ignored():
    assert speaking_rate_wpm(make_words(10, 3.0, 8.0)) == 120.0


def test_pause_inside_speech_lowers_the_rate():
    words = [
        Word(word="hello", start=0.0, end=1.0, prob=0.9),
        Word(word="again", start=9.0, end=10.0, prob=0.9),
    ]
    assert speaking_rate_wpm(words) == 12.0


def test_no_words_gives_zero():
    assert speaking_rate_wpm([]) == 0.0


def test_single_word_gives_zero():
    assert speaking_rate_wpm(make_words(1, 0.0, 1.0)) == 0.0


def test_zero_time_span_gives_zero():
    words = [
        Word(word="a", start=1.0, end=1.0, prob=0.9),
        Word(word="b", start=1.0, end=1.0, prob=0.9),
    ]
    assert speaking_rate_wpm(words) == 0.0
