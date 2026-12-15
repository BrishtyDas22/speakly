from app.core.fluency import (
    count_fillers,
    count_linkers,
    count_repetitions,
    count_self_corrections,
    speaking_rate_wpm,
)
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


def words_from_text(text: str) -> list[Word]:
    """Turn a sentence into words with made-up timings."""
    return [Word(word=token, start=float(i), end=i + 0.5, prob=0.9) for i, token in enumerate(text.split())]


# --- speaking rate ---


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


# --- fillers ---

# A made-up sentence that has the same shape as a real recording: the same
# hesitations and the same restarts, but no real names or personal details.
MADE_UP_RECORDING = (
    "Umm, okay, so, oh, my studio is on the third floor. Uh, actually, "
    "it's a, it's a small room in the attic. Umm, I think it is a very nice place "
    "because, you know, there are many plants and green corners. The people "
    "are, um, very friendly and helpful. And, and I really like the "
    "space there. It is not, not crowded like the old kitchen. Umm, sometimes I "
    "go there to read with my friends. I do not know how to explain, but, "
    "uh, I really feel calm when I am there. So, yeah, I love my studio."
)


def test_made_up_recording_has_seven_fillers():
    result = count_fillers(words_from_text(MADE_UP_RECORDING))
    assert result.total == 7
    assert result.counts == {"umm": 3, "um": 1, "uh": 2, "you know": 1}


def test_punctuation_and_case_are_ignored():
    assert count_fillers(words_from_text("Umm, UH. Hmm!")).total == 3


def test_stretched_sounds_are_counted():
    assert count_fillers(words_from_text("ummm uhh hmmm erm er ahh")).total == 6


def test_words_that_only_look_similar_are_not_counted():
    text = "umbrella hummus human her ham uh-huh hum"
    assert count_fillers(words_from_text(text)).total == 0


def test_oh_is_not_a_filler():
    assert count_fillers(words_from_text("Oh, I see")).total == 0


def test_you_know_counts_once_as_a_phrase():
    result = count_fillers(words_from_text("because, you know, it is far"))
    assert result.counts == {"you know": 1}


def test_you_or_know_alone_is_not_a_filler():
    assert count_fillers(words_from_text("you can know that")).total == 0


def test_you_know_after_a_question_word_is_not_a_filler():
    assert count_fillers(words_from_text("Do you know my friend")).total == 0


def test_you_know_after_a_question_word_is_ignored():
    for word in ("do", "did", "does", "would", "could", "should", "will", "can", "if"):
        assert count_fillers(words_from_text(f"{word} you know")).total == 0


def test_you_know_not_after_a_question_word_is_a_filler():
    result = count_fillers(words_from_text("because, you know, it is far"))
    assert result.counts == {"you know": 1}


def test_digits_are_never_counted_as_a_filler():
    assert count_fillers(words_from_text("I waited 200 hours, 10 minutes")).total == 0


def test_no_words_gives_zero_fillers():
    result = count_fillers([])
    assert result.total == 0
    assert result.counts == {}


# --- repetitions ---

REC9_TEXT = (
    "Well, actually, I have, uh, I have some plans for my studies, first of "
    "all, I want to join a design course, uh, I mean, I want to "
    "improve my drawing and get, uh, get a good portfolio, but sometimes, you know, "
    "I feel a little lost, uh, about my studies. There are so many things "
    "to learn, and I do not know where, where to start sometimes."
)


def test_made_up_recording_has_three_repeats():
    result = count_repetitions(words_from_text(MADE_UP_RECORDING))
    assert result.total == 3
    assert result.examples == ["its a", "and", "not"]


def test_repeat_with_filler_in_between_is_found():
    result = count_repetitions(words_from_text(REC9_TEXT))
    assert result.total == 3
    assert result.examples == ["i have", "get", "where"]


def test_each_extra_copy_counts():
    result = count_repetitions(words_from_text("no no no"))
    assert result.total == 2
    assert result.examples == ["no"]


def test_four_copies_count_three():
    assert count_repetitions(words_from_text("no no no no")).total == 3


def test_case_and_punctuation_are_ignored():
    assert count_repetitions(words_from_text("And, AND I went")).total == 1


def test_allowed_repeats_are_not_counted():
    text = "he had had enough and that that is very very good bye bye"
    assert count_repetitions(words_from_text(text)).total == 0


def test_repeated_filler_is_not_a_repetition():
    assert count_repetitions(words_from_text("I think uh, uh, it is")).total == 0


def test_same_word_far_apart_is_not_a_repeat():
    assert count_repetitions(words_from_text("I want to go and I want to stay")).total == 0


def test_a_year_in_a_sentence_is_not_a_repeat():
    assert count_repetitions(words_from_text("I was born in 2001 in Dhaka")).total == 0


def test_two_different_numbers_are_not_a_repeat():
    assert count_repetitions(words_from_text("There are 10, there are 20")).total == 0


def test_the_same_number_twice_is_a_repeat():
    result = count_repetitions(words_from_text("10, 10"))
    assert result.total == 1
    assert result.examples == ["10"]


def test_no_words_gives_zero_repetitions():
    result = count_repetitions([])
    assert result.total == 0
    assert result.examples == []


# --- self-corrections ---


def test_no_wait_counts_as_one_correction():
    result = count_self_corrections(words_from_text("I have three, no wait, four brothers"))
    assert result.total == 1
    assert result.examples == ["no wait"]


def test_or_rather_counts_as_one_correction():
    result = count_self_corrections(words_from_text("on Monday, or rather, Tuesday"))
    assert result.total == 1
    assert result.examples == ["or rather"]


def test_scratch_that_counts_as_one_correction():
    result = count_self_corrections(words_from_text("scratch that"))
    assert result.total == 1
    assert result.examples == ["scratch that"]


