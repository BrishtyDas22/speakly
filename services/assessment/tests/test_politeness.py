"""Tests on made-up data and a tiny untrained model. They check the code, not politeness accuracy."""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from politeness import data, predict, train  # noqa: E402

POLITE = ["could you please help me", "would you mind checking this please", "thank you could you look"]
BLUNT = ["send it now", "you broke this fix it", "why did you do that"]


def make_corpus(folder, n=60):
    folder.mkdir(parents=True)
    lines = []
    for i in range(n):
        polite = i % 2 == 0
        text = f"{(POLITE if polite else BLUNT)[i % 3]} item {i}"
        lines.append(
            json.dumps(
                {
                    "id": str(i),
                    "text": text,
                    "meta": {
                        "Normalized Score": 1.0 + 0.01 * i if polite else -1.0 - 0.01 * i,
                        "Binary": 1 if polite else -1,
                    },
                }
            )
        )
    (folder / "utterances.jsonl").write_text("\n".join(lines), encoding="utf-8")


def test_split_has_no_repeated_text(tmp_path):
    make_corpus(tmp_path / "c")
    table = data.split(data.load_corpus(tmp_path / "c", "x"))
    assert table.split.value_counts().to_dict() == {"train": 48, "validation": 6, "test": 6}
    assert table.text.is_unique


def test_train_save_and_reload(tmp_path):
    from transformers import BertConfig, BertForSequenceClassification, BertTokenizer

    make_corpus(tmp_path / "c")
    table = data.split(data.load_corpus(tmp_path / "c", "x"))
    words = sorted({w for text in table.text for w in text.split()})
    (tmp_path / "vocab.txt").write_text("\n".join(["[PAD]", "[UNK]", "[CLS]", "[SEP]", "[MASK]"] + words))
    tokenizer = BertTokenizer(str(tmp_path / "vocab.txt"))
    model = BertForSequenceClassification(
        BertConfig(
            vocab_size=len(tokenizer),
            hidden_size=32,
            num_hidden_layers=1,
            num_attention_heads=2,
            intermediate_size=64,
            num_labels=1,
        )
    )
    metrics = train.run(table, model, tokenizer, tmp_path / "out", "cpu", epochs=2, base_model="none")
    assert len(metrics["history"]) == 2
    assert metrics["test"]["word baseline"]["auc_polite_vs_impolite"] > 0.9
    assert (tmp_path / "out" / "report" / "report.md").exists()

    folder = tmp_path / "out" / "model"
    trained = {f"politeness/{p.name}": hashlib.sha256(p.read_bytes()).hexdigest() for p in folder.iterdir()}
    with pytest.raises(ValueError):
        predict.load(folder)  # not the team's model: refused
    loaded, tok, info = predict.load(folder, checksums=trained)
    scores = predict.to_0_100(train.predict_scores(loaded, tok, ["send it now"], "cpu"), info["quantiles"])
    assert 0 <= scores[0] <= 100
    assert np.isclose(predict.to_0_100(info["quantiles"][-1], info["quantiles"]), 100)
