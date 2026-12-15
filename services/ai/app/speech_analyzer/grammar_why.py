"""The one-line "why" for each grammar mistake, and the "What to fix" list built from the mistakes.

LanguageTool says what is wrong in its own words, but its messages are written for writers and are not always
clear to a learner. For the mistakes learners make most, we keep our own short, plain explanation, keyed by
LanguageTool's rule id. A rule we have no text for falls back to LanguageTool's message, and the "why" is
never empty.

The texts are hand-written and grow over time: add a rule id when it shows up often in real answers.
"""

from dataclasses import dataclass

from app.core.grammar import GrammarError

# LanguageTool rule id -> one plain line. Each id was checked against a real LanguageTool server.
WHY: dict[str, str] = {
    # the verb must match the subject
    "IT_VBZ": "“It” is one thing, so the verb takes -s: it has, it helps.",
    "NON3PRS_VERB": "With I, you, we and they, the verb has no -s: we go, they play.",
    "HE_VERB_AGR": "With he, she and it, the verb takes -s (he goes, she has). Say “doesn't”, not “don't”.",
    "PERS_PRONOUN_AGREEMENT": "The verb must match the subject: they were, not they was.",
    "AGREEMENT_SENT_START": "Many people or things need a plural verb: my friends are, not my friends is.",
    "THERE_S_MANY": "“Many problems” is plural, so say “there are”.",
    "EVERY_EACH_SINGULAR": "“Every” and “each” go with one thing: every student likes games.",
    # helper verbs and verb forms
    "MD_BASEFORM": "After can, will, should and other helper verbs, use the base verb: she can sing, he will come.",
    "AUXILIARY_DO_WITH_INCORRECT_VERB_FORM": "After did or does, use the base verb: “didn't go”, not “didn't went”.",
    "DOES_XX_CAN": "Use only one helper: “Can you help me?”, not “Do you can help me?”.",
    "CAN_ABLE_TO": "“Can” already means “is able to”. Say “can speak” or “is able to speak”.",
    "ADMIT_ENJOY_VB": "After enjoy, avoid and “look forward to”, use -ing: enjoy reading, look forward to meeting.",
    "PROGRESSIVE_VERBS": "Verbs like know, like and want are not used with -ing: I know the answer.",
    "I_AM_VB": "“Agree” is a verb on its own: say “I agree”, not “I am agree”.",
    "CONDITIONAL_CLAUSE": "After “if”, use the present tense, not “will”: If I go, I will call you.",
    # more, most, and the -er / -est endings
    "MOST_COMPARATIVE": "Use “more” or the -er ending, not both: better, taller.",
    "MOST_SUPERLATIVE": "Use “most” or the -est ending, not both: happiest.",
    # a, an, and countable words
    "EN_A_VS_AN": "Use “an” before a vowel sound and “a” before a consonant sound: an umbrella, a teacher.",
    "A_NNS": "“A” goes with one countable thing. Some words, like information, have no plural: some information.",
    "MANY_TIME": "After “many”, the noun is plural: how many times.",
    # negatives
    "DOUBLE_NEGATIVE": "English keeps only one negative word: “I don't have any time”.",
    # words that go together
    "MENTION_ABOUT": "Words like discuss and mention take no “about”: discuss this topic.",
    "GOOD_IN_AT": "We say “good at” a subject or a skill, not “good in”.",
    "EXPLAIN_TO": "Put “to” before the person: explain the problem to me.",
    "GO_TO_HOME": "“There” and “home” need no “to”: I went there, I went home.",
    "SAY_TELL": "Use “tell” when a person follows (told me the truth) and “say” when it does not.",
}

GENERIC_WHY = "Check the form of the words in this part of the sentence."


def explain(rule_id: str, message: str = "") -> str:
    """The "why" for a rule: our own text, else LanguageTool's message, else a general line. Never empty."""
    return WHY.get(rule_id) or message.strip() or GENERIC_WHY


@dataclass
class GrammarFix:
    """One item of the "What to fix" list, in the shape the report page shows."""

    said: str  # the sentence as the learner said it
    correct: str  # the same sentence with this mistake fixed ("" when there is no suggestion)
    why: str
    rule_id: str


def _corrected_sentence(error: GrammarError) -> str:
    if not error.correct:
        return ""
    start = error.offset - error.sentence_start
    end = start + error.length
    return error.sentence[:start] + error.correct + error.sentence[end:]


def build_fixes(errors: list[GrammarError]) -> list[GrammarFix]:
    """Turn the mistakes into the "What to fix" list.

    The same mistake said again (same rule, same words) is listed once, so the list shows each habit once.
    """
    fixes: list[GrammarFix] = []
    seen: set[tuple[str, str]] = set()
    for error in errors:
        key = (error.rule_id, error.said.lower())
        if key in seen:
            continue
        seen.add(key)
        fixes.append(
            GrammarFix(
                said=error.sentence,
                correct=_corrected_sentence(error),
                why=explain(error.rule_id, error.message),
                rule_id=error.rule_id,
            )
        )
    return fixes
