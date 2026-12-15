from app.core.grammar import GrammarError
from app.speech_analyzer.grammar_why import GENERIC_WHY, WHY, build_fixes, explain


def make_error(
    said="have",
    correct="has",
    rule_id="IT_VBZ",
    message="LanguageTool says so.",
    sentence="It have many hills.",
    sentence_start=0,
    offset=3,
) -> GrammarError:
    return GrammarError(
        said=said,
        correct=correct,
        rule_id=rule_id,
        message=message,
        sentence=sentence,
        sentence_start=sentence_start,
        offset=offset,
        length=len(said),
    )


def test_a_rule_we_know_uses_our_own_text():
    assert explain("IT_VBZ", "LanguageTool says so.") == WHY["IT_VBZ"]


def test_an_unknown_rule_uses_the_languagetool_message():
    assert explain("SOME_NEW_RULE", "Use the past tense here.") == "Use the past tense here."


def test_the_why_is_never_empty():
    assert explain("SOME_NEW_RULE", "") == GENERIC_WHY
    assert explain("SOME_NEW_RULE", "   ") == GENERIC_WHY


def test_every_own_text_is_one_short_line():
    for rule_id, text in WHY.items():
        assert text.strip(), rule_id
        assert "\n" not in text, rule_id
        assert len(text) <= 120, f"{rule_id} is too long for one line"


def test_the_fix_shows_the_whole_sentence_before_and_after():
    fix = build_fixes([make_error()])[0]

    assert fix.said == "It have many hills."
    assert fix.correct == "It has many hills."
    assert fix.why == WHY["IT_VBZ"]
    assert fix.rule_id == "IT_VBZ"


def test_a_mistake_in_a_later_sentence_is_fixed_in_the_right_place():
    error = make_error(sentence="It have hills.", sentence_start=10, offset=13)

    assert build_fixes([error])[0].correct == "It has hills."


def test_no_suggestion_gives_an_empty_correct_form_but_still_a_why():
    fix = build_fixes([make_error(correct="", rule_id="SOME_NEW_RULE", message="Check this.")])[0]

    assert fix.correct == ""
    assert fix.why == "Check this."


def test_two_mistakes_in_one_sentence_are_fixed_one_at_a_time():
    sentence = "It have hills and we goes there."
    errors = [
        make_error(sentence=sentence, offset=3),
        make_error(said="goes", correct="go", rule_id="NON3PRS_VERB", sentence=sentence, offset=21),
    ]

    fixes = build_fixes(errors)

    assert [f.correct for f in fixes] == ["It has hills and we goes there.", "It have hills and we go there."]


def test_the_same_mistake_said_again_is_listed_once():
    errors = [make_error(), make_error(sentence="It have a river.", offset=3)]

    assert len(build_fixes(errors)) == 1


def test_no_mistakes_give_an_empty_list():
    assert build_fixes([]) == []
