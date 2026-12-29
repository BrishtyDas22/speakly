from dataclasses import dataclass


@dataclass
class FluencyBand:
    band: float
    reasons: list[str]
    too_short: bool


def _round_half(x: float) -> float:
    return round(x * 2) / 2


def fluency_band(word_count, wpm, pauses, fillers, reps, corrections, linkers) -> FluencyBand:
    reasons: list[str] = []
    if word_count < 30:
        return FluencyBand(0, ["Speech too short to score (need 30+ words)."], True)

    # 1) hesitation: long pause + filler + repeat + self-fix per 100 words
    hes = (pauses.long_total + fillers.total + reps.total + corrections.total) / word_count * 100
    if hes <= 2:
        band = 8.0
    elif hes <= 4:
        band = 7.0
    elif hes <= 7:
        band = 6.0
    elif hes <= 11:
        band = 5.0
    else:
        band = 4.0
    reasons.append(f"Hesitation {hes:.1f} per 100 words.")

    # 2) pace cap
    if wpm < 70:
        band = min(band, 5.0)
        reasons.append("Speech is slow.")
    elif wpm < 90:
        band = min(band, 6.0)
        reasons.append("Pace a bit slow.")
    elif wpm > 190:
        band = min(band, 6.0)
        reasons.append("Too fast.")

    # 3) coherence cap (linkers)
    per100 = linkers.total_strong / word_count * 100
    if linkers.total_strong == 0:
        band = min(band, 6.0)
        reasons.append("No strong linker used.")
    elif per100 < 1:
        band = min(band, 7.0)
        reasons.append("Few strong linkers.")
    if linkers.total_weak > 0 and linkers.total_weak / word_count > 0.12:
        band = min(band, 6.0)
        reasons.append("Too much 'and/so/but'.")

    return FluencyBand(_round_half(band), reasons, False)
