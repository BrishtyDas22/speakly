"""Grammar corrections with Unbabel/gec-t5_small (Apache-2.0), run locally.

The model rewrites each sentence; we compare the rewrite with the original and show the differences.
Casing and punctuation changes are ignored because speech-to-text decides those, not the speaker.
Known limits (measured on 40 sentences): it misses some errors, sometimes picks the wrong fix
("don't" became "didn't"), and rarely changes correct sentences.
"""

import difflib
import re
from pathlib import Path

PREFIX = "gec: "
MAX_WORDS = 22  # the model corrects short sentences far better than run-ons, and speech-to-text writes long ones
MAX_CHUNKS = 25  # about two minutes of speech
HARD_MAX_WORDS = 34  # a piece may run this long when there is no clean place to cut it
BREAK_BEFORE = {"and", "but", "because", "so", "which", "while", "although", "when", "then", "or", "since"}
ALWAYS_BREAK = {"because", "although", "which"}  # these open a new clause whatever follows
SUBJECTS = {"i", "we", "you", "he", "she", "it", "they", "there"}


def load(model_dir):
    from transformers import AutoTokenizer, T5ForConditionalGeneration  # gitleaks:allow (class names, not a key)

    tokenizer = AutoTokenizer.from_pretrained(str(model_dir))
    model = T5ForConditionalGeneration.from_pretrained(str(model_dir)).eval()
    return model, tokenizer


def _opens_clause(words, i):
    """True when cutting before words[i] leaves two clauses, not half a list ("a walk | or cooking")."""
    word = words[i].lower()
    if word not in BREAK_BEFORE or i + 1 >= len(words):
        return False
    return word in ALWAYS_BREAK or words[i + 1].lower().split("'")[0].strip(",") in SUBJECTS


def _cut_point(words):
    """Where to cut a long run of words: the last clause start up to MAX_WORDS, else the first one after it."""
    near = range(min(MAX_WORDS, len(words) - 1), 7, -1)
    far = range(MAX_WORDS + 1, min(HARD_MAX_WORDS + 1, len(words)))
    return next((i for i in (*near, *far) if _opens_clause(words, i)), None)


def _shorten(sentence):
    """Break a long sentence into pieces of about MAX_WORDS words, at commas or where a new clause starts."""
    if len(sentence.split()) <= MAX_WORDS:
        return [sentence]
    out, current = [], []
    for piece in re.split(r"(?<=,)\s+", sentence):
        words = piece.split()
        while len(words) > MAX_WORDS:
            cut = _cut_point(words)
            if cut is None:
                if len(words) <= HARD_MAX_WORDS:
                    break  # better one long piece than a cut through the middle of a phrase
                cut = MAX_WORDS
            if current:
                out.append(" ".join(current))
                current = []
            out.append(" ".join(words[:cut]))
            words = words[cut:]
        if current and len(current) + len(words) > MAX_WORDS:
            out.append(" ".join(current))
            current = []
        current += words
    if current:
        out.append(" ".join(current))
    return out


def split_sentences(text):
    parts = [s.strip() for s in re.findall(r"[^.!?]+[.!?]*", text)]
    pieces = [p for s in parts if re.search(r"[A-Za-z]", s) for p in _shorten(s)]
    return pieces[:MAX_CHUNKS]


def normalise(text):
    return re.sub(r"[^a-z0-9' ]", "", text.lower()).split()


def correct_sentence(model, tokenizer, sentence):
    import torch

    ids = tokenizer(PREFIX + sentence, return_tensors="pt", truncation=True, max_length=128)
    with torch.no_grad():  # per call: gradient mode is thread-local and the server runs each request in a new thread
        out = model.generate(**ids, max_length=128, num_beams=4)
    return tokenizer.decode(out[0], skip_special_tokens=True).strip()


PARTICLES = {"in", "up", "out", "on", "off", "down", "over", "back"}
PHRASAL_VERBS = {
    "move",
    "moved",
    "moving",
    "set",
    "give",
    "gave",
    "take",
    "took",
    "pick",
    "picked",
    "turn",
    "turned",
    "work",
    "worked",
    "check",
    "checked",
    "sort",
    "sorted",
    "fill",
    "filled",
    "come",
    "came",
}


PAST_OF = {
    "was": "is",
    "were": "are",
    "had": "have",
    "did": "do",
    "went": "go",
    "told": "tell",
    "said": "say",
    "made": "make",
    "took": "take",
    "came": "come",
    "saw": "see",
    "got": "get",
    "gave": "give",
    "ate": "eat",
    "bought": "buy",
    "thought": "think",
    "knew": "know",
    "found": "find",
    "left": "leave",
    "felt": "feel",
    "kept": "keep",
    "paid": "pay",
    "met": "meet",
    "ran": "run",
    "wrote": "write",
    "began": "begin",
    "brought": "bring",
    "heard": "hear",
}
BE_PAIRS = {("is", "was"), ("are", "were"), ("am", "was")}
AUXILIARIES = {"have", "has", "had", "did"}
TIME_WORDS = {"yesterday", "ago", "last", "tomorrow", "next", "earlier", "already", "recently", "yet", "tonight"}


