"""Optional filler count from a second, fine-tuned model. Off unless FILLER_MODEL names its folder.

The words still come from the usual model. This adds a number (and, with FILLER_MERGE=1, puts the fillers into the
transcript), and returns None whenever it cannot, so the caller carries on as before.
The model was fine-tuned on the AMI Meeting Corpus (CC BY 4.0): credit it if used.

    FILLER_MODEL   folder of the model converted for faster-whisper (a relative path starts at services/assessment)
    FILLER_PYTHON  Python that has faster-whisper; default is services/ai/.venv
    FILLER_MERGE   "1" shows the fillers this model heard inside the usual transcript; anything else leaves it alone
"""

import atexit
import difflib
import json
import logging
import os
import re
import subprocess
import sys
import threading
from pathlib import Path

from conversation.filler_worker import FILLER, no_article_before
from scorer.checksums import verify_folder

ROOT = Path(__file__).resolve().parent.parent
# words that lose their capital when a filler now opens the sentence; names and "I" must keep theirs
OPENERS = frozenset(
    "A After And As At But For He Her His If In It My No On Our She So That The Then There They This "
    "We When While Yes You".split()
)
log = logging.getLogger(__name__)
TIMEOUT = 60  # seconds for one recording; a worker that hangs is stopped
_lock = threading.Lock()
_worker = None


def _python():
    venv = ROOT.parent / "ai" / ".venv"
    found = [p for p in (venv / "Scripts" / "python.exe", venv / "bin" / "python") if p.exists()]
    return os.environ.get("FILLER_PYTHON") or str(found[0] if found else sys.executable)


def _stop():
    global _worker
    if _worker:
        _worker.kill()
        _worker = None


atexit.register(_stop)


def merging():
    return os.environ.get("FILLER_MERGE") == "1"


def _word(token):
    return re.sub(r"[^a-z0-9']", "", token.lower())


def strip(sentence):
    """The sentence without its fillers, for scores that should not move because someone said "um"."""
    kept = " ".join(t for t in sentence.split() if not FILLER.match(_word(t)))
    return kept[:1].upper() + kept[1:] if kept else sentence


def merge(transcript, heard):
    """The transcript's own words, with its fillers replaced by the ones the filler model heard, in the same places."""
    words, fillers = [], []  # fillers: (how many real words come before it, the filler)
    for token in heard.split():
        if FILLER.match(_word(token)):
            fillers.append((len(words), _word(token)))
        else:
            words.append(_word(token))
    own = []
    for token in transcript.split():
        if not FILLER.match(_word(token)):
            own.append(token)
        elif own and token[-1] in ".?!" and own[-1][-1] not in ".?!":
            own[-1] = own[-1].rstrip(",;:") + token[-1]  # keep the end of the sentence the filler carried
    if not own:
        return transcript
    own = _without_misheard_a(own, words, [before for before, _ in fillers])
    place = {}  # position among the filler model's words -> position among the transcript's words
    matcher = difflib.SequenceMatcher(a=words, b=[_word(t) for t in own], autojunk=False)
    for _, i1, i2, j1, j2 in matcher.get_opcodes():
        for i in range(i1, i2 + 1):
            place.setdefault(i, j1 + min(i - i1, j2 - j1))
    merged = []
    for position, token in enumerate(own + [None]):
        while fillers and place.get(fillers[0][0], len(own)) <= position:
            filler = fillers.pop(0)[1]
            starts = not merged or merged[-1][-1] in ".?!"
            merged.append((filler.capitalize() if starts else filler) + ",")
            if starts and token in OPENERS:
                token = token.lower()
        if token is not None:
            merged.append(token)
    return " ".join(merged)


def _without_misheard_a(own, words, filler_places):
    """Drop an "a" that only the usual model wrote, exactly where the filler model heard a filler instead."""
    matcher = difflib.SequenceMatcher(a=words, b=[_word(t) for t in own], autojunk=False)
    extra = set()
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        if tag == "equal" or not any(i1 <= place <= i2 for place in filler_places):
            continue
        theirs = words[i1:i2]
        extra.update(
            j
            for j in range(j1, j2)
            if _word(own[j]) == "a" and "a" not in theirs and j + 1 < len(own) and no_article_before(own[j + 1])
        )
    return [t for j, t in enumerate(own) if j not in extra]


def count(wav_bytes):
    """How many fillers the recording holds, or None when switched off or not working."""
    heard = listen(wav_bytes)
    return None if heard is None else heard["fillers"]


def listen(wav_bytes):
    """{"fillers": n, "text": ...} from the filler model, or None when switched off or not working."""
    global _worker
    model = os.environ.get("FILLER_MODEL")
    if not model:
        return None
    model = ROOT / model
    if not (model / "model.bin").exists():
        log.warning("FILLER_MODEL has no model.bin: %s", model)
        return None
    with _lock:
        try:
            if _worker is None or _worker.poll() is not None:
                verify_folder(model, "filler")  # only the team's model is loaded
                _worker = subprocess.Popen(
                    [_python(), "-B", str(Path(__file__).with_name("filler_worker.py")), str(model)],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                )
            _worker.stdin.write(f"{len(wav_bytes)}\n".encode() + wav_bytes)
            _worker.stdin.flush()
            timer = threading.Timer(TIMEOUT, _worker.kill)
            timer.start()
            try:
                reply = json.loads(_worker.stdout.readline())  # a stopped worker gives an empty line
            finally:
                timer.cancel()
            return {"fillers": int(reply["fillers"]), "text": str(reply.get("text", ""))}
        except Exception as error:
            log.warning("Filler count failed: %s", type(error).__name__)
            _stop()
            return None
