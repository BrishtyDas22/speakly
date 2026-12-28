"""Tests on synthetic data. They check the code, not pronunciation accuracy."""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from scorer import extract_features, second_check, train  # noqa: E402
from scorer.alignment import forced_align  # noqa: E402
from scorer.data import find_root, load_corpus  # noqa: E402
from scorer.gop import phone_emissions  # noqa: E402
from scorer.metrics import detection_metrics, regression_metrics  # noqa: E402
from scorer.phones import ARPA_TO_IPA, PHONE_ID, PHONES, parse_phone  # noqa: E402
from scorer.predict import load_model, read_checksums, score  # noqa: E402


def test_alignment_with_repeated_phone():
    frames = [0, 1, 1, 0, 1, 2, 0]
    probs = np.full((len(frames), 3), 0.01)
    probs[np.arange(len(frames)), frames] = 0.98
    assert forced_align(np.log(probs), [1, 1, 2]) == [(1, 3), (4, 5), (5, 6)]


def test_alignment_too_short():
    try:
        forced_align(np.log(np.full((2, 3), 1 / 3)), [1, 1, 2])
    except ValueError:
        return
    raise AssertionError("expected ValueError")


def test_parse_and_token_grouping():
    assert parse_phone("AH0_B") == ("AH", 0)
    tokens = sorted({t for ts in ARPA_TO_IPA.values() for t in ts})
    vocab = {"<pad>": 0, **{t: i + 1 for i, t in enumerate(tokens)}}
    log_probs = np.log(np.full((4, len(vocab)), 1 / len(vocab)))
    out = phone_emissions(log_probs, vocab)
    assert out.shape == (4, len(PHONES) + 1)
    assert np.isclose(np.exp(out[0, PHONE_ID["AH"] + 1]), 4 / len(vocab))


def test_metrics():
    assert np.isclose(regression_metrics([0, 1, 2], [0, 1, 2])["pcc"], 1.0)
    m = detection_metrics([True, False, True, False], [0.1, 1.9, 1.8, 0.2], 1.0)
    assert (m["tp"], m["fp"], m["fn"], m["tn"]) == (1, 1, 1, 1)


def make_corpus(root, rng):
    """A tiny fake corpus in the same layout as speechocean762."""
    scores, truth = {}, {}
    for split, speakers in (("train", range(12)), ("test", range(12, 18))):
        folder = root / split
        folder.mkdir(parents=True)
        scp, utt2spk, ages, genders = [], [], [], []
        for s in speakers:
            spk = f"{s:04d}"
            ages.append(f"{spk} {10 if s % 2 else 30}")
            genders.append(f"{spk} {'f' if s % 3 else 'm'}")
            for u in range(8):
                utt = f"{spk}{u:03d}"
                wav = root / "WAVE" / f"SPEAKER{spk}" / f"{utt}.WAV"
                wav.parent.mkdir(parents=True, exist_ok=True)
                wav.write_bytes(b"")
                scp.append(f"{utt} WAVE/SPEAKER{spk}/{utt}.WAV")
                utt2spk.append(f"{utt} {spk}")
                words, flat = [], []
                for _ in range(3):
                    phones = [str(p) for p in rng.choice(PHONES, 3)]
                    quality = [float(q) for q in rng.choice([0.0, 1.0, 2.0], 3, p=[0.2, 0.2, 0.6])]
                    flat += list(zip(phones, quality, strict=False))
                    words.append(
                        {
                            "text": "WORD",
                            "phones": phones,
                            "phones-accuracy": quality,
                            "accuracy": 5 * np.mean(quality),
                            "total": 5 * np.mean(quality),
                        }
                    )
                mean = 5 * float(np.mean([q for _, q in flat]))
                scores[utt] = {"words": words, "accuracy": mean, "fluency": mean, "prosodic": mean, "total": mean}
                truth[utt] = flat
        for name, lines in (("wav.scp", scp), ("utt2spk", utt2spk), ("spk2age", ages), ("spk2gender", genders)):
            (folder / name).write_text("\n".join(lines) + "\n")
    (root / "resource").mkdir()
    (root / "resource" / "scores.json").write_text(json.dumps(scores))
    return truth


def fake_emissions(flat, rng):
    """Better pronunciation -> more probability on the expected phone."""
    frames = []
    for phone, quality in flat:
        for kind in ("blank", "phone", "phone"):
            p = np.full(len(PHONES) + 1, 0.002)
            if kind == "blank":
                p[0] = 0.9
            else:
                strength = float(np.clip(0.1 + 0.4 * quality + rng.normal(0, 0.05), 0.02, 0.9))
                p[PHONE_ID[phone] + 1] = strength
                p[rng.integers(1, len(PHONES) + 1)] += 1 - strength
            frames.append(p / p.sum())
    return np.log(np.array(frames))


def test_end_to_end(tmp_path):
    rng = np.random.default_rng(0)
    truth = make_corpus(tmp_path / "corpus", rng)
    items = load_corpus(find_root(tmp_path))
    assert len(items) == 18 * 8
    tables = extract_features.build_tables(items, lambda wav: fake_emissions(truth[wav.stem], rng))
    assert not tables[3]
    extract_features.save_tables(tmp_path / "features", *tables)
    m = train.run(tmp_path / "features", tmp_path / "out")
    assert m["data"]["shared_speakers"] == 0
    assert m["phone"]["test"]["pcc"] > 0.7
    assert m["phone"]["detection"]["f1"] > 0.6
    for name in (
        "report.md",
        "metrics.json",
        "per_phone.csv",
        "roc_pr.png",
        "confusion_matrix.png",
        "learning_curve.png",
    ):
        assert (tmp_path / "out" / "report" / name).exists()

    checks = second_check.run(tmp_path / "features", tmp_path / "out")
    current, _, either, _ = checks["test"]
    assert either["recall"] >= current["recall"]  # adding a check can only flag more
    assert (tmp_path / "out" / "second_check.md").exists()

    flat = truth["0000000"]
    words = [[p for p, _ in flat[i : i + 3]] for i in (0, 3, 6)]
    models = tmp_path / "out" / "models"
    trained = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in models.glob("*.joblib")}
    result = score(fake_emissions(flat, rng), ["a", "b", "c"], words, models, checksums=trained)
    assert len(result["words"]) == 3 and 0 <= result["sentence_scores_0_100"]["total"] <= 100


def test_model_with_wrong_checksum_is_not_loaded(tmp_path):
    model = tmp_path / "phone.joblib"
    model.write_bytes(b"not the expected file")
    for checksums in ({}, {"phone.joblib": "0" * 64}):
        with pytest.raises(ValueError):
            load_model(model, checksums)


def test_committed_checksum_list():
    listed = read_checksums()
    assert sum(name.endswith(".joblib") for name in listed) == 7
    assert all(len(digest) == 64 for digest in listed.values())
