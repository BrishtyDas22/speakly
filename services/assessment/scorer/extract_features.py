"""Stage 1 (GPU): run the frozen model once over the corpus and save features."""

import argparse
import json
from pathlib import Path

import pandas as pd

from .data import download, find_root, load_corpus
from .gop import utterance_features


def build_tables(items, emit):
    """emit(wav_path) -> emissions. Returns phone, word and sentence label tables."""
    phone_rows, word_rows, utt_rows, failed = [], [], [], []
    for n, item in enumerate(items, 1):
        words = item["scores"]["words"]
        key = {
            "utt_id": item["utt_id"],
            "split": item["split"],
            "speaker": item["speaker"],
            "age": item["age"],
            "gender": item["gender"],
        }
        try:
            for w in words:
                if len(w["phones"]) != len(w["phones-accuracy"]):
                    raise ValueError("phones and phones-accuracy differ in length")
            rows, timing = utterance_features(emit(item["wav"]), [w["phones"] for w in words])
        except (ValueError, KeyError, RuntimeError, OSError) as error:
            failed.append({"utt_id": item["utt_id"], "split": item["split"], "error": str(error)})
            continue
        for row in rows:
            label = float(words[row["word_idx"]]["phones-accuracy"][row["phone_idx"]])
            phone_rows.append({**key, **row, "y_phone": label})
        for i, w in enumerate(words):
            word_rows.append(
                {
                    **key,
                    "word_idx": i,
                    "word": w["text"],
                    "y_accuracy": float(w["accuracy"]),
                    "y_total": float(w["total"]),
                }
            )
        s = item["scores"]
        utt_rows.append(
            {**key, **timing, **{f"y_{k}": float(s[k]) for k in ("accuracy", "fluency", "prosodic", "total")}}
        )
        if n % 250 == 0:
            print(f"  {n}/{len(items)} utterances")
    return pd.DataFrame(phone_rows), pd.DataFrame(word_rows), pd.DataFrame(utt_rows), failed


def save_tables(out, phones, words, utts, failed):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for name, df in (("phones", phones), ("words", words), ("utterances", utts)):
        df.to_pickle(out / f"{name}.pkl")
    (out / "failed.json").write_text(json.dumps(failed, indent=2))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", default="data", help="where the corpus is, or will be downloaded")
    parser.add_argument("--out", default="outputs/features")
    parser.add_argument("--model-out", default="outputs/acoustic_model")
    parser.add_argument("--limit", type=int, default=0, help="utterances per split, for a quick trial")
    args = parser.parse_args(argv)

    try:
        root = find_root(args.data_dir)
    except FileNotFoundError:
        root = download(args.data_dir)
    items = load_corpus(root)
    if args.limit:
        items = [x for split in ("train", "test") for x in [i for i in items if i["split"] == split][: args.limit]]
    print(f"{len(items)} utterances")

    from .acoustic import AcousticModel, load_audio

    model = AcousticModel()
    print("Running on", model.device)
    phones, words, utts, failed = build_tables(items, lambda p: model.emissions(load_audio(p)))
    if phones.empty:
        raise RuntimeError(f"No utterance could be processed. First error: {failed[:1]}")
    save_tables(args.out, phones, words, utts, failed)
    model.save(args.model_out)
    print(f"Saved {len(phones)} phone rows. Failed utterances: {len(failed)}")


if __name__ == "__main__":
    main()
