"""Pause and vocabulary measures, on made-up signals and sentences with known answers."""

import unittest

import numpy as np

from conversation import pauses, vocabulary

RATE = 16000
RNG = np.random.default_rng(0)


def sound(seconds, level=0.2):
    return (level * RNG.standard_normal(int(seconds * RATE))).astype("float32")


def clip(*parts, noise=0.0005):
    """Alternating (is_speech, seconds) parts over a quiet background."""
    out = np.concatenate([sound(s) if speech else sound(s, 0.0) for speech, s in parts])
    return out + sound(len(out) / RATE, noise)[: len(out)]


class Pauses(unittest.TestCase):
    def test_counts_only_long_gaps_inside_the_speech(self):
        audio = clip(
            (False, 2), (True, 1), (False, 0.4), (True, 1), (False, 1.2), (True, 1), (False, 2.0), (True, 1), (False, 3)
        )
        result = pauses.find(audio, long_pause=1.0)
        self.assertTrue(result["measurable"])
        self.assertEqual(result["long_pauses"], 2)
        self.assertAlmostEqual(result["longest"], 2.0, delta=0.1)

    def test_no_pause(self):
        self.assertEqual(pauses.find(clip((False, 0.5), (True, 3), (False, 0.5)), long_pause=1.0)["long_pauses"], 0)

    def test_click_does_not_split_a_pause(self):
        audio = clip((True, 1), (False, 0.8), (True, 0.04), (False, 0.8), (True, 1))
        self.assertEqual(pauses.find(audio, long_pause=1.0)["long_pauses"], 1)

    def test_a_pause_with_room_noise_is_still_found(self):
        # Quiet room tone (about 22 dB below the speech) fills the pause; it must not count as speech.
        parts = [sound(1.0), sound(1.3, 0.015), sound(1.0), sound(0.5, 0.0005)]
        audio = np.concatenate(parts)
        self.assertEqual(pauses.find(audio, long_pause=1.0)["long_pauses"], 1)

    def test_the_live_cut_off_is_two_point_two_seconds(self):
        audio = clip((True, 1), (False, 2.0), (True, 1), (False, 2.5), (True, 1))
        result = pauses.find(audio)
        self.assertEqual((result["long_pauses"], result["threshold"]), (1, 2.2))

    def test_loud_background_is_not_measurable(self):
        audio = clip((True, 1), (False, 1.5), (True, 1), noise=0.08)
        self.assertIsNone(pauses.find(audio)["long_pauses"])

    def test_silence_is_not_measurable(self):
        self.assertFalse(pauses.find(np.zeros(RATE * 3, dtype="float32"))["measurable"])


class Vocabulary(unittest.TestCase):
    def test_short_answer_has_no_variety_figure(self):
        self.assertIsNone(vocabulary.check("We had a meeting.")["variety_per_50"])

    def test_variety_separates_repetitive_from_varied(self):
        repetitive = "the meeting was good and the team was good " * 10
        varied = " ".join(a + b for a in "bdfgklmnpr" for b in ("an", "el", "is", "om", "ut", "ay"))
        self.assertLess(vocabulary.check(repetitive)["variety_per_50"], 10)
        self.assertEqual(vocabulary.check(varied)["variety_per_50"], 50)

    def test_overused_words_with_suggestions_but_not_topic_words(self):
        text = "The meeting was very good. The meeting plan is very good and the meeting notes are very good."
        result = vocabulary.check(text, "Tell me about a meeting.")
        found = {o["word"]: o for o in result["overused"]}
        self.assertEqual(found["good"]["count"], 3)
        self.assertTrue(found["good"]["better"])
        self.assertIn("very", found)
        self.assertNotIn("meeting", found)
        self.assertNotIn("the", found)


class Transcript(unittest.TestCase):
    def test_runaway_loop_is_dropped_but_real_repeats_are_kept(self):
        from demo.server import VERBATIM_PROMPT, clean_transcript

        self.assertEqual(clean_transcript("Um, " + "I, " * 40), "")
        self.assertEqual(clean_transcript("Yeah. " * 30), "")
        self.assertEqual(clean_transcript("thank you " * 12), "")
        kept = "I want want to go to the the office. It was very very very good."
        self.assertEqual(clean_transcript(kept), kept)
        self.assertEqual(clean_transcript(VERBATIM_PROMPT + " We met."), "We met.")


if __name__ == "__main__":
    unittest.main()


def test_vocabulary_lists_repeated_words():
    from conversation import vocabulary

    result = vocabulary.check("I walk to the market. The market is big and I walk back.")
    assert result["repeated"] == [{"word": "walk", "count": 2}, {"word": "market", "count": 2}]
