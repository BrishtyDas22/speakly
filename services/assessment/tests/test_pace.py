import numpy as np

from conversation import pace


def bursts(n, rate=16000, burst=0.14, gap=0.10):
    """n short voiced bursts (like syllables) with a quiet gap between them."""
    t = np.arange(int(burst * rate)) / rate
    syllable = np.sin(2 * np.pi * 150 * t) * np.hanning(len(t)) + 0.5 * np.sin(2 * np.pi * 900 * t) * np.hanning(len(t))
    silence = np.zeros(int(gap * rate))
    return np.concatenate([np.concatenate([syllable, silence]) for _ in range(n)])


def test_counts_the_loudness_peaks_of_speech_like_audio():
    out = pace.count(bursts(20))
    assert 17 <= out["syllables"] <= 23
    assert out["words_estimate"] == round(out["syllables"] / 1.45)


def test_faster_speech_has_more_syllables_per_second():
    slow = pace.count(bursts(10, gap=0.30))
    fast = pace.count(bursts(30, gap=0.06))
    assert fast["syllables"] > slow["syllables"]


def test_too_short_audio_gives_no_estimate():
    assert pace.count(np.zeros(1000))["syllables"] is None
