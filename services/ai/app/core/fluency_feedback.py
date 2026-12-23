"""Rule-based fluency feedback built from measured metrics (no ML, no LLM)."""

from dataclasses import dataclass

from app.core.fluency import PAUSE_LONG_GAP

# CEFR thresholds from an IELTS band.  None means "too short to score".
CEFR_FROM_BAND: list[tuple[float, float | None, str]] = [
    (0.0, None, "A2"),   # below 4.5 (inclusive 0 up to 4.5)
    (4.5, "B1", None),   # 4.5 .. 5.49
    (5.5, "B2", None),   # 5.5 .. 6.99
    (7.0, "C1", None),   # 7.0 .. 8.49
    (8.5, "C2", None),   # >= 8.5
]

# Threshold constants for rule calibration.
WPM_SLOW_THRESHOLD = 90
WPM_FAST_THRESHOLD = 190
WPM_GOOD_MIN = 110
WPM_GOOD_MAX = 170
PAUSE_LONG_THRESHOLD = 1
FILLER_LOW_THRESHOLD = 1
LINKER_STRONG_MIN = 3
WEAK_LINKER_RATIO_THRESHOLD = 0.12

REPETITION_STRENGTH = "Varied vocabulary with little repetition"
CORRECTION_STRENGTH = "Few self-corrections"


@dataclass
class Evidence:
    type: str  # "pause" | "filler" | "repetition"
    at: float  # seconds from start
    text: str  # e.g. "2.5 s pause after 'during'"


@dataclass
class FluencyFeedback:
    band_range: tuple[float, float]  # (band - 0.5, band + 0.5) clamped 0-9
    cefr: str | None
    summary: str
    strengths: list[str]
    weaknesses: list[str]
    tips: list[str]
    evidence: list[dict]


def cefr_from_band(band: float | None) -> str | None:
    if band is None:
        return None
    if band < 4.5:
        return "A2"
    if band < 5.5:
        return "B1"
    if band < 7.0:
        return "B2"
    if band < 8.5:
        return "C1"
    return "C2"


def _fmt_seconds(sec: float) -> str:
    total = round(sec)
    minutes, seconds = divmod(total, 60)
    if minutes > 0:
        return f"{minutes}:{seconds:02d} min"
    return f"{seconds}s"


