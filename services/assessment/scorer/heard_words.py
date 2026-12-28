"""'What we heard': the speech-to-text transcript compared word by word with the sentence the learner was asked to read.

This only shows the learner which words were added, replaced or skipped. It never changes a score. Whisper often writes
what the speaker meant, so a difference is reliable evidence but a clean match proves nothing.
"""

import difflib
import re


def words_of(text):
    """Words as the learner would count them: apostrophes kept, case and punctuation ignored."""
    return re.findall(r"[A-Za-z0-9]+(?:'[A-Za-z]+)?", text.replace("’", "'"))


def compare(expected_text, heard_text):
    """Segments in reading order: {"op": "same"|"extra"|"replaced"|"missing", ...}.

    same and extra carry `text`; replaced carries `said` and `expected`; missing carries `text` (the skipped words).
    """
    expected, heard = words_of(expected_text), words_of(heard_text)

    def key(words):
        return [w.lower() for w in words]

    matcher = difflib.SequenceMatcher(a=key(expected), b=key(heard), autojunk=False)
    segments = []
    for tag, a0, a1, b0, b1 in matcher.get_opcodes():
        if tag == "equal":
            segments.append({"op": "same", "text": " ".join(heard[b0:b1])})
        elif tag == "insert":
            segments.append({"op": "extra", "text": " ".join(heard[b0:b1])})
        elif tag == "delete":
            segments.append({"op": "missing", "text": " ".join(expected[a0:a1])})
        else:
            segments.append({"op": "replaced", "said": " ".join(heard[b0:b1]), "expected": " ".join(expected[a0:a1])})
    return segments


def differs(segments):
    return any(s["op"] != "same" for s in segments)
