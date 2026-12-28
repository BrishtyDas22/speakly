"""Goodness-of-Pronunciation (GOP) features computed from phone emissions."""

import numpy as np

from .alignment import forced_align
from .phones import PHONE_ID, PHONES, VOWELS, parse_phone

FRAME_SECONDS = 0.02  # wav2vec2 produces one frame per 20 ms
EPS = 1e-10


def phone_emissions(token_log_probs, vocab, blank_token="<pad>"):
    """Collapse model token log-probs (frames, vocab) into (frames, 1 + 39): blank + ARPAbet phones."""
    from .phones import ARPA_TO_IPA

    out = np.zeros((token_log_probs.shape[0], len(PHONES) + 1))
    out[:, 0] = token_log_probs[:, vocab[blank_token]]
    for i, phone in enumerate(PHONES):
        ids = [vocab[t] for t in ARPA_TO_IPA[phone] if t in vocab]
        if not ids:
            raise ValueError(f"No model token found for phone {phone}")
        out[:, i + 1] = np.logaddexp.reduce(token_log_probs[:, ids], axis=1)
    return out


def utterance_features(emissions, words):
    """Build one feature row per phone, plus timing features for the whole utterance.

    words: list of lists of ARPAbet symbols, e.g. [["W", "IY0"], ["K", "AO0", "L"]]
    """
    symbols, meta = [], []
    for w_idx, word in enumerate(words):
        for p_idx, symbol in enumerate(word):
            base, stress = parse_phone(symbol)
            symbols.append(base)
            meta.append((w_idx, p_idx, len(word), stress))
    target = [PHONE_ID[p] + 1 for p in symbols]
    spans = forced_align(emissions, target)

    probs = np.exp(emissions)
    phone_probs = probs[:, 1:]
    nonblank = phone_probs.sum(axis=1) + EPS
    norm = phone_probs / nonblank[:, None]  # distribution over phones, blank removed
    log_norm = np.log(norm + EPS)

    rows = []
    for i, ((start, end), base) in enumerate(zip(spans, symbols, strict=False)):
        pid = PHONE_ID[base]
        w_idx, p_idx, w_len, stress = meta[i]
        left = spans[i - 1][1] if i > 0 else 0
        right = spans[i + 1][0] if i + 1 < len(spans) else len(emissions)
        seg = slice(start, end)
        region = slice(min(left, start), max(right, end))  # includes neighbouring blank frames

        others = np.delete(log_norm[seg], pid, axis=1)
        lpp = log_norm[seg, pid]
        gop = lpp - np.maximum(others.max(axis=1), lpp)  # 0 = target is the best phone
        weights = nonblank[seg] / nonblank[seg].sum()
        posterior = weights @ norm[seg]
        competitor = np.delete(posterior, pid).max()

        row = {
            "word_idx": w_idx,
            "phone_idx": p_idx,
            "phone": base,
            "start_sec": start * FRAME_SECONDS,
            "end_sec": end * FRAME_SECONDS,
            "f_gop_mean": gop.mean(),
            "f_gop_min": gop.min(),
            "f_lpp_mean": lpp.mean(),
            "f_target_max_region": log_norm[region, pid].max(),
            "f_target_post": posterior[pid],
            "f_margin": posterior[pid] - competitor,
            "f_blank_mean": probs[seg, 0].mean(),
            "f_duration": end - start,
            "f_region_len": region.stop - region.start,
            "f_phone_id": pid,
            "f_is_vowel": int(base in VOWELS),
            "f_stress": stress,
            "f_position": p_idx / max(w_len - 1, 1),
            "f_word_len": w_len,
        }
        row.update({f"f_post_{name}": posterior[j] for j, name in enumerate(PHONES)})
        rows.append(row)

    speech = (spans[-1][1] - spans[0][0]) * FRAME_SECONDS
    gaps = np.array([max(0, spans[i + 1][0] - spans[i][1]) for i in range(len(spans) - 1)] or [0])
    gaps = gaps * FRAME_SECONDS
    timing = {
        "t_audio_sec": len(emissions) * FRAME_SECONDS,
        "t_speech_sec": speech,
        "t_phones_per_sec": len(spans) / max(speech, FRAME_SECONDS),
        "t_gap_mean": gaps.mean(),
        "t_gap_max": gaps.max(),
        "t_long_gap_ratio": float((gaps > 0.3).mean()),
    }
    return rows, timing
