"""Detect hidden filled pauses ("um", "uh", "er", "hmm") in gaps and stretched
word tails from Whisper timestamps + audio energy + simple periodicity.

Pure functions, stdlib only (wave + numpy).  No ML, no extra dependencies.
Never raise on short/silent files – return [].
"""

from __future__ import annotations

import math
import wave
from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np

# ── Constants (easy to calibrate) ──────────────────────────────────────────
FRAME_MS = 25  # analysis frame length
HOP_MS = 10  # hop between frames
MIN_GAP = 0.35  # minimum gap (s) between words to consider a filler
STRETCH_TAIL_MIN = 0.5  # minimum extra duration (s) to look at word tail
MIN_FILLER = 0.25  # minimum filler length (s) to accept
MAX_FILLER = 2.5  # maximum filler length (s) to accept (longer = real speech)
ENERGY_MULT = 3.0  # voiced if rms > noise_floor * ENERGY_MULT
PERIODICITY_MIN = 0.45  # min normalized autocorrelation to consider voiced
PITCH_MIN_HZ = 70
PITCH_MAX_HZ = 400
VOICED_RATIO_MIN = 0.7  # min fraction of frames in a run that must be voiced
# ─────────────────────────────────────────────────────────────────────────────


@dataclass
class _FrameInfo:
    rms: float
    voiced: bool
    periodicity: float  # 0.0 - 1.0


def _read_frames(wav_path: str) -> Sequence[_FrameInfo]:
    """Read wav with wave + numpy, return per-frame rms and voiced flags."""
    with wave.open(wav_path, "rb") as wf:
        n_channels = wf.getnchannels()
        assert n_channels == 1, "only mono supported"
        sr = wf.getframerate()
        assert sr == 16000, f"expected 16 kHz, got {sr}"
        n_frames = wf.getnframes()
        raw = wf.readframes(n_frames)
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0

    # Frame size = FRAME_MS ms, hop = HOP_MS ms
    frame_ms = FRAME_MS
    hop_ms = HOP_MS
    frame_size = int(sr * frame_ms / 1000)
    hop_size = int(sr * hop_ms / 1000)
    n_frames_total = math.ceil(arr.size / frame_size)

    frames: list[_FrameInfo] = []
    for i in range(n_frames_total):
        start = i * hop_size
        end = min(start + frame_size, arr.size)
        segment = arr[start:end]
        if segment.size == 0:
            rms = 0.0
        else:
            rms = float(np.sqrt(np.mean(segment**2)))
        # Periodicity via simple autocorrelation on a short window
        # We'll use a very light check: zero-crossing rate proxy
        # Simpler: just compute normalized autocorr at lag 1
        if segment.size < 3:
            periodicity = 0.0
        else:
            # autocorr at lag 0 = sum of squares
            autoc0 = np.sum(segment**2)
            # autocorr at lag 1
            if len(segment) < 2:
                autoc1 = autoc0
            else:
                autoc1 = np.sum(segment[1:] * segment[:-1])
            periodicity = autoc1 / (autoc0 + 1e-10)

        # Energy threshold: 10th percentile of all frame rms as noise floor
        # (computed after we have all frames, but we approximate per-frame here)
        # We'll recompute noise_floor later in a pass; for now set tentative
        frames.append(_FrameInfo(rms=rms, voiced=False, periodicity=periodicity))

    return frames


def _compute_noise_floor(frames: Sequence[_FrameInfo]) -> float:
    """10th percentile of frame rms, with a small epsilon."""
    rms_vals = np.array([f.rms for f in frames], dtype=np.float64)
    if rms_vals.size == 0:
        return 1e-10
    return float(np.percentile(rms_vals, 10))


def _is_voiced(frame: _FrameInfo, noise_floor: float) -> bool:
    """Frame is voiced if rms above threshold AND periodicity high enough."""
    return frame.rms > (noise_floor * ENERGY_MULT) and frame.periodicity >= PERIODICITY_MIN


