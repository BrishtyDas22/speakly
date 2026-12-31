"""Why each grammar mistake is wrong, and practice for the same rule.

Every mistake gets a `kind` (agreement, tense, ...). The kind decides the explanation and the practice.
LanguageTool mistakes are mapped by rule id; the model's mistakes have no id, so their kind is read from
the words that changed.
"""

import difflib
import re
from dataclasses import dataclass


@dataclass(frozen=True)
class Drill:
    prompt: str  # shown to the learner, with a blank
    answer: str  # the whole sentence they should say


@dataclass(frozen=True)
class Kind:
    title: str
    why: str
    drills: tuple[Drill, ...]


KINDS: dict[str, Kind] = {
    "agreement": Kind(
        "Subject and verb",
        "The verb must match the subject. With he, she, it or one thing it usually takes -s "
        "(he goes); with I, you, we, they or many things it does not (they go).",
        (
            Drill("She ___ (drink) tea every morning.", "She drinks tea every morning."),
            Drill("My parents ___ (be) at home.", "My parents are at home."),
        ),
    ),
    "tense": Kind(
        "Tense",
        "The verb form must match the time you talk about: past for finished time (yesterday I went), "
        "“have been” for something that started before and still goes on (I have been here since May).",
        (
            Drill("Last night we ___ (watch) a film.", "Last night we watched a film."),
            Drill("I ___ (live) here since 2020.", "I have lived here since 2020."),
        ),
    ),
    "article": Kind(
        "a, an, the",
        "One countable thing needs “a”, “an” or “the”. Use “an” before a vowel sound, and “the” for a "
        "thing both people already know.",
        (
            Drill("He is ___ engineer.", "He is an engineer."),
            Drill("Please close ___ door.", "Please close the door."),
        ),
    ),
    "preposition": Kind(
        "Prepositions",
        "Some words take a fixed preposition, and some take none. We say “good at”, “interested in”, "
        "and “discuss the plan” with no “about”.",
        (
            Drill("I am interested ___ music.", "I am interested in music."),
            Drill("She is good ___ drawing.", "She is good at drawing."),
        ),
    ),
    "plural": Kind(
        "One or many",
        "Use the plural after numbers above one and after “many” (two years). Words such as information "
        "and advice have no plural.",
        (
            Drill("I have two ___ (brother).", "I have two brothers."),
            Drill("He gave me a lot of ___ (advice).", "He gave me a lot of advice."),
        ),
    ),
    "verb_pattern": Kind(
        "Verb patterns",
        "The first verb decides the form of the next: after enjoy use -ing, after want use “to”, and after "
        "can, will or did use the base verb.",
        (
            Drill("I enjoy ___ (swim).", "I enjoy swimming."),
            Drill("Did you ___ (see) the message?", "Did you see the message?"),
        ),
    ),
    "other": Kind(
        "Word choice and order",
        "English says this a different way. Compare your words with the correct sentence.",
        (),
    ),
}

# LanguageTool rule id -> kind. Each id was checked against a real LanguageTool server.
RULE_KINDS: dict[str, str] = {
    "IT_VBZ": "agreement",
    "NON3PRS_VERB": "agreement",
    "HE_VERB_AGR": "agreement",
    "PERS_PRONOUN_AGREEMENT": "agreement",
    "AGREEMENT_SENT_START": "agreement",
    "THERE_S_MANY": "agreement",
    "EVERY_EACH_SINGULAR": "agreement",
    "MD_BASEFORM": "verb_pattern",
    "AUXILIARY_DO_WITH_INCORRECT_VERB_FORM": "verb_pattern",
    "DOES_XX_CAN": "verb_pattern",
    "ADMIT_ENJOY_VB": "verb_pattern",
    "I_AM_VB": "verb_pattern",
    "EN_A_VS_AN": "article",
    "A_NNS": "plural",
    "MANY_TIME": "plural",
    "MENTION_ABOUT": "preposition",
    "GOOD_IN_AT": "preposition",
    "EXPLAIN_TO": "preposition",
    "GO_TO_HOME": "preposition",
}

ARTICLES = {"a", "an", "the"}
PREPOSITIONS = {"about", "at", "by", "for", "from", "in", "into", "of", "on", "since", "to", "with"}
AUXILIARIES = {
    "am",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
}
AGREEMENT_PAIRS = ({"is", "are"}, {"was", "were"}, {"have", "has"}, {"do", "does"}, {"don't", "doesn't"})
NUMBERS = {"two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "many", "few", "several"}
IRREGULAR_PAST = {
    "go": "went", "come": "came", "see": "saw", "eat": "ate", "buy": "bought", "take": "took",
    "make": "made", "get": "got", "give": "gave", "have": "had", "say": "said", "tell": "told",
    "write": "wrote", "meet": "met", "leave": "left", "find": "found", "think": "thought",
}  # fmt: skip
SUBJECTS_3RD = {"he", "she", "it"}


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-z0-9']+", text.lower().replace("’", "'"))


def _is_past_pair(a: str, b: str) -> bool:
    if IRREGULAR_PAST.get(a) == b or IRREGULAR_PAST.get(b) == a:
        return True
    short, long = sorted((a, b), key=len)
    return long.endswith("ed") and long.startswith(short[:3])


def _is_s_pair(a: str, b: str) -> bool:
    short, long = sorted((a, b), key=len)
    return long in (short + "s", short + "es") or (short.endswith("y") and long == short[:-1] + "ies")


def kind_of(rule_id: str, said: str, correct: str, before: str = "") -> str:
    """The kind of a mistake. `before` is the part of the sentence in front of it."""
    if rule_id in RULE_KINDS:
        return RULE_KINDS[rule_id]
    old, new = _tokens(said), _tokens(correct)
    if not new:
        return "other"
    codes = difflib.SequenceMatcher(None, old, new, autojunk=False).get_opcodes()
    removed = [w for tag, i1, i2, _, _ in codes if tag != "equal" for w in old[i1:i2]]
    added = [w for tag, _, _, j1, j2 in codes if tag != "equal" for w in new[j1:j2]]
    changed = set(removed) | set(added)
    if not changed:
        return "other"
    if changed <= ARTICLES:
        return "article"
    if changed <= PREPOSITIONS:
        return "preposition"
    if not added and changed <= {"am", "is", "are"}:  # "I am agree"
        return "verb_pattern"
    if "to" in removed and any(w.endswith("ing") for w in added):  # "enjoy to read"
        return "verb_pattern"
    if len(removed) == 1 and len(added) == 1:
        a, b = removed[0], added[0]
        if {a, b} in AGREEMENT_PAIRS:
            return "agreement"
        if _is_past_pair(a, b):
            return "tense"
        previous = (_tokens(before) + old[: old.index(a)])[-2:]
        if _is_s_pair(a, b):
            if NUMBERS & set(previous):
                return "plural"
            return "agreement" if SUBJECTS_3RD & set(previous) else "plural"
        if a.endswith("ing") != b.endswith("ing"):
            return "verb_pattern"
    if changed & AUXILIARIES or any(_is_past_pair(a, b) for a in removed for b in added):
        return "tense"
    return "other"
