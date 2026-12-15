from app.core.relevance import cosine, measure_relevance, split_sentences

# A tiny fake model: a word list decides the "meaning", so tests do not need the real model.
TOPIC_WORDS = ("town", "food", "family")
OTHER_WORDS = ("phone", "football")


def fake_embed(texts):
    vectors = []
    for text in texts:
        lower = text.lower()
        vectors.append([float(lower.count(w)) for w in (*TOPIC_WORDS, *OTHER_WORDS)] + [0.01])
    return vectors


def test_split_sentences_drops_very_short_pieces():
    assert split_sentences("Yes. I like my town a lot! Okay, so. Where is it?") == [
        "I like my town a lot!",
        "Where is it?",
    ]


def test_cosine_of_same_direction_is_one_and_empty_is_zero():
    assert round(cosine([1, 2], [2, 4]), 6) == 1.0
    assert cosine([0, 0], [1, 1]) == 0.0


def test_on_topic_sentences_score_high_and_off_topic_ones_are_listed():
    text = "My town has good food. My family likes the town. I bought a new phone yesterday."

    result = measure_relevance(text, ["town food family"], fake_embed)

    assert result.sentence_count == 3
    assert result.on_topic_pct == 66.7
    assert result.off_topic_sentences == ["I bought a new phone yesterday."]
    assert result.sentence_scores[0][1] > 0.5 > result.sentence_scores[2][1]


def test_each_sentence_uses_the_closest_reference():
    text = "We watched the football last night."

    result = measure_relevance(text, ["town food family", "football match"], fake_embed)

    assert result.on_topic_pct == 100.0


def test_no_sentences_or_no_references_gives_an_empty_result():
    assert measure_relevance("Yes. Okay.", ["town"], fake_embed).sentence_count == 0
    assert measure_relevance("My town is nice.", [" "], fake_embed).sentence_count == 0