def _detect_runs(frames: Sequence[_FrameInfo], noise_floor: float) -> list[tuple[int, int]]:
    """Return (start_idx, end_idx) runs of consecutive voiced frames,
    allowing up to 2-frame gaps (holes) inside a run."""
    runs: list[tuple[int, int]] = []
    i = 0
    n = len(frames)
    while i < n:
        if _is_voiced(frames[i], noise_floor):
            start = i
            # allow up to 2-frame holes
            j = start + 1
            holes = 0
            while j < n and (j <= start + 2 or _is_voiced(frames[j], noise_floor)):
                if not _is_voiced(frames[j], noise_floor):
                    holes += 1
                    if holes > 2:
                        break
                j += 1
            # now j is first index after the run (or past the hole limit)
            runs.append((start, j))
            i = j
        else:
            i += 1
    return runs


def detect_hidden_fillers(wav_path: str, words: object) -> list[dict]:
    """Return list of dicts {'word': 'uh', 'start', 'end', 'prob': 0.0, 'inferred': True}
    for every filler found in gaps and stretched-word tails.

    The `words` argument is expected to have a `.start` and `.end` attribute
    (like the Whisper Word dataclass) so we can locate gaps / stretch tails.
    If the object has no relevant attributes, returns [].
    """
    try:
        frames = _read_frames(wav_path)
        if not frames:
            return []
        noise_floor = _compute_noise_floor(frames)

        # --- Build gap / stretch windows from the word list ---
        windows: list[tuple[float, float]] = []  # (window_start, window_end)

        # Helper: get cleaned word text
        def _clean(w: str) -> str:
            import re

            return re.sub(r"[^a-z0-9]", "", w.lower())

        # (a) gaps between consecutive words
        # We need word objects with .start and .end; duck-type check
        try:
            wlist = list(words)
            for i in range(len(wlist) - 1):
                prev, nxt = wlist[i], wlist[i + 1]
                gap = nxt.start - prev.end
                if gap >= MIN_GAP:
                    # gap between prev.end and nxt.start
                    windows.append((prev.end, nxt.start))
        except Exception:
            pass

        # (b) stretched-word tails
        try:
            wlist = list(words)
            for w in wlist:
                duration = w.end - w.start
                expected = 0.3 + 0.06 * len(_clean(w.word))
                extra = duration - expected
                if extra >= STRETCH_TAIL_MIN:
                    # tail window: from (word.end - extra) to word.end
                    windows.append((w.end - extra, w.end))
        except Exception:
            pass

        # (c) gap before first word
        try:
            wlist = list(words)
            if wlist and wlist[0].start >= MIN_GAP:
                windows.append((0.0, wlist[0].start))
        except Exception:
            pass

        # Now detect fillers in each window
        filler_words: list[dict] = []

        for win_start, win_end in windows:
            # collect frame indices covering this window
            frame_indices: list[int] = []
            for idx, fr in enumerate(frames):
                if fr.rms > 0 and fr.voiced:  # quick pre-filter
                    # check if frame overlaps window
                    # frame time: centre of frame
                    # centre = (FRAME_MS / 2) + idx * (HOP_MS / 1000.0) * (16000 / 16000)
                    # simpler: just check if frame start is within window + one frame ahead
                    frame_start_time = idx * (HOP_MS / 1000.0)
                    if frame_start_time >= win_start and frame_start_time <= win_end:
                        frame_indices.append(idx)

            if not frame_indices:
                continue

            # get the relevant frames subset
            sub_frames = [frames[i] for i in frame_indices]
            run_starts = _detect_runs(sub_frames, noise_floor)

            for rs, re in run_starts:
                # compute actual duration of this run in seconds
                run_start_time = rs * (HOP_MS / 1000.0)
                run_end_time = re * (HOP_MS / 1000.0)
                # adjust: first frame's start is rs * hop, last frame end approx (re-1)*hop + frame_ms
                # simpler: just use the frame times
                first_frame = frames[rs]
                last_frame = frames[re - 1] if re > rs else first_frame
                run_duration = (
                    (last_frame.rms > 0 and last_frame.rms > 0)
                    and ((re - rs) * (HOP_MS / 1000.0) + FRAME_MS / 1000.0)
                    or 0.0
                )

                if run_duration < MIN_FILLER or run_duration > MAX_FILLER:
                    # too short (likely a glitch) or too long (likely real speech)
                    continue

                # check voiced ratio inside the run
                run_frames = sub_frames[rs:re]
                voiced_count = sum(1 for f in run_frames if f.voiced)
                voiced_ratio = voiced_count / len(run_frames) if len(run_frames) > 0 else 0.0

                if voiced_ratio < VOICED_RATIO_MIN:
                    continue

                # decide which filler word: prefer "uh" for short gaps, "um" for longer
                if run_duration < 0.6:
                    filler_name = "uh"
                else:
                    filler_name = "um"

                filler_start = run_start_time
                filler_end = run_end_time

                # clamp to window edges just in case
                filler_start = max(filler_start, win_start)
                filler_end = min(filler_end, win_end)

                if filler_end - filler_start >= MIN_FILLER and filler_end - filler_start <= MAX_FILLER:
                    filler_words.append(
                        {
                            "word": filler_name,
                            "start": round(filler_start, 2),
                            "end": round(filler_end, 2),
                            "prob": 0.0,
                            "inferred": True,
                        }
                    )

        return filler_words

    except Exception as e:
        # never raise – fillers are an enhancement
        import sys

        print(f"WARNING: filler detection failed: {e}", file=sys.stderr)
        return []


