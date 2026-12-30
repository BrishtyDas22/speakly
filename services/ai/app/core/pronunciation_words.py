"""Plain-English help for a mispronounced word: an easy spelling and what to change."""

# eSpeak (en-us) sound -> how to write it with ordinary letters.
CONSONANTS = {
    "p": "p", "b": "b", "t": "t", "d": "d", "k": "k", "ɡ": "g", "f": "f", "v": "v",
    "θ": "th", "ð": "th", "s": "s", "z": "z", "ʃ": "sh", "ʒ": "zh", "h": "h", "tʃ": "ch",
    "dʒ": "j", "m": "m", "n": "n", "ŋ": "ng", "l": "l", "ɹ": "r", "w": "w", "j": "y",
    "ɾ": "t", "ʔ": "t", "n̩": "n",
}  # fmt: skip
VOWEL_SOUNDS = {
    "i": "ee", "ɪ": "i", "ɛ": "e", "æ": "a", "ɑ": "ah", "ɔ": "aw", "ʌ": "u", "ɐ": "uh",
    "ə": "uh", "ʊ": "oo", "u": "oo", "eɪ": "ay", "aɪ": "eye", "ɔɪ": "oy", "aʊ": "ow",
    "oʊ": "oh", "o": "oh", "a": "ah", "e": "e", "ɚ": "er", "ɜ": "ur", "ɑɹ": "ar",
    "ɔɹ": "or", "oɹ": "or", "ɛɹ": "air", "ɪɹ": "eer", "ʊɹ": "oor", "aɪɚ": "eye-er",
    "aɪə": "eye-uh", "iə": "ee-uh",
}  # fmt: skip
# A word that shows each sound, so two sounds written the same way stay clear.
EXAMPLES = {
    "p": "pen", "b": "bad", "t": "tea", "d": "dog", "k": "cat", "ɡ": "go", "f": "fun", "v": "very",
    "θ": "think", "ð": "this", "s": "see", "z": "zoo", "ʃ": "she", "ʒ": "vision", "h": "hat",
    "tʃ": "chair", "dʒ": "job", "m": "man", "n": "no", "ŋ": "sing", "l": "leg", "ɹ": "red",
    "w": "wet", "j": "yes", "ɾ": "water", "i": "sheep", "ɪ": "ship", "ɛ": "bed", "æ": "cat",
    "ɑ": "hot", "ɔ": "law", "ʌ": "cup", "ɐ": "about", "ʊ": "book", "u": "food", "eɪ": "day",
    "aɪ": "my", "ɔɪ": "boy", "aʊ": "now", "oʊ": "go", "ɚ": "teacher", "ɜ": "bird",
}  # fmt: skip


def _letters(phone: str) -> str:
    return CONSONANTS.get(phone) or VOWEL_SOUNDS.get(phone) or phone


def easy_spelling(phones: list[str]) -> str:
    """['w', 'ɔ', 'ɾ', 'ɚ'] -> 'waw-ter': one part per vowel sound."""
    vowels = [i for i, p in enumerate(phones) if p not in CONSONANTS]
    cuts = [0]
    for previous, vowel in zip(vowels, vowels[1:], strict=False):
        between = vowel - previous - 1
        # One consonant starts the next part; of two or more, the first stays behind.
        cuts.append(previous + 1 + (1 if between > 1 else 0))
    cuts.append(len(phones))
    return "-".join("".join(_letters(p) for p in phones[a:b]) for a, b in zip(cuts, cuts[1:], strict=False) if a < b)


def _sound(phone: str) -> str:
    example = EXAMPLES.get(phone)
    return f'"{_letters(phone)}" (as in "{example}")' if example else f'"{_letters(phone)}"'


def change_advice(expected: str, said: str | None, tip: str) -> str:
    """One simple sentence about one wrong sound, followed by the mouth tip if there is one."""
    if said is None:
        text = f"We did not hear the {_sound(expected)} sound."
    elif _sound(expected) == _sound(said):
        # Two close sounds with one spelling, such as ɔɹ and oɹ: naming both would read 'Say "or", not "or"'.
        text = f"Your {_sound(expected)} sound was a little different. Listen to the correct word and copy it."
    else:
        text = f"Say {_sound(expected)}, not {_sound(said)}."
    return f"{text} {tip}".strip()
