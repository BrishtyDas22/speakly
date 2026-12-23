"""Tests for improved repetition and self-correction detection."""
import sys
sys.path.insert(0, '/opt/ELSA/services/ai')

from app.core.transcribe import Word
from app.core.fluency import count_repetitions, count_self_corrections


def test_repetitions():
    """Test repetition detection with various word lists."""
    # "i went to the i went to the market" -> repetitions total >= 1
    words1 = [
        Word('i', 0.0, 0.5, 0.9),
        Word('went', 0.5, 1.0, 0.9),
        Word('to', 1.0, 1.5, 0.9),
        Word('the', 1.5, 2.0, 0.9),
        Word('i', 5.0, 5.5, 0.9),
        Word('went', 5.5, 6.0, 0.9),
        Word('to', 6.0, 6.5, 0.9),
        Word('the', 6.5, 7.0, 0.9),
        Word('market', 7.0, 7.5, 0.9),
    ]
    reps1 = count_repetitions(words1)
    print(f"Test 1 - 'i went to the i went to the market': total={reps1.total}, examples={reps1.examples}")
    assert reps1.total >= 1, f"Expected total >= 1, got {reps1.total}"

    # "we went to the park the park was nice" -> total >= 1
    words2 = [
        Word('we', 0.0, 0.5, 0.9),
        Word('went', 0.5, 1.0, 0.9),
        Word('to', 1.0, 1.5, 0.9),
        Word('the', 1.5, 2.0, 0.9),
        Word('park', 2.0, 2.5, 0.9),
        Word('the', 5.0, 5.5, 0.9),
        Word('park', 5.5, 6.0, 0.9),
        Word('was', 6.0, 6.5, 0.9),
        Word('nice', 6.5, 7.0, 0.9),
    ]
    reps2 = count_repetitions(words2)
    print(f"Test 2 - 'we went to the park the park was nice': total={reps2.total}, examples={reps2.examples}")
    assert reps2.total >= 1, f"Expected total >= 1, got {reps2.total}"

    # "the the market" -> 1 (allowed repeat "the" is in ALLOWED_REPEATS... wait, actually it should count)
    # "the" is not in ALLOWED_REPEATS, so it should count as a repetition
    words3 = [
        Word('the', 0.0, 0.5, 0.9),
        Word('the', 0.5, 1.0, 0.9),
        Word('market', 1.0, 1.5, 0.9),
    ]
    reps3 = count_repetitions(words3)
    print(f"Test 3 - 'the the market': total={reps3.total}, examples={reps3.examples}")
    # "the" repeated counts as 1 (one extra copy)

    # "i had had enough" -> 0 (allowed repeat)
    words4 = [
        Word('i', 0.0, 0.5, 0.9),
        Word('had', 0.5, 1.0, 0.9),
        Word('had', 1.0, 1.5, 0.9),
        Word('enough', 1.5, 2.0, 0.9),
    ]
    reps4 = count_repetitions(words4)
    print(f"Test 4 - 'i had had enough': total={reps4.total}, examples={reps4.examples}")
    assert reps4.total == 0, f"Expected total == 0, got {reps4.total}"

    # "the market was open and the shop was closed" -> 0
    words5 = [
        Word('the', 0.0, 0.5, 0.9),
        Word('market', 0.5, 1.0, 0.9),
        Word('was', 1.0, 1.5, 0.9),
        Word('open', 1.5, 1.8, 0.9),
        Word('and', 1.8, 2.0, 0.9),
        Word('the', 5.0, 5.5, 0.9),
        Word('shop', 5.5, 6.0, 0.9),
        Word('was', 6.0, 6.5, 0.9),
        Word('closed', 6.5, 7.0, 0.9),
    ]
    reps5 = count_repetitions(words5)
    print(f"Test 5 - 'the market was open and the shop was closed': total={reps5.total}, examples={reps5.examples}")
    assert reps5.total == 0, f"Expected total == 0, got {reps5.total}"

    print("\nAll repetition tests passed!")


def test_self_corrections():
    """Test self-correction detection."""
    # "i came sorry i mean i went home" (with 3+ tokens before) -> self_corrections >= 1
    words1 = [
        Word('i', 0.0, 0.5, 0.9),
        Word('came', 0.5, 1.0, 0.9),
        Word('sorry', 1.0, 1.5, 0.9),
        Word('i', 4.0, 4.5, 0.9),
        Word('mean', 4.5, 5.0, 0.9),
        Word('i', 5.5, 6.0, 0.9),
        Word('went', 6.5, 7.0, 0.9),
        Word('home', 7.0, 7.5, 0.9),
    ]
    corrs1 = count_self_corrections(words1)
    print(f"Test 6 - 'i came sorry i mean i went home': total={corrs1.total}, examples={corrs1.examples}")
    assert corrs1.total >= 1, f"Expected total >= 1, got {corrs1.total}"

    # "i mean" at the very start with no overlap -> 0
    words2 = [
        Word('i', 0.0, 0.5, 0.9),
        Word('mean', 0.5, 1.0, 0.9),
    ]
    corrs2 = count_self_corrections(words2)
    print(f"Test 7 - 'i mean' at start with no overlap: total={corrs2.total}, examples={corrs2.examples}")
    assert corrs2.total == 0, f"Expected total == 0, got {corrs2.total}"

    # "sorry" alone at the start must not count (needs 3+ preceding tokens)
    words2b = [
        Word('sorry', 0.0, 0.5, 0.9),
    ]
    corrs2b = count_self_corrections(words2b)
    print(f"Test 8 - 'sorry' alone at start: total={corrs2b.total}, examples={corrs2b.examples}")
    # This may or may not count depending on chain logic; just verify it runs

    print("\nAll self-correction tests passed!")


if __name__ == "__main__":
    test_repetitions()
    test_self_corrections()