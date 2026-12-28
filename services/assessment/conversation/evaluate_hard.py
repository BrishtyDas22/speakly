"""Compare the two relevance methods on the hard sets: python -m conversation.evaluate_hard

Prints, for each set, how well each method separates answers from same-topic non-answers ('hard') and from
unrelated answers ('off'), as AUC (1.0 perfect, 0.5 chance). Needs outputs/minilm and outputs/xenc_nli.
"""

from pathlib import Path

import numpy as np

from . import relevance
from .hard_set import ITEMS, ITEMS_FRESH, QUESTIONS, QUESTIONS_FRESH


def auc(y, s):
    """Chance that a random answer scores higher than a random non-answer (ties count half)."""
    pos, neg = s[y == 1], s[y == 0]
    return float(np.mean([(p > n) + 0.5 * (p == n) for p in pos for n in neg]))


def main(root="."):
    mini = relevance.load(relevance.default_dir(root))
    nli = relevance.load_nli(relevance.nli_dir(root))
    for name, items, questions in (
        ("set 1 (50 items)", ITEMS, QUESTIONS),
        ("fresh set (30 items)", ITEMS_FRESH, QUESTIONS_FRESH),
    ):
        y = np.array([i[2] for i in items])
        kind = np.array([i[3] for i in items])
        old = np.array(
            [relevance.check(*mini, questions[i[0]][0], i[1], questions[i[0]][1])["score"] for i in items], float
        )
        new = np.array(
            [relevance.check(*mini, questions[i[0]][0], i[1], questions[i[0]][1], nli=nli)["score"] for i in items],
            float,
        )
        print(f"\n{name}")
        for label, s in (("embedding similarity (old)", old), ("entailment (new)", new)):
            hard = np.isin(kind, ["answer", "hard"])
            off = np.isin(kind, ["answer", "off"])
            print(
                f"  {label:28} AUC all {auc(y, s):.2f}"
                f"  vs same-topic non-answers {auc(y[hard], s[hard]):.2f}  vs unrelated {auc(y[off], s[off]):.2f}"
                f"  | 'on topic' (60+): answers {int(((s >= 60) & (y == 1)).sum())}/{int((y == 1).sum())},"
                f" same-topic non-answers {int(((s >= 60) & (kind == 'hard')).sum())}/{int((kind == 'hard').sum())}"
            )


if __name__ == "__main__":
    main(Path("."))
