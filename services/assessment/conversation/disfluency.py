"""Spoken-style hints that a written-English grammar corrector misses: repeated words and phrases, and long
stretches of speech with no pause or linking word. Plain rules, no model.

These are hints about how the speech was delivered, not grammar errors. Speech-to-text often removes some repeats,
so a clean result does not prove the speaker did not repeat. Known false positives: "thank you, you are welcome"
(a comma between two real words) and deliberate repetition for emphasis.
"""

import re

TOKEN = re.compile(r"[A-Za-z0-9']+|[.!?]")
# words that are repeated on purpose in correct English ("had had", "that that") or for emphasis
KEEP = {"that", "had", "very", "so", "really", "no", "yes"}
LINKERS = {
    "and",
    "but",
    "because",
    "so",
    "then",
    "which",
    "when",
    "while",
    "although",
    "or",
    "that",
    "if",
    "after",
    "before",
    "since",
    "also",
    "however",
}
LONG_WORDS = 22


def sentences(text):
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p.strip()]
    return parts or ([text.strip()] if text.strip() else [])


def repeats(text):
    """Immediate repeats of one word or of a short phrase ("I go I go", "usually usually"), within a sentence."""
    tokens, sentence = [], 0
    for match in TOKEN.finditer(text):
        word = match.group()
        if word in ".!?":
            sentence += 1
        else:
            tokens.append((word, word.lower(), sentence))
    found, covered, i = [], set(), 0
    while i < len(tokens):
        hit = None
        for n in (3, 2, 1):  # longest phrase first, so "I go I go" is one finding and not two
            window = tokens[i : i + n]
            if len(window) < n or any(k in covered for k in range(i, i + n)):
                continue
            if n == 1 and window[0][1] in KEEP:
                continue
            times = 1
            while True:
                nxt = tokens[i + n * times : i + n * (times + 1)]
                if (
                    len(nxt) == n
                    and [t[1] for t in nxt] == [t[1] for t in window]
                    and all(t[2] == window[0][2] for t in nxt)
                ):
                    times += 1
                else:
                    break
            if times > 1:
                hit = (n, times)
                break
        if hit:
            n, times = hit
            span = tokens[i : i + n * times]
            found.append(
                {
                    "text": " ".join(t[0] for t in span),
                    "phrase": " ".join(t[0] for t in tokens[i : i + n]),
                    "times": times,
                }
            )
            covered.update(range(i, i + n * times))
            i += n * times
        else:
            i += 1
    return found


def long_stretches(text, limit=LONG_WORDS):
    """Sentences of `limit` words or more with no comma and no linking word: a run of speech with no pause or link."""
    out = []
    for sentence in sentences(text):
        words = re.findall(r"[A-Za-z0-9']+", sentence)
        if len(words) >= limit and not re.search(r"[,;:]", sentence) and not LINKERS & {w.lower() for w in words}:
            out.append({"text": sentence, "words": len(words)})
    return out


def check(text):
    found, long = repeats(text), long_stretches(text)
    return {"repeats": found, "long_stretches": long, "count": len(found) + len(long)}
