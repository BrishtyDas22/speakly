"""How many syllables were spoken, counted from the loudness of the audio. A measurement, not a model.

Speech to text sometimes skips whole stretches of fluent speech (30 seconds of audio came back as 34 words), so a pace
worked out from its text can read far too slow. Counting the loudness peaks of the speech band does not depend on the
transcript. English has about 1.45 syllables per word, but on test answers that ratio varied from 1.2 to 1.6, so
the word estimate is only good to about 15 percent: use it to catch a transcript that lost words,
not as the pace itself.
"""

import numpy as np
from scipy.signal import butter, find_peaks, sosfilt

RATE = 16000
HOP = 160  # 10 ms
SYLLABLES_PER_WORD = 1.45
PROMINENCE_DB = 3.0  # a syllable peak must stand this far above the dip next to it
MIN_GAP_FRAMES = 8  # syllables closer than 80 ms are one
FLOOR_BELOW_LOUD_DB = 30  # quieter than this below the loud parts is not speech
QUIET_FLOOR_DB = -45  # and nothing below this absolute level is a syllable


def count(audio, rate=RATE):
    """{"syllables": int, "words_estimate": int, "speech_seconds": float}; syllables is None for too short audio."""
    audio = np.asarray(audio, dtype="float64")
    n = len(audio) // HOP
    if rate != RATE or n < 20:
        return {"syllables": None, "words_estimate": None, "speech_seconds": None}
    sos = butter(4, [300, 3000], btype="band", fs=rate, output="sos")
    x = sosfilt(sos, audio)[: n * HOP].reshape(n, HOP)
    env = 20 * np.log10(np.sqrt((x**2).mean(axis=1)) + 1e-8)
    env = np.convolve(env, np.ones(5) / 5, mode="same")
    loud = np.percentile(env, 95)
    peaks, _ = find_peaks(
        env, prominence=PROMINENCE_DB, distance=MIN_GAP_FRAMES, height=max(QUIET_FLOOR_DB, loud - FLOOR_BELOW_LOUD_DB)
    )
    return {
        "syllables": int(len(peaks)),
        "words_estimate": int(round(len(peaks) / SYLLABLES_PER_WORD)),
        "speech_seconds": round(float((env > loud - FLOOR_BELOW_LOUD_DB).sum() * HOP / rate), 1),
    }
