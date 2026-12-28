"""Evaluation metrics."""

import numpy as np
from scipy.stats import pearsonr, spearmanr
from sklearn.metrics import average_precision_score, confusion_matrix, precision_recall_fscore_support, roc_auc_score


def _corr(func, y, p):
    if len(y) < 3 or np.std(y) == 0 or np.std(p) == 0:
        return None
    return float(func(y, p)[0])


def regression_metrics(y, p):
    y, p = np.asarray(y, float), np.asarray(p, float)
    error = p - y
    return {
        "n": int(len(y)),
        "pcc": _corr(pearsonr, y, p),
        "spearman": _corr(spearmanr, y, p),
        "mae": float(np.abs(error).mean()),
        "mse": float((error**2).mean()),
        "rmse": float(np.sqrt((error**2).mean())),
    }


def best_threshold(is_bad, pred_score):
    """Score threshold (below it = mispronounced) that maximises F1. Use on TRAINING data only."""
    is_bad, pred_score = np.asarray(is_bad, bool), np.asarray(pred_score, float)
    candidates = np.unique(np.quantile(pred_score, np.linspace(0.005, 0.995, 199)))
    f1 = []
    for t in candidates:
        flagged = pred_score < t
        true_pos = (flagged & is_bad).sum()
        f1.append(2 * true_pos / max(flagged.sum() + is_bad.sum(), 1))
    return float(candidates[int(np.argmax(f1))])


def detection_metrics(is_bad, pred_score, threshold):
    """Mispronunciation detection. The positive class is 'mispronounced'."""
    is_bad = np.asarray(is_bad, bool)
    flagged = np.asarray(pred_score, float) < threshold
    precision, recall, f1, _ = precision_recall_fscore_support(is_bad, flagged, average="binary", zero_division=0)
    tn, fp, fn, tp = confusion_matrix(is_bad, flagged, labels=[False, True]).ravel()
    both = is_bad.any() and (~is_bad).any()
    return {
        "threshold": float(threshold),
        "share_mispronounced": float(is_bad.mean()),
        "precision": float(precision),
        "recall": float(recall),
        "f1": float(f1),
        "accuracy": float((flagged == is_bad).mean()),
        "false_alarm_rate": float(fp / max(fp + tn, 1)),
        "roc_auc": float(roc_auc_score(is_bad, -np.asarray(pred_score))) if both else None,
        "pr_auc": float(average_precision_score(is_bad, -np.asarray(pred_score))) if both else None,
        "tp": int(tp),
        "fp": int(fp),
        "fn": int(fn),
        "tn": int(tn),
    }


def speaker_bootstrap_pcc(y, p, speakers, rounds=500, seed=0):
    """95% interval of PCC, resampling whole speakers."""
    y, p, speakers = np.asarray(y, float), np.asarray(p, float), np.asarray(speakers)
    rng = np.random.default_rng(seed)
    groups = [np.flatnonzero(speakers == s) for s in np.unique(speakers)]
    values = []
    for _ in range(rounds):
        idx = np.concatenate([groups[i] for i in rng.integers(0, len(groups), len(groups))])
        value = _corr(pearsonr, y[idx], p[idx])
        if value is not None:
            values.append(value)
    if not values:
        return None
    return [float(np.percentile(values, 2.5)), float(np.percentile(values, 97.5))]
