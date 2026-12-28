"""Score one recording on the laptop or server.

Example: python -m scorer.predict --wav me.wav --text "I think this is very good"
joblib files can run code when loaded, so a model is loaded only if its SHA-256 is listed in scorer/models.sha256.
"""

import argparse
import functools
import hashlib
import io
import json
import re
from pathlib import Path

import joblib
import pandas as pd

from .aggregate import utterance_table, word_table
from .gop import utterance_features
from .phones import PHONES

CHECKSUMS = Path(__file__).with_name("models.sha256")


def read_checksums(path=CHECKSUMS):
    """File name -> SHA-256, from lines of "<hash>  <name>"."""
    pairs = (line.split() for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip())
    return {name: digest for digest, name in pairs}


def load_model(path, checksums):
    """Load a trained model only if it is the expected file. The bytes that are hashed are the bytes loaded."""
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != checksums.get(path.name):
        raise ValueError(f"{path.name} does not match its expected SHA-256, so it was not loaded.")
    return joblib.load(io.BytesIO(data))


@functools.lru_cache(maxsize=1)
def lexicon_cache():
    import cmudict

    return cmudict.dict()


def text_to_phones(text):
    """Look words up in the CMU pronouncing dictionary (pip package 'cmudict')."""
    lexicon = lexicon_cache()
    words = re.findall(r"[A-Za-z']+", text)
    missing = [w for w in words if w.lower() not in lexicon]
    if missing:
        raise SystemExit(f"Words not in the dictionary: {missing}. Rephrase the sentence.")
    return words, [lexicon[w.lower()][0] for w in words]


def _apply(bundle, df):
    low, high = bundle["range"]
    return bundle["model"].predict(df[bundle["columns"]].to_numpy(float)).clip(low, high)


def score(emissions, words, phones_per_word, models_dir, checksums=None):
    models_dir = Path(models_dir)
    if checksums is None:
        checksums = read_checksums()
    info = json.loads((models_dir / "info.json").read_text())
    rows, timing = utterance_features(emissions, phones_per_word)
    phones = pd.DataFrame(rows).assign(utt_id="x")
    phones["pred_phone"] = _apply(load_model(models_dir / "phone.joblib", checksums), phones)

    wt = word_table(phones)
    for target in ("accuracy", "total"):
        wt[f"pred_{target}"] = _apply(load_model(models_dir / f"word_{target}.joblib", checksums), wt)
    ut = utterance_table(phones, pd.DataFrame([{"utt_id": "x", **timing}]))
    sentence = {
        t: round(float(_apply(load_model(models_dir / f"sentence_{t}.joblib", checksums), ut)[0]) * 10, 1)
        for t in ("accuracy", "fluency", "prosodic", "total")
    }

    # which sound the model actually hears in each aligned stretch (posterior over all sounds, blank removed)
    post_columns = [f"f_post_{name}" for name in PHONES]
    heard_index = phones[post_columns].to_numpy(float).argmax(axis=1)
    phones["heard"] = [PHONES[i] for i in heard_index]
    phones["heard_prob"] = phones[post_columns].to_numpy(float).max(axis=1)

    result = {"sentence_scores_0_100": sentence, "words": []}
    for _, w in wt.sort_values("word_idx").iterrows():
        part = phones[phones.word_idx == w.word_idx]
        result["words"].append(
            {
                "word": words[int(w.word_idx)],
                "score_0_100": round(float(w.pred_total) * 10, 1),
                "phones": [
                    {
                        "phone": r.phone,
                        "score_0_2": round(float(r.pred_phone), 2),
                        "possibly_wrong": bool(r.pred_phone < info["mispronounced_threshold"]),
                        "start_sec": round(float(r.start_sec), 2),
                        "end_sec": round(float(r.end_sec), 2),
                        "heard": r.heard,
                        "heard_prob": round(float(r.heard_prob), 2),
                        "target_prob": round(float(r.f_target_post), 2),
                    }
                    for r in part.itertuples()
                ],
            }
        )
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wav", required=True)
    parser.add_argument("--text", required=True, help="the exact words that were spoken")
    parser.add_argument("--models", default="outputs/models")
    parser.add_argument("--acoustic", default="outputs/acoustic_model")
    args = parser.parse_args(argv)

    from .acoustic import AcousticModel, load_audio

    words, phones = text_to_phones(args.text)
    model = AcousticModel(args.acoustic)
    print(json.dumps(score(model.emissions(load_audio(args.wav)), words, phones, args.models), indent=2))


if __name__ == "__main__":
    main()
