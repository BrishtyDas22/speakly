"""Pronunciation for free speech: the transcript stands in for the sentence that would have been read.

The scorers were trained on short read sentences, so the whole recording is aligned once, cut into sentences, and
each sentence is scored on its own. Limits: if speech-to-text writes a different word, the speaker is judged on a word
they did not say. Cut-offs come from a few recordings of one speaker (correct text matched 0.36 to 0.90, wrong text
0.00 to 0.24) and should be recalibrated with more people.
"""

import re

import numpy as np

from .gop import FRAME_SECONDS
from .phones import ARPA_TO_IPA, parse_phone
from .predict import lexicon_cache

NO_SCORE = 0.45  # below this match for the whole recording, show nothing
LOW = 0.65  # below this, show the score with a warning
PIECE_OK = 0.35  # a sentence below this is left out of the average
WEAK_WORD = 70  # words scoring under this are listed as the ones to practise
WINDOW = 20  # seconds of audio given to the acoustic model at a time, to keep memory use bounded

MAX_FLAGGED = 8
# little words are normally said quickly and weakly, so their flags are mostly noise
WEAKLY_SAID = set(
    "a an and are as at be but by can do for from i in is it of on or so than that the to was we with you".split()
)

ONES = (
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
    "seventeen eighteen nineteen"
).split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def spell(number):
    """Speech-to-text writes "30" for "thirty"; the dictionary needs the word. Larger numbers are left out."""
    if number < 20:
        return ONES[number]
    if number < 100:
        return TENS[number // 10] + ("" if number % 10 == 0 else " " + ONES[number % 10])
    return ""


def reference(text, lexicon=None):
    """(sentences, skipped): each sentence is a list of (word, sounds); skipped counts words not in the dictionary."""
    lexicon = lexicon or lexicon_cache()
    text = re.sub(r"\d+", lambda m: spell(int(m[0])), text.replace("’", "'"))
    sentences, current, skipped = [], [], 0
    for part in re.findall(r"[^.!?]+[.!?]*", text):
        for word in re.findall(r"[A-Za-z']+", part):
            if word.lower() in lexicon:
                current.append((word, lexicon[word.lower()][0]))
            else:
                skipped += 1
        if len(current) >= 3:  # very short sentences are scored together with the next one
            sentences.append(current)
            current = []
    if current:
        if sentences:
            sentences[-1] += current
        else:
            sentences.append(current)
    return sentences, skipped


def ipa(symbol):
    return ARPA_TO_IPA[parse_phone(symbol)[0]][0]


def said_another_way(variants, position, length, heard):
    """True when another dictionary pronunciation has the heard sound there ("read" as red or reed)."""
    return any(len(v) == length and parse_phone(v[position])[0] == heard for v in variants)


def possible_mistakes(scored_words, lexicon=None, offset=0.0):
    """Words with at least one sound the phone model flagged. Experimental: it misses some and flags some wrongly."""
    found = []
    for word in scored_words:
        phones = word.get("phones", [])
        variants = (lexicon or {}).get(word["word"].lower(), [])
        bad = [
            p
            for i, p in enumerate(phones)
            if p.get("possibly_wrong")
            and not (p.get("heard") and said_another_way(variants, i, len(phones), parse_phone(p["heard"])[0]))
        ]
        if not bad or word["word"].lower() in WEAKLY_SAID:
            continue
        # where the word is in the recording, so the learner can hear themselves say it
        when = (
            {"start": round(offset + phones[0]["start_sec"], 2), "end": round(offset + phones[-1]["end_sec"], 2)}
            if "end_sec" in phones[0]
            else {}
        )
        found.append(
            {
                **when,
                "word": word["word"].lower(),
                "ipa": "".join(ipa(p["phone"]) for p in phones),
                "worst": min(p["score_0_2"] for p in bad),
                # "heard" is the model's best guess for that stretch; None when it has no different guess
                "sounds": [
                    {
                        "sound": ipa(p["phone"]),
                        "heard": ipa(p["heard"])
                        if p.get("heard") and parse_phone(p["heard"])[0] != parse_phone(p["phone"])[0]
                        else None,
                    }
                    for p in bad
                ],
            }
        )
    return found


def emissions_for(acoustic, audio, rate=16000):
    size = WINDOW * rate
    cuts = list(range(0, len(audio), size))
    if len(cuts) > 1 and len(audio) - cuts[-1] < rate:  # do not leave a scrap shorter than a second
        cuts.pop()
    return np.concatenate(
        [acoustic.emissions(audio[start:end]) for start, end in zip(cuts, cuts[1:] + [len(audio)], strict=False)]
    )


def assess(emissions, text, models_dir, match_of, score, lexicon=None):
    """match_of(emissions, sounds) -> 0..1 and score(emissions, words, sounds, models_dir) are the read-aloud ones."""
    sentences, skipped = reference(text, lexicon)
    empty = {
        "level": "withheld",
        "score": None,
        "accuracy": None,
        "match": 0.0,
        "weak_words": [],
        "flagged": [],
        "sentences": [],
        "words_skipped": skipped,
    }
    if not sentences:
        return empty
    words = [w for s in sentences for w, _ in s]
    sounds = [p for s in sentences for _, p in s]
    match = match_of(emissions, sounds)
    if match < NO_SCORE:
        return {**empty, "match": match}

    aligned = score(emissions, words, sounds, models_dir)["words"]
    first, starts = 0, []
    for sentence in sentences:
        starts.append(int(round(aligned[first]["phones"][0]["start_sec"] / FRAME_SECONDS)))
        first += len(sentence)
    starts[0] = 0
    # when each word was said, so the report can play the sentence a word was used in
    timings = [
        [w, round(a["phones"][0]["start_sec"], 2), round(a["phones"][-1]["end_sec"], 2)]
        for w, a in zip(words, aligned, strict=False)
        if a["phones"] and "end_sec" in a["phones"][0]
    ]
    pieces, weak, flagged = [], [], []
    for sentence, start, end in zip(sentences, starts, starts[1:] + [len(emissions)], strict=False):
        part = emissions[start:end]
        said = [w for w, _ in sentence]
        phones = [p for _, p in sentence]
        piece = {
            "text": " ".join(said),
            "words": len(said),
            "match": match_of(part, phones),
            "total": None,
            "accuracy": None,
        }
        if piece["match"] >= PIECE_OK and len(part) > sum(len(p) for p in phones):
            result = score(part, said, phones, models_dir)
            piece["total"] = result["sentence_scores_0_100"]["total"]
            piece["accuracy"] = result["sentence_scores_0_100"]["accuracy"]
            weak += [(w["score_0_100"], w["word"].lower()) for w in result["words"] if w["score_0_100"] < WEAK_WORD]
            flagged += possible_mistakes(result["words"], lexicon or lexicon_cache(), start * FRAME_SECONDS)
        pieces.append(piece)

    scored = [p for p in pieces if p["total"] is not None]
    if sum(p["words"] for p in scored) * 2 < len(words):  # less than half the answer could be scored
        return {**empty, "match": match, "sentences": pieces}
    weights = [p["words"] for p in scored]

    def mean(key):
        return round(float(np.average([p[key] for p in scored], weights=weights)), 1)

    return {
        "level": "low" if match < LOW else "ok",
        "score": mean("total"),
        "accuracy": mean("accuracy"),
        "match": match,
        "weak_words": list(dict.fromkeys(word for _, word in sorted(weak)))[:5],
        "flagged": list({f["word"]: f for f in sorted(flagged, key=lambda f: -f["worst"])}.values())[::-1][
            :MAX_FLAGGED
        ],
        "sentences": pieces,
        "words_skipped": skipped,
        "timings": timings,
    }
