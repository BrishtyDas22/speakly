"""Extra and missing sounds: did the learner read the sentence, or add or skip words?

`sentence_match` says how close the whole recording is to the sentence, but an accent (many sounds replaced) and added
words (a block of new sounds) can give the same number. They differ in shape: accent replaces sounds one for one,
while an added or skipped word is a run of three or more sounds with nothing to pair with. This module finds those runs.

Evidence (synthetic speech from two voices plus two real recordings, measured once and not kept as a script): 12
correct readings and one accented real reading had no run of 3 or more; all 36 recordings with an added, skipped or
repeated word had one, and so did the real recording with two inserted phrases. Few real speakers have been
tested, so both cut-offs are provisional and should be recalibrated on pilot recordings.
"""

import numpy as np

MIN_RUN = 3  # sounds in a row with nothing to pair with: about one whole word
CAUTION = 0.10  # share of the sentence's sounds in such runs: show scores with a warning
NO_SCORE = 0.25  # at or above this the learner did not read this sentence: show no scores


def heard_sounds(emissions, seconds):
    """Best-guess sound ids (1..N, 0 is silence) per frame, collapsed, with the time each starts."""
    ids = emissions.argmax(axis=1)
    per_frame = seconds / max(len(ids), 1)
    heard, times, last = [], [], 0
    for index, frame in enumerate(ids):
        if frame != last and frame != 0:
            heard.append(int(frame))
            times.append(round(index * per_frame, 2))
        last = frame
    return heard, times


def align(expected, heard):
    """Edit-distance alignment as a list of ops: M match, S replaced, I extra heard sound, D expected not heard."""
    n, m = len(expected), len(heard)
    cost = np.zeros((n + 1, m + 1), dtype=int)
    cost[:, 0] = range(n + 1)
    cost[0, :] = range(m + 1)
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            cost[i, j] = min(
                cost[i - 1, j] + 1, cost[i, j - 1] + 1, cost[i - 1, j - 1] + (expected[i - 1] != heard[j - 1])
            )
    i, j, ops = n, m, []
    while i > 0 or j > 0:
        if i > 0 and j > 0 and cost[i, j] == cost[i - 1, j - 1] + (expected[i - 1] != heard[j - 1]):
            ops.append(("M" if expected[i - 1] == heard[j - 1] else "S", i - 1, j - 1))
            i, j = i - 1, j - 1
        elif j > 0 and cost[i, j] == cost[i, j - 1] + 1:
            ops.append(("I", None, j - 1))
            j -= 1
        else:
            ops.append(("D", i - 1, None))
            i -= 1
    return ops[::-1]


def _runs(ops, kind):
    """Groups of consecutive ops of one kind, as lists of ops, keeping those of MIN_RUN or more."""
    groups, current = [], []
    for op in ops + [("#", None, None)]:
        if op[0] == kind:
            current.append(op)
        else:
            if len(current) >= MIN_RUN:
                groups.append(current)
            current = []
    return groups


def check(expected, heard, times, words, phones_per_word, names):
    """Findings about added and skipped sounds.

    expected: expected sound ids; heard, times: from heard_sounds; words, phones_per_word: the sentence;
    names: sound names indexed by id - 1.
    """
    ops = align(expected, heard)
    extra = _runs(ops, "I")
    missing = _runs(ops, "D")
    extra_n = sum(len(g) for g in extra)
    missing_n = sum(len(g) for g in missing)
    ratio = round((extra_n + missing_n) / max(len(expected), 1), 2)

    owner = [w for w, ph in enumerate(phones_per_word) for _ in ph]  # which word each expected sound belongs to
    skipped = sorted({owner[op[1]] for g in missing for op in g})
    level = "mismatch" if ratio >= NO_SCORE else "caution" if ratio >= CAUTION else "ok"
    return {
        "level": level,
        "heard_sounds": len(heard),
        "ratio": ratio,
        "extra_sounds": extra_n,
        "missing_sounds": missing_n,
        "extra_runs": [{"start_sec": times[g[0][2]], "sounds": [names[heard[op[2]] - 1] for op in g]} for g in extra],
        "skipped_words": [words[i] for i in skipped],
    }
