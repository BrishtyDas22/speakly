"""Charts written next to the metrics."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.metrics import precision_recall_curve, roc_curve


def _save(fig, path):
    fig.tight_layout()
    fig.savefig(path, dpi=130)
    plt.close(fig)


def predicted_vs_human(y, p, title, path):
    levels = np.unique(np.round(y))
    fig, ax = plt.subplots(figsize=(7, 4))
    ax.boxplot([p[np.round(y) == v] for v in levels], showfliers=False)
    ax.set_xticks(range(1, len(levels) + 1), [f"{v:g}" for v in levels])
    ax.set(title=title, xlabel="Human score (rounded)", ylabel="Model score")
    _save(fig, path)


def roc_pr(is_bad, pred, folder):
    fpr, tpr, _ = roc_curve(is_bad, -pred)
    precision, recall, _ = precision_recall_curve(is_bad, -pred)
    fig, axes = plt.subplots(1, 2, figsize=(10, 4))
    axes[0].plot(fpr, tpr)
    axes[0].plot([0, 1], [0, 1], "--", color="grey")
    axes[0].set(title="ROC curve", xlabel="False alarm rate", ylabel="Recall")
    axes[1].plot(recall, precision)
    axes[1].axhline(np.mean(is_bad), linestyle="--", color="grey")
    axes[1].set(title="Precision-recall curve", xlabel="Recall", ylabel="Precision")
    _save(fig, folder / "roc_pr.png")


def confusion(m, path):
    grid = np.array([[m["tn"], m["fp"]], [m["fn"], m["tp"]]])
    fig, ax = plt.subplots(figsize=(4.5, 4))
    ax.imshow(grid, cmap="Blues")
    for (i, j), value in np.ndenumerate(grid):
        ax.text(j, i, f"{value}", ha="center", va="center",
                color="white" if value > grid.max() / 2 else "black")
    ax.set_xticks([0, 1], ["OK", "Flagged"])
    ax.set_yticks([0, 1], ["OK", "Mispronounced"])
    ax.set(title="Phone confusion matrix", xlabel="Model", ylabel="Human")
    _save(fig, path)


def per_phone(table, path):
    data = table.dropna(subset=["pcc"]).sort_values("pcc")
    if data.empty:
        return
    fig, ax = plt.subplots(figsize=(10, 4))
    ax.bar(data["phone"], data["pcc"])
    ax.set(title="Correlation with human scores, per sound", ylabel="PCC")
    ax.tick_params(axis="x", rotation=90)
    _save(fig, path)


def learning_curve(sizes, values, path):
    fig, ax = plt.subplots(figsize=(6, 4))
    ax.plot(sizes, values, marker="o")
    ax.set(title="Learning curve (phone model)", xlabel="Training speakers", ylabel="Test PCC")
    _save(fig, path)
