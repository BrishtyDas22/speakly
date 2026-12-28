"""Stage 2 (CPU): train the small scoring models and write metrics, tables and charts."""

import argparse
import json
import platform
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.model_selection import GroupKFold
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from . import plots
from .aggregate import feature_columns, utterance_table, word_table
from .metrics import best_threshold, detection_metrics, regression_metrics, speaker_bootstrap_pcc
from .phones import FOCUS_PHONES

SEED = 42
MISPRONOUNCED_BELOW = 0.5  # human phone score (0-2); the corpus marks mispronunciations below this


def candidates():
    return {
        "ridge": lambda: make_pipeline(StandardScaler(), Ridge(alpha=1.0)),
        "boosting": lambda: HistGradientBoostingRegressor(
            max_iter=300, learning_rate=0.05, max_leaf_nodes=31, l2_regularization=1.0, random_state=SEED
        ),
        "mlp": lambda: make_pipeline(
            StandardScaler(),
            MLPRegressor(
                hidden_layer_sizes=(64, 32),
                alpha=1e-2,
                batch_size=256,
                early_stopping=True,
                max_iter=200,
                random_state=SEED,
            ),
        ),
    }


def out_of_fold(build, X, y, groups, folds):
    pred = np.zeros(len(y))
    for fit_idx, val_idx in GroupKFold(n_splits=folds).split(X, y, groups):
        pred[val_idx] = build().fit(X[fit_idx], y[fit_idx]).predict(X[val_idx])
    return pred


def select_and_fit(train, test, target, low, high):
    """Choose a model by speaker-grouped cross-validation on TRAIN, then predict TEST once."""
    columns = feature_columns(train)
    X, y = train[columns].to_numpy(float), train[target].to_numpy(float)
    groups = train["speaker"].to_numpy()
    folds = min(5, len(np.unique(groups)))
    results, oofs = {}, {}
    for name, build in candidates().items():
        oofs[name] = np.clip(out_of_fold(build, X, y, groups, folds), low, high)
        results[name] = regression_metrics(y, oofs[name])
    best = max(results, key=lambda k: -1 if results[k]["pcc"] is None else results[k]["pcc"])
    model = candidates()[best]().fit(X, y)
    test_pred = np.clip(model.predict(test[columns].to_numpy(float)), low, high)
    bundle = {"model": model, "columns": columns, "range": (low, high), "name": best}
    return bundle, oofs[best], test_pred, results


def gop_baseline(train, test):
    """Plain GOP: for each sound, fit a curve from the GOP value to the human score."""

    def design(df):
        g = df["f_gop_mean"].to_numpy(float)
        return np.stack([g, g**2], axis=1)

    fallback = Ridge().fit(design(train), train["y_phone"])
    pred = fallback.predict(design(test))
    for phone, part in train.groupby("phone"):
        mask = (test["phone"] == phone).to_numpy()
        if len(part) >= 30 and mask.any():
            pred[mask] = Ridge().fit(design(part), part["y_phone"]).predict(design(test[mask]))
    return np.clip(pred, 0, 2)


def phone_tables(test, pred, threshold):
    rows = []
    for phone, part in test.assign(pred=pred).groupby("phone"):
        m = regression_metrics(part["y_phone"], part["pred"])
        d = detection_metrics(part["y_phone"] < MISPRONOUNCED_BELOW, part["pred"], threshold)
        rows.append(
            {
                "phone": phone,
                "focus_sound": phone in FOCUS_PHONES,
                "n": m["n"],
                "mispronounced": d["tp"] + d["fn"],
                "pcc": m["pcc"],
                "mae": m["mae"],
                "precision": d["precision"],
                "recall": d["recall"],
                "f1": d["f1"],
            }
        )
    return pd.DataFrame(rows)


def fmt(value):
    return "n/a" if value is None else f"{value:.3f}" if isinstance(value, float) else str(value)


def md_table(rows, columns):
    lines = ["| " + " | ".join(columns) + " |", "|" + " --- |" * len(columns)]
    lines += ["| " + " | ".join(fmt(r.get(c)) for c in columns) + " |" for r in rows]
    return "\n".join(lines)


