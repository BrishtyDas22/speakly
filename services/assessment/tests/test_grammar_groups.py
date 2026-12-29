"""A group noun takes a singular or a plural verb, so changing one to the other is not a mistake."""

from conversation.grammar import edits


def test_group_noun_agreement_is_not_counted():
    assert edits("Our team usually eats lunch together.", "Our team usually eat lunch together.") == []


def test_other_agreement_is_still_counted():
    assert edits("He usually eat lunch.", "He usually eats lunch.")