def build_feedback(
    word_count: int,
    wpm: float,
    pauses,
    fillers,
    reps,
    corrections,
    linkers,
    band,
    filler_times: list[dict],
) -> FluencyFeedback:
    """Build rule-based fluency feedback from measured metrics.

    Returns a FluencyFeedback with strengths, weaknesses, tips and timestamped
    evidence.  Nothing is random; nothing calls out to a model or LLM.
    """
    strengths: list[str] = []
    weaknesses: list[str] = []
    tips: list[str] = []
    evidence: list[Evidence] = []

    # ---------- Band too short ----------
    if band.too_short:
        return FluencyFeedback(
            band_range=(0.0, 0.0),
            cefr=None,
            summary="Your answer is too short to score. Speak for at least 30 seconds.",
            strengths=[],
            weaknesses=[],
            tips=["Answer each question with 3-4 sentences."],
            evidence=[],
        )

    # ---------- Pace ----------
    if WPM_GOOD_MIN <= wpm <= WPM_GOOD_MAX:
        strengths.append("Comfortable speaking pace")
    elif wpm < WPM_SLOW_THRESHOLD:
        weaknesses.append("Slow pace")
        tips.append(
            "Practise speaking in short, steady chunks; read aloud for 5 minutes daily"
        )
    elif wpm > WPM_FAST_THRESHOLD:
        weaknesses.append("Very fast")
        tips.append("Slow down and breathe at the end of each idea")

    # ---------- Pauses ----------
    if pauses.long_total == 0:
        strengths.append("No long pauses")
    else:
        longest = pauses.longest
        weaknesses.append(
            f"{pauses.long_total} long pauses (longest {longest}s)"
        )
        tips.append(
            "When you need time, use a phrase like 'let me think' or 'well' instead of staying silent"
        )
        # Evidence: long pauses first
        long_pauses = [
            p
            for p in pauses.all
            if p["sec"] >= PAUSE_LONG_GAP  # type: ignore[operator]
        ]
        long_pauses.sort(key=lambda p: p["sec"], reverse=True)
        for p in long_pauses[:4]:
            evidence.append(
                Evidence(
                    type="pause",
                    at=p["at"],
                    text=f"{p['sec']} s pause after '{p['after']}'",
                )
            )

    # ---------- Fillers ----------
    filler_total = fillers.total
    if filler_total <= FILLER_LOW_THRESHOLD:
        strengths.append("Very few filler sounds")
    else:
        filler_desc = ", ".join(
            f"{word} x{n}" for word, n in fillers.counts.items()
        )
        weaknesses.append(f"Filler words: {filler_desc}")
        tips.append(
            "Replace 'umm' with a short silent pause; record yourself and count fillers"
        )
        # Evidence: fillers after long pauses
        for ft in filler_times[:4]:
            evidence.append(
                Evidence(type="filler", at=ft["at"], text=f"filler '{ft['word']}'")
            )

    # ---------- Repetitions / self-corrections ----------
    rep_total = reps.total
    corr_total = corrections.total
    if rep_total > 0:
        weaknesses.append(f"Repeated words or phrases: {rep_total}")
        tips.append(
            "Plan the first few words of each sentence before you start"
        )
        for ex in reps.examples[:2]:
            evidence.append(
                Evidence(type="repetition", at=0.0, text=f"repeated '{ex}'")
            )
    if corr_total > 0:
        weaknesses.append(f"Self-corrections: {corr_total}")
        tips.append(
            "Plan the first few words of each sentence before you start"
        )

    # ---------- Linkers ----------
    strong_total = linkers.total_strong
    weak_total = linkers.total_weak
    weak_ratio = weak_total / word_count if word_count > 0 else 0.0

    if strong_total >= LINKER_STRONG_MIN:
        strengths.append("Good use of linking words (because, however...)")
    if strong_total == 0:
        weaknesses.append("No strong linking words")
        tips.append(
            "Use however, for example, because, as a result to connect ideas"
        )
    if weak_ratio > WEAK_LINKER_RATIO_THRESHOLD and weak_total > 0:
        weaknesses.append(f"Too many basic linkers (and, so, but)")
        tips.append(
            "Swap some basic linkers for stronger ones: however, therefore, moreover"
        )

    # ---------- CEFR ----------
    cefr = cefr_from_band(band.band)

    # ---------- Strengths cap (max 3) ----------
    strengths = strengths[:3]

    # ---------- Weaknesses cap (max 4) ----------
    weaknesses = weaknesses[:4]

    # ---------- Tips cap (max 4), deduped, ordered by impact ----------
    tip_order = [
        "Slow down and breathe at the end of each idea",
        "Practise speaking in short, steady chunks; read aloud for 5 minutes daily",
        "When you need time, use a phrase like 'let me think' or 'well' instead of staying silent",
        "Replace 'umm' with a short silent pause; record yourself and count fillers",
        "Use however, for example, because, as a result to connect ideas",
        "Swap some basic linkers for stronger ones: however, therefore, moreover",
        "Plan the first few words of each sentence before you start",
    ]
    ordered_tips = [t for t in tip_order if t in tips]
    seen = set()
    unique_tips: list[str] = []
    for t in ordered_tips:
        if t not in seen:
            seen.add(t)
            unique_tips.append(t)
    tips = unique_tips[:4]

    # ---------- Evidence: sort by time desc, cap at 8 ----------
    evidence.sort(key=lambda e: e.at, reverse=True)
    evidence_dicts = [
        {"type": e.type, "at": round(e.at, 1), "text": e.text}
        for e in evidence[:8]
    ]

    # ---------- Summary ----------
    # band_range: exactly band-0.5 to band+0.5, clamped to 0-9
    band_lo = band.band - 0.5
    band_hi = band.band + 0.5
    # Clamp to 0-9 range
    band_lo = max(0.0, band_lo)
    band_hi = min(9.0, band_hi)
    # Ensure we have proper 0.5 increments by rounding to 1 decimal
    band_lo = round(band_lo, 1)
    band_hi = round(band_hi, 1)
    if cefr:
        lead = f"Your fluency is around {cefr}."
    else:
        lead = f"Your fluency band is around {band.band:.1f}."
    top_weak = weaknesses[0] if weaknesses else ""
    top_strength = strengths[0] if strengths else ""
    if top_weak and top_strength:
        summary = f"{lead} You {top_strength.lower()}, but {top_weak.lower()}."
    elif top_weak:
        summary = f"{lead} The main area to work on is {top_weak.lower()}."
    elif top_strength:
        summary = f"{lead} You {top_strength.lower()}."
    else:
        summary = f"{lead} Your delivery is steady overall."

    return FluencyFeedback(
        band_range=(band_lo, band_hi),
        cefr=cefr,
        summary=summary,
        strengths=strengths,
        weaknesses=weaknesses,
        tips=tips,
        evidence=evidence_dicts,
    )