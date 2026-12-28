"""TEMPORARY testing aid: keep each submitted recording and what the service returned, for review.

Off unless the service is started with SAVE_RECORDINGS=1. Files stay on this computer in collected/review/ (ignored by
git). These are voice recordings: save only with the speaker's consent, and delete the folder after testing.
Remove this module and its calls in app.py when testing is finished.
"""

import json
import os
from datetime import datetime
from pathlib import Path

FOLDER = Path(__file__).resolve().parent.parent / "collected" / "review"


def enabled():
    return os.environ.get("SAVE_RECORDINGS") == "1"


def keep(kind, result, audio=None):
    """Write <time>_<kind>.json, and the .wav beside it when there is audio. Never breaks a request."""
    if not enabled():
        return
    try:
        FOLDER.mkdir(parents=True, exist_ok=True)
        name = f"{datetime.now():%Y%m%d-%H%M%S-%f}_{kind}"
        if audio is not None:
            (FOLDER / f"{name}.wav").write_bytes(audio)
        (FOLDER / f"{name}.json").write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    except Exception as error:
        print("could not keep the recording:", type(error).__name__, error)