def _stem(word):
    for suffix in ("ing", "ied", "ies", "ed", "es", "s", "d"):
        if word.endswith(suffix) and len(word) > len(suffix) + 2:
            word = word[: -len(suffix)]
            break
    return word.rstrip("e")


def _present(word):
    """The present-tense form of a verb that is in the past, or None if the word does not look like a past form."""
    if word in PAST_OF:
        return PAST_OF[word]
    return _stem(word) if word.endswith("ed") else None


def is_tense_swap(said, fixed, sentence_words):
    """ "I tell him" -> "told": speakers mix tenses, and the model forces one. A present-tense verb changed to the same
    verb in the past (maybe with "have") is not counted, unless the sentence has a time word like "yesterday"."""
    if len(said) != 1 or TIME_WORDS & set(sentence_words):
        return False
    core = [w for w in fixed if w not in AUXILIARIES] if len(fixed) == 2 and fixed[0] in AUXILIARIES else fixed
    if len(core) != 1:
        return False
    word, other = said[0], core[0]
    if word.endswith(("ed", "ing")):
        return False  # "goed" and "boring" are mistakes in themselves, not a present tense
    if (word, other) in BE_PAIRS:
        return True
    base = _present(other)
    return base is not None and base in (word, _stem(word)) or (base is not None and _stem(base) == _stem(word))


CONTRACTIONS = {
    "im": "i am",
    "ive": "i have",
    "ill": "i will",
    "id": "i would",
    "dont": "do not",
    "doesnt": "does not",
    "didnt": "did not",
    "cant": "can not",
    "wont": "will not",
    "isnt": "is not",
    "arent": "are not",
    "wasnt": "was not",
    "werent": "were not",
    "havent": "have not",
    "hasnt": "has not",
    "its": "it is",
    "thats": "that is",
    "theres": "there is",
    "youre": "you are",
    "theyre": "they are",
    "were": "we are",
}
NUMBERS = {
    "1": "one",
    "2": "two",
    "3": "three",
    "4": "four",
    "5": "five",
    "6": "six",
    "7": "seven",
    "8": "eight",
    "9": "nine",
    "10": "ten",
    "15": "fifteen",
    "20": "twenty",
    "30": "thirty",
    "40": "forty",
    "50": "fifty",
}
SPELLINGS = {
    "colour": "color",
    "realise": "realize",
    "organise": "organize",
    "favourite": "favorite",
    "centre": "center",
    "ok": "okay",
    "alright": "all right",
    "whilst": "while",
    "learnt": "learned",
}
CONNECTORS = {"and", "but", "so", "because", "or", "then", "also", "plus"}
DISCOURSE = {
    "actually",
    "honestly",
    "well",
    "like",
    "basically",
    "just",
    "really",
    "literally",
    "anyway",
    "yeah",
    "um",
    "uh",
    "oh",
    "okay",
}
# Verbs that take a preposition: the model sometimes removes it from correct speech ("paid for hot food").
VERB_PREPOSITION = {
    "pay": "for",
    "paid": "for",
    "wait": "for",
    "waited": "for",
    "ask": "for",
    "asked": "for",
    "look": "for",
    "looked": "for",
    "search": "for",
    "applied": "for",
    "apply": "for",
    "listen": "to",
    "listened": "to",
    "care": "about",
    "cares": "about",
    "cared": "about",
    "worry": "about",
    "worried": "about",
    "depend": "on",
    "depends": "on",
    "rely": "on",
    "relied": "on",
}
SPACE_NOUNS = {"screen", "phone", "laptop", "device", "line", "team", "call", "video", "page", "table", "street"}


def _expand(words):
    out = []
    for word in words:
        w = word.replace("'", "") if "'" in word else word
        out.extend(
            CONTRACTIONS[w].split()
            if w in CONTRACTIONS and (w != word or w not in ("were", "its", "ill", "id"))
            else [word]
        )
    return out


# British and American spellings of the same word: the corrector writes British ("practise") where the speech-to-text
# wrote American ("practice"), and neither is a mistake.
UK_PAIRS = {
    "practise": "practice",
    "licence": "license",
    "defence": "defense",
    "offence": "offense",
    "centre": "center",
    "theatre": "theater",
    "metre": "meter",
    "litre": "liter",
    "fibre": "fiber",
    "grey": "gray",
    "programme": "program",
    "catalogue": "catalog",
    "towards": "toward",
    "judgement": "judgment",
    "ageing": "aging",
    "enquire": "inquire",
    "enquiry": "inquiry",
    "tyre": "tire",
    "travelled": "traveled",
    "travelling": "traveling",
    "cancelled": "canceled",
    "cancelling": "canceling",
    "labelled": "labeled",
    "modelling": "modeling",
    "spelt": "spelled",
    "burnt": "burned",
    "dreamt": "dreamed",
}
UK_STEMS = {
    "colour": "color",
    "favour": "favor",
    "behaviour": "behavior",
    "neighbour": "neighbor",
    "honour": "honor",
    "labour": "labor",
    "humour": "humor",
    "flavour": "flavor",
    "harbour": "harbor",
    "rumour": "rumor",
}
UK_ENDINGS = (
    ("isation", "ization"),
    ("ising", "izing"),
    ("ised", "ized"),
    ("ises", "izes"),
    ("ise", "ize"),
    ("ysing", "yzing"),
    ("ysed", "yzed"),
    ("yse", "yze"),
)


