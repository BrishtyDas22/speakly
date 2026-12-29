"""Pronunciation check: expected phonemes (eSpeak) vs what wav2vec2 heard."""

import os
import re
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np
import torch
from fastapi import HTTPException
from phonemizer import phonemize
from phonemizer.separator import Separator
from transformers import AutoModelForCTC, AutoProcessor

from app.core.pronunciation_words import change_advice, easy_spelling

WINDOWS_ESPEAK = r"C:\Program Files\eSpeak NG\libespeak-ng.dll"
if os.path.exists(WINDOWS_ESPEAK):
    os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", WINDOWS_ESPEAK)

MODEL_ID = "facebook/wav2vec2-lv-60-espeak-cv-ft"
SAMPLE_RATE = 16_000

# wav2vec2 gets audio in chunks of at most this many seconds, so long recordings work.
CHUNK_SECONDS = 20

# Uncalibrated estimate: (minimum score, level)
SCORE_LEVELS = ((80, "B2"), (70, "B1"), (60, "A2"), (0, "A1"))

MAX_ERRORS = 15  # phone errors listed in the result (the ones with a tip come first)
MAX_PROBLEM_WORDS = 12  # words shown in "Words to practise"
MAX_ADVICE = 2  # sentences of advice for one word

TIPS = {
    "θ": "Put your tongue between your teeth and blow for 'th': think, three.",
    "ð": "Put your tongue between your teeth and use your voice for 'th': this, that.",
    "v": "Touch your lower lip with your upper teeth for 'v': very, voice.",
    "f": "Touch your lower lip with your upper teeth and blow for 'f': fun, phone.",
    "z": "Say 's' with your voice on for 'z': zoo, is.",
    "ɪ": "Use a short, relaxed 'i': 'ship', not 'sheep'.",
    "ʊ": "Use a short 'u': 'good' and 'book', not a long 'oo'.",
    "ɑ": "Open your mouth wide for this 'o': 'project', 'hot', 'stop' sound close to 'ah'.",
}
FINAL_TIP = "Finish the last sound of each word clearly."
FINAL_VOICE_TIP = "Do not voice the last sound: say 'that' with a 't', not a 'd'."
CLUSTER_TIP = "Do not add a vowel before 's': say 'school', not 'iskool'."
VOWELS = set("aeiouæɑɒɔəɚɛɜɝɪʊʌɐᵻ")
# Last sounds that learners often voice by mistake: expected -> what they say.
FINAL_VOICING = {"t": "d", "k": "ɡ", "p": "b"}
# Small words that are normally said with a weak "uh" vowel inside a sentence.
WEAK_WORDS = {"a", "an", "and", "at", "can", "for", "from", "of", "that", "the", "to", "was", "you"}
# Symbols that stand for the same sound in this app.
SAME_SOUND = {"r": "ɹ", "ə": "ɐ", "ᵻ": "ɪ", "əl": "l"}
# A flap ("completed", "water") is a normal way to say t or d between vowels.
FLAP_GROUP = {"ɾ", "t", "d"}


def _clean(phones: str) -> list[str]:
    """Split phones, drop stress and length marks, merge equivalent symbols."""
    cleaned = (re.sub("[ˈˌː]", "", x) for x in phones.split())
    return [SAME_SOUND.get(p, p) for p in cleaned if p]


def _equal(a, b) -> bool:
    """Same sound? Equal symbols, or a flap against t / d."""
    if a == b:
        return True
    return "ɾ" in (a, b) and a in FLAP_GROUP and b in FLAP_GROUP


def enabled() -> bool:
    """Off unless PRONUNCIATION_ENABLED=true, so other parts do not download the model."""
    return os.getenv("PRONUNCIATION_ENABLED", "").strip().lower() == "true"


def load() -> None:
    """Load the model at startup, never on a learner's first request."""
    if enabled():
        _load()


@lru_cache(maxsize=1)
def _load():
    """Load the model once and reuse it for every request."""
    cache = os.getenv("MODEL_CACHE_DIR", "./models")
    processor = AutoProcessor.from_pretrained(MODEL_ID, cache_dir=cache)
    model = AutoModelForCTC.from_pretrained(MODEL_ID, cache_dir=cache).eval()
    return processor, model


def _read_audio(wav_path: Path) -> np.ndarray:
    """Read a 16 kHz mono 16-bit wav as floats in [-1, 1]."""
    with wave.open(str(wav_path)) as f:
        data = f.readframes(f.getnframes())
    audio = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768
    if audio.size == 0 or np.abs(audio).max() < 0.02:
        raise HTTPException(status_code=400, detail="No sound heard. Check your microphone and record again.")
    return audio


def _chunks(audio: np.ndarray) -> list[np.ndarray]:
    """Cut the audio into chunks; a tiny last piece joins the chunk before it."""
    size = CHUNK_SECONDS * SAMPLE_RATE
    parts = [audio[i : i + size] for i in range(0, audio.size, size)]
    if len(parts) > 1 and parts[-1].size < SAMPLE_RATE:
        last = parts.pop()
        parts[-1] = np.concatenate([parts[-1], last])
    return parts


def _said_phones(audio: np.ndarray, processor, model) -> list[str]:
    """The phones wav2vec2 heard, for the whole recording."""
    said: list[str] = []
    for part in _chunks(audio):
        inputs = processor(part, sampling_rate=SAMPLE_RATE, return_tensors="pt")
        with torch.no_grad():
            ids = model(inputs.input_values).logits.argmax(dim=-1)
        said.extend(_clean(processor.batch_decode(ids)[0]))
    return said


