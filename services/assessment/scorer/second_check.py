"""Test a second mispronunciation check: flag a sound when the acoustic model hears another sound instead.

Needs only phones.pkl (CPU). Cut-offs are chosen on training data; the test split is used for reporting only.
Example: python -m scorer.second_check --features outputs/features --out outputs
"""

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from .metrics import best_threshold, detection_metrics
from .phones import FOCUS_PHONES
from .train import MISPRONOUNCED_BELOW, md_table, select_and_fit

# f_margin = probability of the expected sound minus that of the strongest other sound (-1 to 1)
CUTS = np.round(np.linspace(-0.95, 0.95, 39), 2)


def flag_metrics(is_bad, flagged):
    m = detection_metrics(is_bad, (~np.asarray(flagged, bool)).astype(float), 0.5)
    return {**m, "flagged": m["tp"] + m["fp"]}


def best_cut(is_bad, margin, already_flagged):
    """Margin cut-off with the highest F1 when added to the flags already raised."""
    f1 = [flag_metrics(is_bad, already_flagged | (margin < cut))["f1"] for cut in CUTS]
    return float(CUTS[int(np.argmax(f1))])


def run(features_dir, out_dir):
    phones = pd.read_pickle(Path(features_dir) / "phones.pkl")
    train = phones[phones.split == "train"].reset_index(drop=True)
    test = phones[phones.split == "test"].reset_index(drop=True)

    print("Refitting the phone model (a few minutes) ...")
    _, oof, pred, _ = select_and_fit(train, test, "y_phone", 0, 2)
    bad = {
        "train": (train.y_phone < MISPRONOUNCED_BELOW).to_numpy(),
        "test": (test.y_phone < MISPRONOUNCED_BELOW).to_numpy(),
    }
    margin = {"train": train.f_margin.to_numpy(float), "test": test.f_margin.to_numpy(float)}
    threshold = best_threshold(bad["train"], oof)
    scorer = {"train": oof < threshold, "test": pred < threshold}  # train flags are out-of-fold
    none = np.zeros(len(train), bool)

    alone = best_cut(bad["train"], margin["train"], none)
    added = best_cut(bad["train"], margin["train"], scorer["train"])
    methods = {
        "current scorer": lambda s: scorer[s],
        f"margin only (< {alone})": lambda s: margin[s] < alone,
        "scorer OR another sound stronger (< 0)": lambda s: scorer[s] | (margin[s] < 0),
        f"scorer OR margin (< {added})": lambda s: scorer[s] | (margin[s] < added),
    }
    results = {
        split: [{"method": name, **flag_metrics(bad[split], flags(split))} for name, flags in methods.items()]
        for split in ("train", "test")
    }

    sounds = []
    both = methods["scorer OR another sound stronger (< 0)"]("test")
    for phone in sorted(FOCUS_PHONES):
        mask = (test.phone == phone).to_numpy()
        if not mask.any():
            continue
        for name, flags in (("current", scorer["test"]), ("with second check", both)):
            sounds.append({"phone": phone, "method": name, **flag_metrics(bad["test"][mask], flags[mask])})

    columns = ["method", "precision", "recall", "f1", "false_alarm_rate", "flagged", "tp", "fp", "fn"]
    text = "\n".join(
        [
            "# Second check",
            "",
            "## Training speakers (choose the method here)",
            "",
            md_table(results["train"], columns),
            "",
            "## Test speakers (report only, do not choose by these)",
            "",
            md_table(results["test"], columns),
            "",
            "## Focus sounds on test",
            "",
            md_table(sounds, ["phone"] + columns),
            "",
        ]
    )
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    (out / "second_check.md").write_text(text, encoding="utf-8")
    print(text)
    return results


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--features", default="outputs/features")
    parser.add_argument("--out", default="outputs")
    args = parser.parse_args(argv)
    run(args.features, args.out)


if __name__ == "__main__":
    main()