def write_report(path, m):
    reg = ["name", "n", "pcc", "spearman", "mae", "rmse"]
    det = m["phone"]["detection"]
    text = [
        "# Training report",
        "",
        f"Utterances: train {m['data']['train_utterances']}, test {m['data']['test_utterances']}, "
        f"failed {m['data']['failed']}.",
        "",
        "## Test results",
        "",
        md_table(
            [
                {"name": "plain GOP baseline (phone)", **m["phone"]["baseline"]},
                {"name": "trained model (phone)", **m["phone"]["test"]},
            ]
            + [{"name": f"word {k}", **v["test"]} for k, v in m["word"].items()]
            + [{"name": f"sentence {k}", **v["test"]} for k, v in m["sentence"].items()],
            reg,
        ),
        "",
        f"Phone model PCC 95% interval (by speaker): {m['phone']['pcc_interval']}",
        f"Model beats baseline on PCC: **{m['phone']['beats_baseline']}**",
        "",
        "## Mispronunciation detection (test)",
        "",
        md_table([det], ["share_mispronounced", "precision", "recall", "f1", "false_alarm_rate", "roc_auc", "pr_auc"]),
        "",
        "## By group (phone level)",
        "",
        md_table([{"name": k, **v} for k, v in m["phone"]["by_group"].items()], reg),
        "",
        "## Model selection (cross-validation on training data)",
        "",
        md_table([{"name": k, **v} for k, v in m["phone"]["cross_validation"].items()], reg),
        "",
        "## Caution",
        "",
        "Speakers are Mandarin-speaking adults and children. These numbers do not show accuracy "
        "for Bangladeshi speakers.",
        "",
    ]
    Path(path).write_text("\n".join(text), encoding="utf-8")