def test_let_me_rephrase_counts_as_one_correction():
    result = count_self_corrections(words_from_text("let me rephrase"))
    assert result.total == 1
    assert result.examples == ["let me rephrase"]


def test_no_sorry_counts_as_one_correction():
    result = count_self_corrections(words_from_text("yesterday, no, sorry, the day before"))
    assert result.total == 1
    assert result.examples == ["no sorry"]


def test_i_mean_with_shared_word_counts():
    result = count_self_corrections(words_from_text("He goes to school, I mean, he goes to college"))
    assert result.total == 1
    assert result.examples == ["i mean"]


def test_i_mean_without_overlap_is_not_counted():
    result = count_self_corrections(words_from_text("I mean, there are so many assignments"))
    assert result.total == 0
    assert result.examples == []


def test_i_mean_with_only_stopword_overlap_is_not_counted():
    text = "I want to become a developer, uh, I mean, I want to improve my skills"
    result = count_self_corrections(words_from_text(text))
    assert result.total == 0
    assert result.examples == []


def test_sorry_alone_is_not_a_correction():
    result = count_self_corrections(words_from_text("sorry, I am late"))
    assert result.total == 0
    assert result.examples == []


def test_no_no_is_a_repetition_not_a_correction():
    result = count_self_corrections(words_from_text("no, no"))
    assert result.total == 0
    assert result.examples == []


def test_filler_between_words_does_not_hide_the_marker():
    result = count_self_corrections(words_from_text("I have three, uh, no wait, four"))
    assert result.total == 1
    assert result.examples == ["no wait"]


def test_adjacent_markers_count_once():
    result = count_self_corrections(words_from_text("no wait, or rather"))
    assert result.total == 1
    assert result.examples == ["no wait or rather"]


def test_chain_with_a_strong_marker_counts_without_overlap():
    result = count_self_corrections(words_from_text("I have three, I mean, no wait, four"))
    assert result.total == 1
    assert result.examples == ["i mean no wait"]


def test_chain_starting_with_a_strong_marker_counts_without_overlap():
    result = count_self_corrections(words_from_text("no wait, I mean, four"))
    assert result.total == 1
    assert result.examples == ["no wait i mean"]


def test_chain_of_weak_and_strong_counts_without_overlap():
    result = count_self_corrections(words_from_text("I mean, no wait"))
    assert result.total == 1
    assert result.examples == ["i mean no wait"]


def test_chain_of_only_weak_markers_needs_overlap():
    result = count_self_corrections(words_from_text("I mean, I mean, there are many tasks"))
    assert result.total == 0
    assert result.examples == []


def test_no_words_gives_zero_self_corrections():
    result = count_self_corrections([])
    assert result.total == 0
    assert result.examples == []


# --- linkers ---

REC12_TEXT = (
    "So, recently I have been trying to improve my English because, you know, "
    "it is very important for my career. Moreover, I have started reading books "
    "every day, and I also watch documentaries in English. However, it is not "
    "easy, so I keep practicing. For example, I can now understand simple "
    "podcasts. In addition, I am learning new words every week. As a result, "
    "my confidence has improved a lot, and I want to keep going."
)


def test_single_word_strong_linker_is_counted():
    result = count_linkers(words_from_text("however"))
    assert result.strong == {"however": 1}
    assert result.total_strong == 1


def test_multi_word_strong_linker_is_counted():
    result = count_linkers(words_from_text("for example"))
    assert result.strong == {"for example": 1}
    assert result.total_strong == 1


def test_long_strong_linker_is_counted():
    result = count_linkers(words_from_text("on the other hand"))
    assert result.strong == {"on the other hand": 1}
    assert result.total_strong == 1


def test_three_word_strong_linker_is_counted():
    result = count_linkers(words_from_text("as a result"))
    assert result.strong == {"as a result": 1}
    assert result.total_strong == 1


def test_longest_match_wins_for_as_well_as():
    result = count_linkers(words_from_text("as well as"))
    assert result.strong == {"as well as": 1}
    assert result.weak == {}


def test_weak_linkers_are_counted():
    result = count_linkers(words_from_text("I was tired but I went and then I slept"))
    assert result.weak == {"but": 1, "and": 1, "then": 1}
    assert result.total_weak == 3


def test_repeated_weak_linker_counts_once():
    result = count_linkers(words_from_text("and, and"))
    assert result.weak == {"and": 1}
    assert result.total_weak == 1


def test_filler_inside_a_linker_phrase_does_not_break_it():
    result = count_linkers(words_from_text("for, uh, example"))
    assert result.strong == {"for example": 1}
    assert result.total_strong == 1


def test_linker_case_and_punctuation_are_ignored():
    result = count_linkers(words_from_text("However, I agree"))
    assert result.strong == {"however": 1}
    assert result.total_strong == 1


def test_because_and_also_are_strong_linkers():
    result = count_linkers(words_from_text("because it matters, and also I agree"))
    assert result.strong == {"because": 1, "also": 1}
    assert result.total_strong == 2


def test_text_without_linkers_gives_zero():
    result = count_linkers(words_from_text("I like tea"))
    assert result.total_strong == 0
    assert result.total_weak == 0
    assert result.strong == {}
    assert result.weak == {}


def test_no_words_gives_zero_linkers():
    result = count_linkers([])
    assert result.total_strong == 0
    assert result.total_weak == 0
    assert result.strong == {}
    assert result.weak == {}


def test_real_transcript_linkers():
    result = count_linkers(words_from_text(REC12_TEXT))
    assert result.total_strong == 7
    assert result.strong["because"] == 1
    assert result.strong["for example"] == 1
    assert result.total_weak == 4
    assert result.weak == {"so": 2, "and": 2}
