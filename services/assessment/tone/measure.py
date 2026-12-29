"""Experimental: does a recording sound calm or energetic?

The model was trained to tell angry, happy, neutral and sad from actors (tone/train.py). On our own speech those four
labels were not reliable (ordinary reading mostly came out "sad", cheerful sometimes "angry"), so only the safer
two-way answer is reported: neutral and sad count as calm, angry and happy as energetic. Checked on one voice only.
"""

from pathlib import Path

import numpy as np

from scorer.checksums import verify_folder

from .train import LABELS, RATE, predict

PIECE = 3 * RATE  # the model learned from clips of a few seconds
SHORTEST = int(1.0 * RATE)
CALM_BELOW = 0.4  # average chance of angry or happy below this: calm
ENERGETIC_ABOVE = 0.6  # above this: energetic; in between: mixed


def default_dir(root):
    base = Path(root) / "outputs" / "tone" / "model"
    return base if (base / "info.json").exists() else base / "tone_model_download"


def load(model_dir, checksums=None):
    from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

    verify_folder(model_dir, "tone", checksums)
    model = AutoModelForAudioClassification.from_pretrained(str(model_dir), use_safetensors=True)
    return model, AutoFeatureExtractor.from_pretrained(str(model_dir))


def trim(audio, frame=320):
    """Drop the silence before and after the speech; it changed the answers a lot."""
    count = len(audio) // frame
    if count == 0:
        return audio
    loudness = np.sqrt(np.mean(audio[: count * frame].reshape(count, frame) ** 2, axis=1))
    on = np.where(loudness > loudness.max() * 0.08)[0]
    if len(on) == 0:
        return audio[:0]
    return audio[max(0, on[0] - 5) * frame : (on[-1] + 6) * frame]


def pieces(audio):
    audio = trim(audio)
    parts = [audio[i : i + PIECE] for i in range(0, len(audio), PIECE)]
    return [p for p in parts if len(p) >= SHORTEST]


def summarize(probabilities):
    """One answer for the recording from the per-piece chances of each label."""
    energetic = [float(row[LABELS.index("angry")] + row[LABELS.index("happy")]) for row in probabilities]
    average = float(np.mean(energetic))
    label = "calm" if average < CALM_BELOW else "energetic" if average > ENERGETIC_ABOVE else "mixed"
    return {
        "label": label,
        "energetic_share": round(sum(e > 0.5 for e in energetic) / len(energetic), 2),
        "pieces": len(energetic),
    }


def check(model, extractor, audio):
    """None when there is too little speech to say anything."""
    parts = pieces(audio)
    if not parts:
        return None
    return summarize(predict(model, extractor, [p.astype("float32") for p in parts], "cpu", batch_size=1))
