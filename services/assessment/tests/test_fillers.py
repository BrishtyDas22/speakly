import subprocess
import sys
import time

from conversation import filler_worker, fillers
from conversation.filler_worker import count


def test_counts_only_filler_sounds():
    assert count("Umm, I uh left her um hum, er, hmm. Ah!") == 6
    assert count("I left her there") == 0


def test_off_without_a_model(monkeypatch):
    monkeypatch.delenv("FILLER_MODEL", raising=False)
    assert fillers.count(b"not used") is None


def test_missing_model_folder_gives_no_count(monkeypatch):
    monkeypatch.setenv("FILLER_MODEL", "outputs/no-such-model")
    assert fillers.count(b"not used") is None


def test_merge_keeps_the_words_and_places_the_heard_fillers():
    own = "I was really relieved. We had a release."
    heard = "um I was relieved we had uh a release"
    assert fillers.merge(own, heard) == "Um, I was really relieved. We had uh, a release."


def test_merge_replaces_the_transcripts_own_fillers():
    assert fillers.merge("Umm, so we fixed it.", "so we um fixed it") == "so we um, fixed it."
    assert fillers.merge("We fixed it um. Then left.", "we fixed it then left") == "We fixed it. Then left."


def test_merge_leaves_an_empty_transcript_alone():
    assert fillers.merge("", "um hello") == ""


def test_merge_is_off_unless_switched_on(monkeypatch):
    monkeypatch.delenv("FILLER_MERGE", raising=False)
    assert not fillers.merging()
    monkeypatch.setenv("FILLER_MERGE", "1")
    assert fillers.merging()


def test_strip_removes_fillers_from_a_sentence():
    assert fillers.strip("We had uh, um, a release.") == "We had a release."  # noqa: B005
    assert fillers.strip("um, after that I left.") == "After that I left."  # noqa: B005


def test_merge_lowers_the_word_after_a_filler_that_opens_a_sentence():
    assert (
        fillers.merge("We won. After that I left.", "we won um after that I left") == "We won. Um, after that I left."
    )


def test_hung_worker_is_stopped(monkeypatch, tmp_path):
    (tmp_path / "model.bin").write_bytes(b"")
    monkeypatch.setenv("FILLER_MODEL", str(tmp_path))
    monkeypatch.setattr(fillers, "TIMEOUT", 1)
    monkeypatch.setattr(fillers, "verify_folder", lambda *_: None)  # not the real model
    start = subprocess.Popen
    sleeper = [sys.executable, "-c", "import time; time.sleep(60)"]
    monkeypatch.setattr(fillers.subprocess, "Popen", lambda args, **pipes: start(sleeper, **pipes))
    began = time.monotonic()
    assert fillers.count(b"clip") is None
    assert time.monotonic() - began < 30


def test_unlisted_model_is_not_loaded(monkeypatch, tmp_path):
    (tmp_path / "model.bin").write_bytes(b"not the team's model")
    monkeypatch.setenv("FILLER_MODEL", str(tmp_path))
    started = []
    monkeypatch.setattr(fillers.subprocess, "Popen", lambda *args, **pipes: started.append(args))
    assert fillers.count(b"clip") is None
    assert not started


def test_hummed_fillers_are_counted():
    assert filler_worker.count("Mmm, I think, mm, uhm, the team is ready.") == 3


def test_only_a_long_sounding_a_is_a_filler():
    import numpy as np

    sound = np.full(16000, 0.1, dtype="float32")
    silence = np.zeros(16000, dtype="float32")
    assert filler_worker.drawn(" a", 0.1, 0.8, sound)
    assert not filler_worker.drawn(" a", 0.1, 0.25, sound)  # the article
    assert not filler_worker.drawn(" a", 0.1, 0.8, silence)  # a pause inside the word's times
    assert not filler_worker.drawn(" at", 0.1, 0.8, sound)


def test_an_a_heard_as_a_filler_is_replaced():
    assert fillers.merge("We open a the branch.", "We open umm the branch.") == "We open umm, the branch."


def test_a_real_article_is_never_removed():
    assert fillers.merge("We open a branch.", "We open umm branch.") == "We open umm, a branch."


def test_a_drawn_out_a_keeps_the_article_when_it_may_be_needed():
    import numpy as np

    sound = np.full(32000, 0.1, dtype="float32")
    assert filler_worker.fillers_for([(" a", 0.0, 0.7), (" lot", 0.7, 1.0)], sound) == "umm a lot"
    assert filler_worker.fillers_for([(" a", 0.0, 0.7), (" we", 0.7, 1.0)], sound) == "umm we"
