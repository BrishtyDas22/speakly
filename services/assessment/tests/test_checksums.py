import hashlib

import pytest

from scorer.checksums import read_checksums, verify_folder


def test_folder_must_match_exactly(tmp_path):
    (tmp_path / "model.safetensors").write_bytes(b"weights")
    good = {"tone/model.safetensors": hashlib.sha256(b"weights").hexdigest()}
    verify_folder(tmp_path, "tone", good)
    for bad in ({}, {"tone/model.safetensors": "0" * 64}, {**good, "tone/config.json": "0" * 64}):
        with pytest.raises(ValueError):
            verify_folder(tmp_path, "tone", bad)
    (tmp_path / "extra.bin").write_bytes(b"not listed")
    with pytest.raises(ValueError):
        verify_folder(tmp_path, "tone", good)


def test_committed_list_covers_every_trained_model():
    names = read_checksums()
    assert "politeness/model.safetensors" in names and "tone/model.safetensors" in names
    assert "phone.joblib" in names