def insert_fillers(words: list, fillers: list[dict]) -> list:
    """Insert filler Word dicts into the word list, sorted by start time.

    Does not mutate the input list.  For a stretched word, if a filler is
    inserted in its tail, shorten that word's end to the filler's start
    (copy the Word, do not mutate the original).
    """
    import copy

    # work on a copy so original is untouched
    result = [copy.deepcopy(w) for w in words]

    # sort fillers by start time
    fillers_sorted = sorted(fillers, key=lambda f: f.get("start", 0))

    # track where we are in the result list
    r_idx = 0
    f_idx = 0

    # we'll insert after each existing word, advancing both lists
    while r_idx < len(result) and f_idx < len(fillers_sorted):
        f = fillers_sorted[f_idx]
        f_start = f.get("start", 0)
        f_end = f.get("end", 0)

        # advance r_idx to the first word whose end is >= f_start
        while r_idx < len(result) and result[r_idx].end <= f_start:
            r_idx += 1

        if r_idx >= len(result):
            # insert at the end
            # create a filler Word dict
            filler_word = {
                "word": f.get("word", "uh"),
                "start": f_start,
                "end": f_end,
                "prob": f.get("prob", 0.0),
                "inferred": True,
            }
            # deep copy to be safe
            result.append(copy.deepcopy(filler_word))
            f_idx += 1
        else:
            # insert before result[r_idx]
            # but first, truncate result[r_idx].end if the filler falls inside it
            if f_start > result[r_idx].start and f_end < result[r_idx].end:
                # shorten the original word
                new_word = copy.deepcopy(result[r_idx])
                new_word["end"] = f_start
                # replace in place
                result[r_idx] = new_word
                # now insert the filler
                filler_word = {
                    "word": f.get("word", "uh"),
                    "start": f_start,
                    "end": f_end,
                    "prob": f.get("prob", 0.0),
                    "inferred": True,
                }
                result.insert(r_idx, filler_word)
                r_idx += 1
                f_idx += 1
            elif f_start >= result[r_idx].end:
                # filler sits in a gap; just insert
                filler_word = {
                    "word": f.get("word", "uh"),
                    "start": f_start,
                    "end": f_end,
                    "prob": f.get("prob", 0.0),
                    "inferred": True,
                }
                result.insert(r_idx, filler_word)
                r_idx += 1
                f_idx += 1
            else:
                # f_start < result[r_idx].start somehow; just advance r_idx
                r_idx += 1

    # dump any remaining fillers at the end
    while f_idx < len(fillers_sorted):
        f = fillers_sorted[f_idx]
        filler_word = {
            "word": f.get("word", "uh"),
            "start": f.get("start", 0),
            "end": f.get("end", 0),
            "prob": f.get("prob", 0.0),
            "inferred": True,
        }
        result.append(copy.deepcopy(filler_word))
        f_idx += 1

    # final sort by start time
    result.sort(key=lambda w: w.start)
    return result
