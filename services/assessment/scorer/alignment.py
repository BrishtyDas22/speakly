"""CTC forced alignment (Viterbi) in plain numpy."""

import numpy as np


def forced_align(log_probs, target):
    """Align a target phone sequence to frame-level log-probabilities.

    log_probs: array (frames, classes), class 0 is the CTC blank.
    target:    list of class indices (1..C-1).
    Returns a list of (start_frame, end_frame_exclusive), one per target phone.
    Raises ValueError if the audio is too short for the sequence.
    """
    n_frames, n = log_probs.shape[0], len(target)
    if n == 0:
        raise ValueError("Empty target sequence")
    # States: blank, p1, blank, p2, ..., pN, blank
    states = np.zeros(2 * n + 1, dtype=int)
    states[1::2] = target
    s = len(states)

    score = np.full((n_frames, s), -np.inf)
    back = np.zeros((n_frames, s), dtype=int)
    score[0, 0] = log_probs[0, states[0]]
    score[0, 1] = log_probs[0, states[1]]

    # A blank may be skipped only between two different phones.
    can_skip = np.zeros(s, dtype=bool)
    for j in range(3, s, 2):
        can_skip[j] = states[j] != states[j - 2]

    index = np.arange(s)
    for t in range(1, n_frames):
        stay = score[t - 1]
        step = np.concatenate(([-np.inf], score[t - 1, :-1]))
        skip = np.concatenate(([-np.inf, -np.inf], score[t - 1, :-2]))
        skip = np.where(can_skip, skip, -np.inf)
        options = np.stack([stay, step, skip])
        choice = options.argmax(axis=0)
        score[t] = options[choice, index] + log_probs[t, states]
        back[t] = index - choice

    end = s - 1 if score[-1, s - 1] >= score[-1, s - 2] else s - 2
    if not np.isfinite(score[-1, end]):
        raise ValueError("Audio too short for this phone sequence")

    path = np.empty(n_frames, dtype=int)
    state = end
    for t in range(n_frames - 1, -1, -1):
        path[t] = state
        state = back[t, state]

    spans = []
    for i in range(n):
        frames = np.flatnonzero(path == 2 * i + 1)
        if frames.size == 0:
            raise ValueError("Alignment failed: a phone received no frames")
        spans.append((int(frames[0]), int(frames[-1]) + 1))
    return spans
