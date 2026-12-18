import pytest

from app.voice_assessment import politeness


@pytest.mark.parametrize(
    ("z", "score", "label"), [(1.2, 80, "polite"), (0.0, 50, "neutral"), (-1.0, 25, "blunt"), (-5.0, 0, "blunt")]
)
def test_z_score_becomes_a_score_and_a_label(monkeypatch, z, score, label):
    monkeypatch.setattr(politeness, "z_score", lambda text: z)
    result = politeness.check("Could you please send the report?")
    assert result["score"] == score and result["label"] == label


def test_empty_text_is_not_scored():
    assert politeness.check("  ")["score"] is None
