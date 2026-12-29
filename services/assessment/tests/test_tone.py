"""Tone training, end to end, with a tiny untrained model and generated sounds. No downloads."""

import numpy as np
import pytest

from tone import train


def test_find_clips_and_split_keep_actors_apart(tmp_path):
    for folder in ("a", "b"):  # Kaggle copies can hold the same files twice
        (tmp_path / folder).mkdir()
        for actor in range(1001, 1013):
            for code in ("ANG", "HAP", "NEU", "SAD", "FEA"):
                (tmp_path / folder / f"{actor}_IEO_{code}_XX.wav").write_bytes(b"")
    (tmp_path / "notes.wav").write_bytes(b"")
    clips = train.find_clips(tmp_path)
    assert len(clips) == 48 and {c[2] for c in clips} == set(train.LABELS)
    split = train.split_by_actor(clips)
    actors = [{c[1] for c in split[name]} for name in ("train", "validation", "test")]
    assert [len(a) for a in actors] == [8, 2, 2] and len(set.union(*actors)) == 12


def test_evaluate_counts_mistakes():
    result = train.evaluate([0, 0, 1, 2], [0, 1, 1, 2])
    assert result["accuracy"] == 0.75 and result["balanced_accuracy"] == pytest.approx((0.5 + 1 + 1) / 3)
    assert result["confusion"][0][1] == 1


def test_run_end_to_end(tmp_path):
    torch = pytest.importorskip("torch")
    sf = pytest.importorskip("soundfile")
    from transformers import Wav2Vec2Config, Wav2Vec2FeatureExtractor, Wav2Vec2ForSequenceClassification

    rng = np.random.default_rng(0)
    data = tmp_path / "data"
    data.mkdir()
    for actor in range(1001, 1007):
        for i, code in enumerate(("ANG", "HAP", "NEU", "SAD")):
            tone = np.sin(2 * np.pi * (150 + 100 * i) * np.arange(8000 + actor % 3 * 400) / 16000) * 0.3
            sf.write(data / f"{actor}_DFA_{code}_XX.wav", tone + rng.standard_normal(len(tone)) * 0.01, 16000)
    torch.manual_seed(0)
    config = Wav2Vec2Config(
        hidden_size=16,
        num_hidden_layers=1,
        num_attention_heads=2,
        intermediate_size=32,
        conv_dim=(8, 8),
        conv_stride=(5, 4),
        conv_kernel=(10, 8),
        num_conv_pos_embeddings=7,
        num_conv_pos_embedding_groups=1,
        classifier_proj_size=8,
        num_labels=4,
    )
    model = Wav2Vec2ForSequenceClassification(config)
    model.freeze_feature_encoder()
    extractor = Wav2Vec2FeatureExtractor()

    metrics = train.run(train.find_clips(data), model, extractor, tmp_path / "out", "cpu", epochs=1, batch_size=4)
    assert metrics["test"]["fine-tuned encoder"]["n"] == 4
    assert (tmp_path / "out" / "model" / "info.json").exists()
    assert "band-loudness baseline" in (tmp_path / "out" / "report" / "report.md").read_text(encoding="utf-8")
    row = train.predict(model, extractor, [train.load_audio(next(data.glob("*.wav")))], "cpu")[0]
    assert row.shape == (4,) and row.sum() == pytest.approx(1, abs=1e-5)


def test_calm_or_energetic():
    from tone import measure

    calm, angry = [0.02, 0.03, 0.6, 0.35], [0.9, 0.05, 0.03, 0.02]
    assert measure.summarize([calm, calm])["label"] == "calm"
    assert measure.summarize([angry])["label"] == "energetic"
    assert measure.summarize([calm, angry])["label"] == "mixed"
    silence = np.zeros(16000, dtype="float32")
    speech = np.concatenate(
        [silence, np.full(48000, 0.2, dtype="float32"), np.full(16000, 0.2, dtype="float32"), silence]
    )
    assert len(measure.pieces(speech)) == 2 and len(measure.trim(speech)) < len(speech)
    assert measure.pieces(silence) == []
