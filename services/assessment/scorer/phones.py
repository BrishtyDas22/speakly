"""ARPAbet phones (used by speechocean762) mapped to the espeak IPA tokens of the wav2vec2 model."""

import re

# Each ARPAbet phone may correspond to several model tokens; their probabilities are added.
ARPA_TO_IPA = {
    "AA": ["ɑː", "ɑ", "ɒ"],
    "AE": ["æ"],
    "AH": ["ʌ", "ə", "ɐ", "ᵻ"],
    "AO": ["ɔː", "ɔ"],
    "AW": ["aʊ"],
    "AY": ["aɪ"],
    "B": ["b"],
    "CH": ["tʃ"],
    "D": ["d", "ɾ"],
    "DH": ["ð"],
    "EH": ["ɛ"],
    "ER": ["ɜː", "ɚ"],
    "EY": ["eɪ"],
    "F": ["f"],
    "G": ["ɡ"],
    "HH": ["h"],
    "IH": ["ɪ", "ᵻ"],
    "IY": ["iː", "i"],
    "JH": ["dʒ"],
    "K": ["k"],
    "L": ["l"],
    "M": ["m"],
    "N": ["n"],
    "NG": ["ŋ"],
    "OW": ["oʊ", "oː"],
    "OY": ["ɔɪ"],
    "P": ["p"],
    "R": ["ɹ", "r"],
    "S": ["s"],
    "SH": ["ʃ"],
    "T": ["t", "ɾ"],
    "TH": ["θ"],
    "UH": ["ʊ"],
    "UW": ["uː", "u"],
    "V": ["v"],
    "W": ["w"],
    "Y": ["j"],
    "Z": ["z"],
    "ZH": ["ʒ"],
}
PHONES = sorted(ARPA_TO_IPA)
PHONE_ID = {p: i for i, p in enumerate(PHONES)}  # column in emissions is id + 1 (0 = blank)
VOWELS = {"AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW"}
# Sounds the PRD lists as commonly difficult for Bengali speakers (plus Z).
FOCUS_PHONES = ["TH", "DH", "V", "W", "R", "AE", "Z"]


def parse_phone(symbol):
    """'AH0' or 'AH0_B' -> ('AH', 0). Stress is -1 when absent."""
    base = symbol.strip().upper().split("_")[0]
    match = re.fullmatch(r"([A-Z]+)(\d?)", base)
    if not match or match.group(1) not in ARPA_TO_IPA:
        raise ValueError(f"Unknown phone symbol: {symbol!r}")
    return match.group(1), int(match.group(2)) if match.group(2) else -1
