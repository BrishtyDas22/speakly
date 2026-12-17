import pytest

from app.core import grammar_model


@pytest.fixture(autouse=True)
def no_grammar_model(monkeypatch):
    """The real model is about 900 MB and is downloaded on first use. Tests never load it.

    By default it finds nothing to correct. A test that needs corrections sets
    `grammar_model.correct_sentences` itself.
    """
    monkeypatch.setattr(grammar_model, "correct_sentences", lambda sentences: list(sentences))
