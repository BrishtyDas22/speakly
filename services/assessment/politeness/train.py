"""Fine-tune a small encoder to predict politeness, and compare it with a simple baseline.

The best epoch is chosen on the validation split; the test split is scored once.
Example (Kaggle, GPU):
    python -m politeness.train --data-dir /kaggle/temp/politeness --out /kaggle/working/politeness_out
"""

import argparse
import json
import random
import shutil
from pathlib import Path

import numpy as np
from scipy.stats import pearsonr, spearmanr
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import Ridge
from sklearn.metrics import roc_auc_score
from sklearn.pipeline import make_pipeline

from .data import load_all

BASE_MODEL = "distilroberta-base"  # Apache-2.0
SEED = 42
MAX_TOKENS = 128


def evaluate(table, predicted):
    """Correlation with the human score, and how well polite is separated from impolite."""
    truth, predicted = table.score.to_numpy(float), np.asarray(predicted, float)
    ends = table.label.to_numpy() != 0  # neutral items are left out of the AUC
    return {
        "n": int(len(table)),
        "pcc": float(pearsonr(truth, predicted)[0]),
        "spearman": float(spearmanr(truth, predicted)[0]),
        "mae": float(np.abs(truth - predicted).mean()),
        "auc_polite_vs_impolite": float(roc_auc_score(table.label.to_numpy()[ends] == 1, predicted[ends])),
    }


def baseline(train, others):
    """Word and word-pair counts with a linear model: the bar the encoder has to beat."""
    model = make_pipeline(TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True), Ridge(alpha=1.0))
    model.fit(train.text, train.score)
    return [model.predict(part.text) for part in others]


def predict_scores(model, tokenizer, texts, device, batch_size=64):
    import torch

    model.eval()
    out = []
    with torch.inference_mode():
        for start in range(0, len(texts), batch_size):
            batch = tokenizer(
                list(texts[start : start + batch_size]),
                padding=True,
                truncation=True,
                max_length=MAX_TOKENS,
                return_tensors="pt",
            ).to(device)
            out.extend(model(**batch).logits[:, 0].float().cpu().numpy())
    return np.array(out, dtype=float)


def fine_tune(model, tokenizer, train, validation, device, epochs, batch_size=32, lr=2e-5):
    """Train with squared error; keep the weights of the epoch with the best validation correlation."""
    import torch

    texts, scores = list(train.text), train.score.to_numpy(np.float32)
    model.to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    steps = epochs * int(np.ceil(len(texts) / batch_size))
    schedule = torch.optim.lr_scheduler.LinearLR(optimizer, start_factor=1.0, end_factor=0.05, total_iters=steps)
    rng = np.random.default_rng(SEED)
    best, best_state, history = -np.inf, None, []
    for epoch in range(1, epochs + 1):
        model.train()
        order = rng.permutation(len(texts))
        total = 0.0
        for start in range(0, len(texts), batch_size):
            index = order[start : start + batch_size]
            batch = tokenizer(
                [texts[i] for i in index], padding=True, truncation=True, max_length=MAX_TOKENS, return_tensors="pt"
            ).to(device)
            target = torch.tensor(scores[index], device=device)
            loss = torch.nn.functional.mse_loss(model(**batch).logits[:, 0], target)
            optimizer.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            optimizer.step()
            schedule.step()
            total += loss.item() * len(index)
        pcc = float(pearsonr(validation.score, predict_scores(model, tokenizer, list(validation.text), device))[0])
        history.append({"epoch": epoch, "train_mse": total / len(texts), "validation_pcc": pcc})
        print(f"  epoch {epoch}: train MSE {total / len(texts):.3f}  validation PCC {pcc:.3f}", flush=True)
        if np.isfinite(pcc) and pcc > best:
            best, best_state = pcc, {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
    if best_state is None:
        raise RuntimeError("No epoch gave a usable validation correlation")
    model.load_state_dict(best_state)
    return history


def report_text(metrics):
    columns = ["n", "pcc", "spearman", "mae", "auc_polite_vs_impolite"]
    lines = [
        "# Politeness training report",
        "",
        "## Test results",
        "",
        "| model | " + " | ".join(columns) + " |",
        "|" + " --- |" * (len(columns) + 1),
    ]
    for name, values in metrics["test"].items():
        cells = [str(values["n"])] + [f"{values[c]:.3f}" for c in columns[1:]]
        lines.append(f"| {name} | " + " | ".join(cells) + " |")
    lines += [
        "",
        "## Limits",
        "",
        "The data is written requests from Wikipedia and Stack Exchange, not spoken office English. "
        "These numbers do not show how well the model judges employees' speech.",
        "",
    ]
    return "\n".join(lines)


def run(table, model, tokenizer, out_dir, device, epochs, base_model=BASE_MODEL):
    out = Path(out_dir)
    (out / "model").mkdir(parents=True, exist_ok=True)
    (out / "report").mkdir(parents=True, exist_ok=True)
    train, validation, test = (table[table.split == s].reset_index(drop=True) for s in ("train", "validation", "test"))
    print(f"train {len(train)}, validation {len(validation)}, test {len(test)}")

    base_validation, base_test = baseline(train, [validation, test])
    history = fine_tune(model, tokenizer, train, validation, device, epochs)
    predicted = predict_scores(model, tokenizer, list(test.text), device)

    metrics = {
        "history": history,
        "validation": {"word baseline": evaluate(validation, base_validation)},
        "test": {"word baseline": evaluate(test, base_test), "fine-tuned encoder": evaluate(test, predicted)},
    }
    for source in sorted(test.source.unique()):
        mask = (test.source == source).to_numpy()
        metrics["test"][f"fine-tuned encoder ({source} only)"] = evaluate(test[mask], predicted[mask])

    model.save_pretrained(out / "model", safe_serialization=True)
    tokenizer.save_pretrained(out / "model")
    # 101 percentiles of the training scores turn a raw output into a 0-100 rank in the app
    info = {"base_model": base_model, "quantiles": np.quantile(train.score, np.linspace(0, 1, 101)).tolist()}
    (out / "model" / "info.json").write_text(json.dumps(info))
    (out / "report" / "metrics.json").write_text(json.dumps(metrics, indent=2))
    (out / "report" / "report.md").write_text(report_text(metrics), encoding="utf-8")
    test.assign(prediction=predicted).to_csv(out / "report" / "test_predictions.csv", index=False)
    return metrics


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", default="data/politeness")
    parser.add_argument("--out", default="outputs/politeness")
    parser.add_argument("--epochs", type=int, default=4)
    args = parser.parse_args(argv)

    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    random.seed(SEED)
    torch.manual_seed(SEED)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    print("Running on", device)
    table = load_all(args.data_dir)
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL)
    model = AutoModelForSequenceClassification.from_pretrained(BASE_MODEL, num_labels=1)
    run(table, model, tokenizer, args.out, device, args.epochs)

    out = Path(args.out)
    for name in ("model", "report"):
        shutil.make_archive(str(out / f"politeness_{name}_download"), "zip", out / name)
    print((out / "report" / "report.md").read_text(encoding="utf-8"))
    print("Download the politeness_*_download.zip files from", out.resolve())


if __name__ == "__main__":
    main()
