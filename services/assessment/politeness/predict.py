"""Score sentences on the laptop, or check the model against your own labelled office sentences.

python -m politeness.predict --text "Send me the file."
python -m politeness.predict --csv my_sentences.csv      (columns: text,label with label 1 = blunt to 5 = very polite)
"""

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

from language_feedback.rules import COMMAND_ADVICE, direct_commands
from scorer.checksums import verify_folder

from .train import predict_scores


def to_0_100(raw, quantiles):
    """Rank among the training requests: 50 means more polite than half of them. Not the PRD rubric."""
    return np.interp(raw, quantiles, np.linspace(0, 100, len(quantiles)))


def load(model_dir, checksums=None):
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    verify_folder(model_dir, "politeness", checksums)
    info = json.loads((Path(model_dir) / "info.json").read_text())
    model = AutoModelForSequenceClassification.from_pretrained(model_dir, use_safetensors=True)
    try:
        tokenizer = AutoTokenizer.from_pretrained(model_dir)
    except Exception as error:  # tokenizer files saved by a newer transformers: use the unchanged base one
        print(f"Using the {info['base_model']} tokenizer ({type(error).__name__})")
        tokenizer = AutoTokenizer.from_pretrained(info["base_model"])
    return model, tokenizer, info


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--text", action="append")
    group.add_argument("--csv")
    parser.add_argument("--model", default="outputs/politeness/model")
    parser.add_argument(
        "--audience",
        default="client",
        choices=sorted(COMMAND_ADVICE),
        help="who is being spoken to; changes the command flag, not the model score",
    )
    args = parser.parse_args(argv)

    table = pd.read_csv(args.csv) if args.csv else pd.DataFrame({"text": args.text})
    model, tokenizer, info = load(args.model)
    table["score_0_100"] = to_0_100(predict_scores(model, tokenizer, list(table.text), "cpu"), info["quantiles"]).round(
        1
    )
    hits = [direct_commands(text, args.audience) for text in table.text]
    table["soften_command"] = [found[0]["advice"] if found else "no" for found in hits]
    print(table.to_string(index=False))
    if "label" in table and table.label.nunique() > 1:
        print(
            f"\nRank agreement with your labels (Spearman): {spearmanr(table.label, table.score_0_100)[0]:.3f}"
            f" on {len(table)} sentences"
        )


if __name__ == "__main__":
    main()