def align(expected: list[str], said: list[str]):
    """Edit-distance alignment.

    Returns (heard, inserted): heard[i] is the phone said for expected[i] (or None),
    inserted[i] lists extra phones said before expected[i].
    """
    rows, cols = len(expected) + 1, len(said) + 1
    cost = [[0] * cols for _ in range(rows)]
    for i in range(rows):
        cost[i][0] = i
    for j in range(cols):
        cost[0][j] = j
    for i in range(1, rows):
        for j in range(1, cols):
            change = cost[i - 1][j - 1] + (not _equal(expected[i - 1], said[j - 1]))
            cost[i][j] = min(change, cost[i - 1][j] + 1, cost[i][j - 1] + 1)

    heard: list = [None] * len(expected)
    inserted: dict = {}
    i, j = len(expected), len(said)
    while i > 0 or j > 0:
        if i and j and cost[i][j] == cost[i - 1][j - 1] + (not _equal(expected[i - 1], said[j - 1])):
            heard[i - 1] = said[j - 1]
            i, j = i - 1, j - 1
        elif i and cost[i][j] == cost[i - 1][j] + 1:
            i -= 1
        else:
            inserted.setdefault(i, []).insert(0, said[j - 1])
            j -= 1
    return heard, inserted


def analyze_pronunciation(wav_path: Path, reference_text: str, *, device: str | None = None) -> dict:
    """Compare a 16 kHz mono wav with the text the user was asked to say."""
    texts = re.findall(r"[A-Za-z0-9']+", reference_text)
    if not texts:
        raise ValueError("Reference text is empty.")
    separator = Separator(phone=" ", word="|")
    phonemized = phonemize(texts, language="en-us", backend="espeak", strip=True, separator=separator)
    word_phones = [_clean(p.replace("|", " ")) for p in phonemized]
    # Alone, "a" is read as the letter "A"; in a sentence it is a short sound.
    word_phones = [["ɐ"] if t.lower() == "a" else p for t, p in zip(texts, word_phones, strict=False)]
    expected = [p for phones in word_phones for p in phones]

    audio = _read_audio(wav_path)
    processor, model = _load()
    all_said = _said_phones(audio, processor, model)

    heard, inserted = align(expected, all_said)

    words, errors, tips, problems = [], [], [], []
    position = 0
    for index, (text, phones) in enumerate(zip(texts, word_phones, strict=False)):
        said = heard[position : position + len(phones)]
        extra = inserted.get(position, [])
        found = []  # (expected, said, tip)
        if text.lower().startswith(("sc", "sk", "sl", "sm", "sn", "sp", "st", "sw")) and any(
            p[0] in VOWELS for p in extra
        ):
            found.append(("s", " ".join(extra) + " s", CLUSTER_TIP))
        wrong = 0
        for n, (want, got) in enumerate(zip(phones, said, strict=False)):
            if _equal(want, got) or (text.lower() in WEAK_WORDS and want in VOWELS and got == "ɐ"):
                continue
            wrong += 1
            last = n == len(phones) - 1
            tip = TIPS.get(want, "")
            if not tip and got is None and last and want[0] not in VOWELS:
                tip = FINAL_TIP
            if not tip and last and FINAL_VOICING.get(want) == got:
                tip = FINAL_VOICE_TIP
            found.append((want, got or "not heard", tip))

        advice = [
            CLUSTER_TIP if tip == CLUSTER_TIP else change_advice(want, None if got == "not heard" else got, tip)
            for want, got, tip in sorted(found, key=lambda f: not f[2])[:MAX_ADVICE]
        ]
        entry = {
            "word": text,
            "expected": " ".join(phones),
            "said": " ".join(p for p in said if p),
            "ok": not found,
            # Only one sound differs: shown as "almost right", not as a clear mistake.
            "close": len(found) == 1 and len(phones) > 1,
            "index": index,
            "expectedEasy": easy_spelling(phones),
            "saidEasy": easy_spelling([p for p in said if p]),
            "advice": advice,
        }
        words.append(entry)
        if wrong:
            problems.append({**entry, "wrong": wrong, "share": wrong / max(len(phones), 1)})
        for want, got, tip in found:
            errors.append({"word": text, "expected": want, "said": got, "tip": tip})
            if tip and tip not in tips:
                tips.append(tip)
        position += len(phones)

    matched = sum(_equal(want, got) for want, got in zip(expected, heard, strict=False))
    score = round(matched / len(expected) * 100) if expected else 0
    level = next(name for minimum, name in SCORE_LEVELS if score >= minimum)

    # Worst words first (most wrong sounds, then the biggest share of the word).
    problems.sort(key=lambda p: (p["wrong"], p["share"]), reverse=True)
    shown = ("index", "word", "expected", "said", "wrong", "expectedEasy", "saidEasy", "advice")
    problem_words = [{key: p[key] for key in shown} for p in problems[:MAX_PROBLEM_WORDS]]
    errors.sort(key=lambda e: not e["tip"])  # errors that carry a tip come first (stable)

    return {
        "score": score,
        "band": level,
        "cefr": level,
        "words": words,
        "errors": errors[:MAX_ERRORS],
        "problemWords": problem_words,
        "summary": f"{score}% of the expected sounds matched. Estimated level: {level}.",
        "tips": tips[:4],
    }
