"""Long silent gaps in a recording, from loudness alone. A measurement, not a model and not a fluency score.

Leading and trailing silence are not pauses. With loud background noise silence cannot be told from speech, so the
result then says it is not measurable instead of reporting zero pauses. The cut-offs are provisional.
"""

import numpy as np

FRAME_SECONDS = 0.02
LONG_PAUSE = 2.2  # seconds, the product owner's figure; ordinary sentence breaks last up to about 0.9 s
MIN_RANGE_DB = 20.0  # loud speech must stand this far above the quietest parts to find gaps
MIN_SOUND = 0.1  # shorter bursts (clicks, bumps) do not end a pause
SPEECH_FLOOR_DB = 20.0  # a frame this far below the loud parts counts as silence (tested against 4 and 5 cut-offs)


def find(audio, rate=16000, long_pause=LONG_PAUSE):
    size = int(rate * FRAME_SECONDS)
    count = len(audio) // size
    unknown = {"measurable": False, "long_pauses": None, "longest": None, "pause_seconds": None}
    if count == 0:
        return unknown
    frames = np.asarray(audio[: count * size], dtype="float64").reshape(count, size)
    db = 20 * np.log10(np.sqrt((frames**2).mean(axis=1)) + 1e-8)
    loud, quiet = np.percentile(db, 95), np.percentile(db, 5)
    if loud < -60 or loud - quiet < MIN_RANGE_DB:
        return unknown
    voiced = db > loud - SPEECH_FLOOR_DB

    runs, start = [], None  # stretches of sound as (first frame, one past the last)
    for i, on in enumerate(np.append(voiced, False)):
        if on and start is None:
            start = i
        elif not on and start is not None:
            if (i - start) * FRAME_SECONDS >= MIN_SOUND:
                runs.append((start, i))
            start = None
    if not runs:
        return unknown
    gaps = [(b[0] - a[1]) * FRAME_SECONDS for a, b in zip(runs, runs[1:], strict=False)]
    long = [g for g in gaps if g >= long_pause - 1e-9]
    return {
        "measurable": True,
        "long_pauses": len(long),
        "longest": round(max(long, default=0.0), 1),
        "pause_seconds": round(sum(long), 1),
        "threshold": long_pause,
    }
