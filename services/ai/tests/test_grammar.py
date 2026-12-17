import httpx
import pytest

from app.core.grammar import (
    DISABLED_CATEGORIES,
    GrammarUnavailable,
    check_grammar,
)

TEXT = "It have many hills. We went there last winter because I like it."


def match(offset: int, length: int, rule_id: str, fix: str | None, message: str = "A mistake.") -> dict:
    return {
        "offset": offset,
        "length": length,
        "message": message,
        "replacements": [{"value": fix}] if fix else [],
        "rule": {"id": rule_id},
    }


def client_returning(matches: list[dict], seen: list[httpx.Request] | None = None) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        if seen is not None:
            seen.append(request)
        return httpx.Response(200, json={"matches": matches})

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_maps_a_match_to_an_error():
    client = client_returning([match(3, 4, "IT_VBZ", "has", "Use has after It.")])

    result = check_grammar(TEXT, client)

    error = result.errors[0]
    assert error.said == "have"
    assert error.correct == "has"
    assert error.rule_id == "IT_VBZ"
    assert error.message == "Use has after It."
    assert error.sentence == "It have many hills."
    assert error.sentence_start == 0


def test_a_mistake_in_a_later_sentence_knows_where_its_sentence_starts():
    # "have" starts at position 13, inside the second sentence, which starts at 10
    text = "Hi there. It have hills."

    result = check_grammar(text, client_returning([match(13, 4, "IT_VBZ", "has")]))

    assert result.errors[0].said == "have"
    assert result.errors[0].sentence == "It have hills."
    assert result.errors[0].sentence_start == 10


def test_correct_is_empty_when_there_is_no_suggestion():
    result = check_grammar(TEXT, client_returning([match(3, 4, "SOME_RULE", None)]))

    assert result.errors[0].correct == ""


def test_counts_mistakes_per_100_words_and_error_free_sentences():
    # 13 words, 2 sentences, 1 mistake in the first sentence
    result = check_grammar(TEXT, client_returning([match(3, 4, "IT_VBZ", "has")]))

    assert result.word_count == 13
    assert result.sentence_count == 2
    assert result.errors_per_100_words == 7.7
    assert result.error_free_pct == 50.0


def test_two_mistakes_in_one_sentence_count_that_sentence_once():
    matches = [match(3, 4, "IT_VBZ", "has"), match(8, 4, "OTHER", "x")]

    result = check_grammar(TEXT, client_returning(matches))

    assert len(result.errors) == 2
    assert result.error_free_pct == 50.0


def test_a_text_without_mistakes_is_fully_error_free():
    result = check_grammar(TEXT, client_returning([]))

    assert result.errors == []
    assert result.errors_per_100_words == 0.0
    assert result.error_free_pct == 100.0


def test_finds_signs_of_complex_sentences():
    result = check_grammar(TEXT, client_returning([]))

    assert result.complex_signs == ["because"]


def test_writing_only_checks_are_switched_off():
    seen: list[httpx.Request] = []

    check_grammar(TEXT, client_returning([], seen))

    body = seen[0].content.decode()
    for category in DISABLED_CATEGORIES:
        assert category in body
    assert "language=en-US" in body


def test_empty_text_does_not_call_the_server():
    seen: list[httpx.Request] = []

    result = check_grammar("   ", client_returning([], seen))

    assert seen == []
    assert result.word_count == 0
    assert result.errors == []


def test_server_down_raises_grammar_unavailable():
    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused")

    client = httpx.Client(transport=httpx.MockTransport(refuse))

    with pytest.raises(GrammarUnavailable):
        check_grammar(TEXT, client)


def test_server_error_status_raises_grammar_unavailable():
    client = httpx.Client(transport=httpx.MockTransport(lambda request: httpx.Response(500)))

    with pytest.raises(GrammarUnavailable):
        check_grammar(TEXT, client)


# ---- the grammar model, after LanguageTool ----

from app.core import grammar_model  # noqa: E402


def with_model(monkeypatch, corrections: dict[str, str], seen: list[list[str]] | None = None):
    """A model that writes the given sentences again as in `corrections` and leaves the others as they are."""

    def fake(sentences: list[str]) -> list[str]:
        if seen is not None:
            seen.append(list(sentences))
        return [corrections.get(s, s) for s in sentences]

    monkeypatch.setattr(grammar_model, "correct_sentences", fake)


def test_a_mistake_only_the_model_sees_is_counted(monkeypatch):
    with_model(
        monkeypatch, {"We went there last winter because I like it.": "We went there last winter because I liked it."}
    )

    result = check_grammar(TEXT, client_returning([]))

    [error] = result.errors
    assert error.rule_id == "AI_CORRECTION"
    assert (error.said, error.correct) == ("like", "liked")
    assert TEXT[error.offset : error.offset + error.length] == "like"
    assert error.sentence == "We went there last winter because I like it."
    assert result.errors_per_100_words == pytest.approx(100 / 13, abs=0.1)
    assert result.error_free_pct == 50.0


def test_a_mistake_both_see_is_counted_once(monkeypatch):
    with_model(monkeypatch, {"It have many hills.": "It has many hills."})

    result = check_grammar(TEXT, client_returning([match(3, 4, "IT_VBZ", "has")]))

    assert [e.rule_id for e in result.errors] == ["IT_VBZ"]


def test_both_kinds_of_mistake_are_listed_in_the_order_they_were_said(monkeypatch):
    with_model(
        monkeypatch, {"We went there last winter because I like it.": "We went there last winter because I liked it."}
    )

    result = check_grammar(TEXT, client_returning([match(3, 4, "IT_VBZ", "has")]))

    assert [e.rule_id for e in result.errors] == ["IT_VBZ", "AI_CORRECTION"]
    assert result.error_free_pct == 0.0


def test_the_model_only_gets_sentences_with_something_to_check(monkeypatch):
    seen: list[list[str]] = []
    with_model(monkeypatch, {}, seen)

    check_grammar("Yes. We went there last winter because I like it.", client_returning([]))

    assert seen == [["We went there last winter because I like it."]]


def test_stops_when_the_model_is_not_available(monkeypatch):
    def down(sentences: list[str]) -> list[str]:
        raise grammar_model.GrammarModelUnavailable("down")

    monkeypatch.setattr(grammar_model, "correct_sentences", down)

    with pytest.raises(GrammarUnavailable):
        check_grammar(TEXT, client_returning([]))