def _american(word):
    """A British spelling as its American form; any other word unchanged."""
    word = SPELLINGS.get(word, word)
    if word in UK_PAIRS:
        return UK_PAIRS[word]
    for uk, us in UK_STEMS.items():
        if word.startswith(uk):
            return us + word[len(uk) :]
    for uk, us in UK_ENDINGS:
        if word.endswith(uk) and len(word) > len(uk) + 1:
            return word[: -len(uk)] + us
    return word


def _canonical(words):
    """Words with contractions opened, numbers spelled, British spellings made American, for comparing two versions."""
    return [_american(NUMBERS.get(w, w)) for w in _expand(words)]


# Nouns for a group of people take a singular or a plural verb: "our team eats" and "our team eat" are both used.
GROUP_NOUNS = {
    "team",
    "family",
    "company",
    "staff",
    "group",
    "government",
    "class",
    "committee",
    "department",
    "management",
    "crew",
    "audience",
}


def is_group_agreement(a, said, fixed, i1):
    """ "The team usually eats" -> "eat" (or back): not a mistake, though the model often changes it."""
    if len(said) != 1 or len(fixed) != 1 or not GROUP_NOUNS & set(a[max(0, i1 - 3) : i1]):
        return False
    short, long = sorted((said[0], fixed[0]), key=len)
    return long in (short + "s", short + "es") or (short, long) in {("are", "is"), ("have", "has"), ("were", "was")}


def is_valid_wording(a, b, i1, i2, j1, j2):
    """Changes that are not mistakes: a spelling variant ("night time" / "nighttime", "the" added before it),
    or a phrasal verb's particle ("I moved in") that the model removes."""
    said, fixed = a[i1:i2], b[j1:j2]
    if is_tense_swap(said, fixed, a) or is_group_agreement(a, said, fixed, i1):
        return True
    if _canonical(said) == _canonical(fixed) or _canonical(said + [" "]) == _canonical(fixed + [" "]):
        return True  # contraction, number or spelling variant: "I'm" / "I am", "40" / "forty", "colour" / "color"
    if said and not fixed and all(w in DISCOURSE | CONNECTORS for w in said):
        return True  # a filler or joining word taken out: "And", "honestly", "just"
    if fixed and not said and all(w in DISCOURSE | CONNECTORS for w in fixed):
        return True
    if len(said) == 1 and not fixed and i1 > 0 and VERB_PREPOSITION.get(a[i1 - 1]) == said[0]:
        return True  # "paid for" -> "paid"
    if (
        len(said) == 1
        and said[0] in ("in", "on", "at")
        and fixed
        and fixed[0] in ("in", "on", "at")
        and set(fixed[1:]) <= {"the", "a"}
        and j2 < len(b)
        and b[j2] in SPACE_NOUNS | {"full"}
    ):
        return True  # "in full screen" / "on the full screen", "on the phone" / "in the phone"

    def squeeze(words):
        return "".join(w for w in words if w not in ("the", "a", "an"))

    if said and fixed and squeeze(said) == squeeze(fixed):
        return True
    return not fixed and len(said) == 1 and said[0] in PARTICLES and i1 > 0 and a[i1 - 1] in PHRASAL_VERBS


def edits(said, corrected):
    """Word-level differences between what was said and the correction, ignoring case and punctuation."""
    a, b = normalise(said), normalise(corrected)
    out = []
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
        if tag == "equal" or is_valid_wording(a, b, i1, i2, j1, j2):
            continue
        # `at` is the position of the first changed word, so a page can mark that word and not an earlier twin of it
        out.append(
            {
                "said": " ".join(a[i1:i2]),
                "fixed": " ".join(b[j1:j2]),
                "at": i1,
                "kind": {"replace": "change", "delete": "remove", "insert": "add"}[tag],
            }
        )
    return out


def check(model, tokenizer, text):
    """Per-sentence corrections for a transcript."""
    sentences = []
    for sentence in split_sentences(text):
        fixed = correct_sentence(model, tokenizer, sentence)
        changes = edits(sentence, fixed)
        sentences.append({"said": sentence, "corrected": fixed if changes else sentence, "edits": changes})
    total = len(sentences)
    clean = sum(1 for s in sentences if not s["edits"])
    return {
        "sentences": sentences,
        "clean": clean,
        "total": total,
        "score": round(100 * clean / total) if total else None,
    }


def default_dir(root):
    return Path(root) / "outputs" / "gec_unbabel"