def run(features_dir, out_dir):
    features_dir, out = Path(features_dir), Path(out_dir)
    models_dir, report_dir = out / "models", out / "report"
    models_dir.mkdir(parents=True, exist_ok=True)
    report_dir.mkdir(parents=True, exist_ok=True)

    phones = pd.read_pickle(features_dir / "phones.pkl")
    words = pd.read_pickle(features_dir / "words.pkl")
    utts = pd.read_pickle(features_dir / "utterances.pkl")
    failed = json.loads((features_dir / "failed.json").read_text())

    train = phones[phones.split == "train"].reset_index(drop=True)
    test = phones[phones.split == "test"].reset_index(drop=True)
    shared = set(train.speaker) & set(test.speaker)
    if shared:
        print(f"WARNING: {len(shared)} speakers appear in both train and test")

    print("Training phone model ...")
    bundle, oof, pred, cv = select_and_fit(train, test, "y_phone", 0, 2)
    joblib.dump(bundle, models_dir / "phone.joblib")
    train["pred_phone"], test["pred_phone"] = oof, pred  # out-of-fold values avoid leakage later

    baseline = gop_baseline(train, test)
    threshold = best_threshold(train.y_phone < MISPRONOUNCED_BELOW, oof)
    is_bad = (test.y_phone < MISPRONOUNCED_BELOW).to_numpy()
    detection = detection_metrics(is_bad, pred, threshold)

    groups = {}
    for name, mask in {
        "adults (16+)": test.age >= 16,
        "children (15 or younger)": test.age.between(0, 15),
        "female": test.gender.str.lower().str.startswith("f"),
        "male": test.gender.str.lower().str.startswith("m"),
        "focus sounds": test.phone.isin(FOCUS_PHONES),
    }.items():
        if mask.sum() > 2:
            groups[name] = regression_metrics(test.y_phone[mask], pred[mask.to_numpy()])

    metrics = {
        "data": {
            "train_utterances": int(train.utt_id.nunique()),
            "test_utterances": int(test.utt_id.nunique()),
            "train_phones": len(train),
            "test_phones": len(test),
            "failed": len(failed),
            "shared_speakers": len(shared),
        },
        "phone": {
            "chosen_model": bundle["name"],
            "cross_validation": cv,
            "test": regression_metrics(test.y_phone, pred),
            "baseline": regression_metrics(test.y_phone, baseline),
            "pcc_interval": speaker_bootstrap_pcc(test.y_phone, pred, test.speaker),
            "detection": detection,
            "baseline_detection": detection_metrics(
                is_bad, baseline, best_threshold(train.y_phone < MISPRONOUNCED_BELOW, gop_baseline(train, train))
            ),
            "by_group": groups,
        },
        "word": {},
        "sentence": {},
    }
    metrics["phone"]["beats_baseline"] = bool(
        (metrics["phone"]["test"]["pcc"] or -1) > (metrics["phone"]["baseline"]["pcc"] or -1)
    )

    table = phone_tables(test, pred, threshold)
    table.to_csv(report_dir / "per_phone.csv", index=False)
    test[["utt_id", "speaker", "age", "word_idx", "phone", "y_phone", "pred_phone"]].to_csv(
        report_dir / "test_phone_predictions.csv", index=False
    )

    timing_cols = ["utt_id"] + [c for c in utts.columns if c.startswith("t_")]
    levels = {
        "word": (
            pd.concat([word_table(train), word_table(test)]),
            words,
            ["utt_id", "word_idx"],
            ["accuracy", "total"],
        ),
        "sentence": (
            pd.concat([utterance_table(train, utts[timing_cols]), utterance_table(test, utts[timing_cols])]),
            utts.drop(columns=timing_cols[1:]),
            ["utt_id"],
            ["accuracy", "fluency", "prosodic", "total"],
        ),
    }
    for level, (features, labels, keys, targets) in levels.items():
        print(f"Training {level} models ...")
        merged = labels.merge(features, on=keys, how="inner")
        tr, te = merged[merged.split == "train"], merged[merged.split == "test"]
        for target in targets:
            b, _, p, c = select_and_fit(tr, te, f"y_{target}", 0, 10)
            joblib.dump(b, models_dir / f"{level}_{target}.joblib")
            metrics[level][target] = {
                "chosen_model": b["name"],
                "cross_validation": c,
                "test": regression_metrics(te[f"y_{target}"], p),
            }
            te[keys + ["speaker", f"y_{target}"]].assign(prediction=p).to_csv(
                report_dir / f"test_{level}_{target}.csv", index=False
            )
            plots.predicted_vs_human(
                te[f"y_{target}"].to_numpy(), p, f"{level}: {target}", report_dir / f"{level}_{target}.png"
            )

    plots.predicted_vs_human(test.y_phone.to_numpy(), pred, "Phone scores", report_dir / "phone_scores.png")
    if is_bad.any() and (~is_bad).any():
        plots.roc_pr(is_bad, pred, report_dir)
    plots.confusion(detection, report_dir / "confusion_matrix.png")
    plots.per_phone(table, report_dir / "per_phone_pcc.png")

    # Learning curve: would more training speakers help?
    columns = bundle["columns"]
    order = np.random.default_rng(SEED).permutation(train.speaker.unique())
    sizes, values = [], []
    for share in (0.2, 0.4, 0.6, 0.8, 1.0):
        chosen = order[: max(1, int(len(order) * share))]
        part = train[train.speaker.isin(chosen)]
        model = candidates()[bundle["name"]]().fit(part[columns].to_numpy(float), part.y_phone)
        value = regression_metrics(test.y_phone, model.predict(test[columns].to_numpy(float)))["pcc"]
        sizes.append(len(chosen))
        values.append(np.nan if value is None else value)
    metrics["phone"]["learning_curve"] = {"speakers": sizes, "test_pcc": values}
    plots.learning_curve(sizes, values, report_dir / "learning_curve.png")

    info = {
        "mispronounced_threshold": threshold,
        "sklearn": sklearn.__version__,
        "numpy": np.__version__,
        "python": platform.python_version(),
    }
    (models_dir / "info.json").write_text(json.dumps(info, indent=2))
    (report_dir / "metrics.json").write_text(json.dumps(metrics, indent=2))
    write_report(report_dir / "report.md", metrics)
    print("Done. Open", report_dir / "report.md")
    return metrics


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--features", default="outputs/features")
    parser.add_argument("--out", default="outputs")
    args = parser.parse_args(argv)
    run(args.features, args.out)


if __name__ == "__main__":
    main()
