import re

from tools.download_models import MODELS, REVISIONS


def test_every_model_is_pinned_to_one_commit():
    assert set(REVISIONS) == set(MODELS)
    assert all(re.fullmatch(r"[0-9a-f]{40}", revision) for revision in REVISIONS.values())
