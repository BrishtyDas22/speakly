"""Loading the models and scoring: the functions behind every route of the speech assessment service.

Start the service with:  python -m service.app   (service/app.py holds the HTTP layer)
"""

import io
import json
import os
import re
import threading
import time
from pathlib import Path

import numpy as np

from language_feedback.rules import (
    EXPECTED_REGISTER,
    direct_commands,
    has_request,
    informal_wording,
    normalise,
    politeness_markers,
    without_greeting,
)

ROOT = Path(__file__).resolve().parents[1]
PAGE = Path(__file__).with_name("index.html")
MAX_BODY = 8 * 1024 * 1024  # about 4 minutes of 16 kHz audio
MIN_SECONDS, MAX_SECONDS = 0.6, 30
SENTENCES = [
    "I think this is very good",
    "Could you please send me the file",
    "We will finish the project tomorrow",
    "Thank you for your help with this",
    "I would like to discuss the schedule",
    "The weather is very nice today",
]
# Below this the audio does not resemble the sentence (noise scored 0.0, a different sentence 0.32 at most; clear
# readings 0.82 or more). Accented speech falls in between, so 0.5 was too strict: it would refuse readings that
# human raters called fine, so only the clear failures are cut here.
MATCH_OK = 0.35
FLAG_BELOW = 1.30  # same cut-off the scorer was trained with; sound flags are experimental


class Models:
    """Everything that is loaded once. One request uses the models at a time."""

    def __init__(self, root):
        from politeness.predict import load
        from scorer.acoustic import AcousticModel

        self.models_dir = root / "outputs" / "models"
        self.info = json.loads((self.models_dir / "info.json").read_text())
        self.acoustic = AcousticModel(str(root / "outputs" / "acoustic_model"), device="cpu")
        self.polite, self.tokenizer, self.polite_info = load(str(root / "outputs" / "politeness" / "model"))
        self.asr = None  # speech-to-text, loaded on first use
        self.gec = None  # grammar corrections, loaded on first use
        self.rel = None  # answer relevance, loaded on first use
        self.nli = None  # entailment check used for relevance when a hint is given, loaded on first use
        self.tone = None  # experimental calm-or-energetic model, loaded on first use if it is there
        self.judges = {}  # experimental relevance-gate models, loaded on first use
        self.lock = threading.Lock()


def read_wav(data, max_seconds=MAX_SECONDS):
    """Mono 16 kHz audio from the bytes of a WAV file."""
    import soundfile as sf
    from scipy.signal import resample_poly

    try:
        audio, rate = sf.read(io.BytesIO(data), dtype="float32", always_2d=True)
    except Exception as error:
        raise ValueError("That is not a readable WAV file.") from error
    audio = audio.mean(axis=1)
    if rate != 16000:
        audio = resample_poly(audio, 16000, rate).astype("float32")
    seconds = len(audio) / 16000
    if not MIN_SECONDS <= seconds <= max_seconds:
        raise ValueError(
            f"The recording is {seconds:.1f} s long; it must be between {MIN_SECONDS} and {max_seconds} s."
        )
    if float(np.abs(audio).max()) < 0.01:
        raise ValueError("The recording is almost silent. Check the microphone and try again.")
    return audio


def sentence_match(emissions, phones_per_word):
    """How closely the sounds the model hears follow the expected sentence (0 to 1).

    Collapses the model's best guess per frame into a sound sequence and compares it with the expected one.
    A low value means wrong sentence, silence or noise, where the scores would mean little.
    """
    from scorer.phones import PHONE_ID, parse_phone

    expected = [PHONE_ID[parse_phone(p)[0]] + 1 for word in phones_per_word for p in word]
    heard, last = [], 0
    for frame in emissions.argmax(axis=1):
        if frame != last and frame != 0:
            heard.append(int(frame))
        last = frame
    row = list(range(len(heard) + 1))
    for i, want in enumerate(expected, 1):
        new = [i]
        for j, got in enumerate(heard, 1):
            new.append(min(row[j] + 1, new[j - 1] + 1, row[j - 1] + (want != got)))
        row = new
    return round(max(0.0, 1 - row[-1] / max(len(expected), 1)), 2)


def assess_pronunciation(models, wav_bytes, text):
    """Everything the models say about a reading, including scores that may not deserve to be shown."""
    from scorer.predict import score, text_to_phones

    if len(text) > 300:
        raise ValueError("The sentence is too long.")
    audio = read_wav(wav_bytes)
    words, phones = text_to_phones(text)  # raises SystemExit for words missing from the dictionary
    started = time.time()
    with models.lock:
        emissions = models.acoustic.emissions(audio)
        result = score(emissions, words, phones, models.models_dir)
    result["sentence_match"] = sentence_match(emissions, phones)
    result["seconds_audio"] = round(len(audio) / 16000, 1)
    # added or skipped words: an accent replaces sounds one for one, extra words add runs of sounds with no partner
    from scorer import content
    from scorer.phones import PHONE_ID, PHONES, parse_phone

    heard, times = content.heard_sounds(emissions, result["seconds_audio"])
    expected = [PHONE_ID[parse_phone(p)[0]] + 1 for word in phones for p in word]
    result["content"] = content.check(expected, heard, times, words, phones, PHONES)
    # silence, noise, a different sentence or added or skipped words still get mid-range scores from the models,
    # so say when to ignore them
    result["reliable"] = result["sentence_match"] >= MATCH_OK and result["content"]["level"] != "mismatch"
    result["seconds_taken"] = round(time.time() - started, 1)
    result["flag_below"] = FLAG_BELOW
    return result


def withhold_if_unreliable(result, debug=False):
    """Scores for silence, noise, another sentence or added or skipped words describe nothing the learner was asked
    to read, so they are not returned. `debug` keeps the raw numbers under `withheld` for developers only."""
    if result["reliable"]:
        return result
    reason = "no_match" if result["sentence_match"] < MATCH_OK else "added_or_skipped_words"
    out = {k: v for k, v in result.items() if k not in ("sentence_scores_0_100", "words")}
    out.update(sentence_scores_0_100=None, words=[], withheld_reason=reason)
    if debug:
        out["withheld"] = {"sentence_scores_0_100": result["sentence_scores_0_100"], "words": result["words"]}
    return out


def sounds_disagree(result):
    """True when the sound-level check already shows a problem: added or skipped words, or a word whose sounds were
    nearly all flagged (a whole word replaced). Only then is the transcript worth showing."""
    if result["content"]["level"] != "ok":
        return True
    for word in result["words"]:
        phones = word["phones"]
        if len(phones) >= 3 and sum(p["possibly_wrong"] for p in phones) / len(phones) >= 0.75:
            return True
    return False


def add_heard_words(models, wav_bytes, text, result):
    """Adds `heard_text` (what speech-to-text wrote) and `word_diff` (it against the sentence). Display only: it never
    changes a score. It runs only when the sounds disagree with the sentence: Whisper can mishear an accented but
    correct reading (it wrote "Don't worry, it's very nice today" for "The weather is very nice today"), and it
    invents words for silence and noise, and costs several seconds on a CPU."""
    from scorer import heard_words

    result["heard_text"], result["word_diff"] = None, None
    if result["content"]["heard_sounds"] < 4 or not sounds_disagree(result):
        return
    try:
        heard = transcribe(models, wav_bytes)["text"]
    except Exception:  # the scores are still valid without it
        return
    if heard:
        result["heard_text"] = heard
        result["word_diff"] = heard_words.compare(text, heard)


def score_pronunciation(models, wav_bytes, text, debug=False):
    result = assess_pronunciation(models, wav_bytes, text)
    add_heard_words(models, wav_bytes, text, result)
    return withhold_if_unreliable(result, debug)


MAX_SPEECH_SECONDS = 120


def voice_energy(models, audio):
    """Experimental calm-or-energetic reading (see tone/measure.py); None if the model is absent or it fails."""
    try:
        from tone import measure

        if models.tone is None:
            folder = measure.default_dir(ROOT)
            models.tone = measure.load(folder) if (folder / "info.json").exists() else False
        return measure.check(*models.tone, audio) if models.tone else None
    except Exception as error:  # an experiment must not break the pronunciation score
        print("tone check failed:", type(error).__name__)
        return None


def score_speech(models, wav_bytes, text):
    """Pronunciation of a free answer, judged against its own transcript (see scorer/speech.py)."""
    from conversation import fillers
    from scorer import speech
    from scorer.predict import score

    if not text.strip():
        raise ValueError("There is no transcript to compare the speech with.")
    if len(text) > 2000:
        raise ValueError("The answer is too long.")
    if fillers.merging():
        text = fillers.strip(text)  # an "um" is not a word whose pronunciation should be marked
    audio = read_wav(wav_bytes, MAX_SPEECH_SECONDS)
    started = time.time()
    with models.lock:
        emissions = speech.emissions_for(models.acoustic, audio)
        result = speech.assess(emissions, text, models.models_dir, sentence_match, score)
        result["voice"] = voice_energy(models, audio)
    result["seconds_taken"] = round(time.time() - started, 1)
    return result


# Whisper tidies learner speech ("my town are" becomes "my town is"). Showing it text that already has mistakes makes it
# keep many more of them; measured with `python -m conversation.evaluate_verbatim` on computer voices only.
VERBATIM_PROMPT = "Um, I, I goes to the the office yesterday. He don't have no informations."

# Without seeing them, Whisper writes local place names as English words ("Rajshahi" as "Russia", "Sylhet" as
# "silhouette"). Checked on one learner's recordings: the names came out right and no words were added.
NAMES_PROMPT = "I visited Dhaka, Chattogram, Rajshahi, Khulna, Sylhet, Barishal, Rangpur and Mymensingh."


# one word or short phrase eight times in a row is Whisper looping on noise, not someone speaking
LOOP = re.compile(r"\b((?:[\w']+\W+){1,3}?)(?:\1){7,}", re.IGNORECASE)
MAX_TOKENS = 200  # per 30 s of audio, well above fast speech; stops a loop from running for minutes


def clean_transcript(text):
    """Remove the prompt if Whisper repeats it, and return nothing for a runaway loop."""
    text = " ".join(text.replace(NAMES_PROMPT, " ").replace(VERBATIM_PROMPT, " ").split())
    return "" if LOOP.search(text + " ") else text


def transcribe(models, wav_bytes):
    """Speech to text with Whisper small, loaded the first time it is needed to save memory.

    Whisper tends to write what the speaker meant, so it can hide pronunciation mistakes.
    Use it for the words said, never to judge pronunciation.
    """
    audio = read_wav(wav_bytes, MAX_SPEECH_SECONDS)
    started = time.time()
    with models.lock:
        if models.asr is None:
            from transformers import pipeline

            # small heard 84% of a read script's words and base only 67%, but base is about twice as fast on this laptop
            path = ROOT / "outputs" / f"whisper_{os.environ.get('WHISPER_SIZE', 'small')}"
            if not path.exists():
                raise ValueError(f"The speech-to-text model is not installed ({path.name}).")
            models.asr = pipeline("automatic-speech-recognition", model=str(path), device=-1, chunk_length_s=30)
        prompt = models.asr.tokenizer.get_prompt_ids(f"{NAMES_PROMPT} {VERBATIM_PROMPT}", return_tensors="pt")
        out = models.asr(
            {"raw": audio, "sampling_rate": 16000},
            generate_kwargs={
                "language": "en",
                "task": "transcribe",
                "prompt_ids": prompt,
                "max_new_tokens": MAX_TOKENS,
            },
        )
    text = clean_transcript(out["text"])
    from conversation import fillers, pace, pauses

    heard = fillers.listen(wav_bytes)  # None unless FILLER_MODEL is set
    if heard is not None and fillers.merging():
        text = fillers.merge(text, heard["text"])
    return {
        "text": text,
        "seconds_audio": round(len(audio) / 16000, 1),
        **({} if heard is None else {"fillers": heard["fillers"]}),
        "pauses": pauses.find(audio),  # long silent gaps, measured from loudness
        "pace": pace.count(audio),  # syllables counted from loudness, so a transcript that lost words is noticed
        "seconds_taken": round(time.time() - started, 1),
    }


def turn_feedback(models, question, answer, listener, hint=""):
    """Grammar corrections, relevance to the question and wording for one spoken turn (text in, text out)."""
    from conversation import disfluency, grammar, relevance, vocabulary

    answer = answer.strip()
    if not answer:
        raise ValueError("There is no answer text to check.")
    if len(answer) > 2000:
        raise ValueError("The answer is too long.")
    started = time.time()
    with models.lock:
        if models.gec is None:
            models.gec = grammar.load(grammar.default_dir(ROOT))
        if models.rel is None:
            models.rel = relevance.load(relevance.default_dir(ROOT))
        if models.nli is None:  # optional: without it the older embedding check is used
            models.nli = relevance.load_nli(relevance.nli_dir(ROOT)) if relevance.nli_dir(ROOT).exists() else False
        grammar_result = grammar.check(*models.gec, answer)
        from conversation import judges

        # A hint that names no subject ("A good answer explains your reasons") would be judged as if it were the
        # topic, and a good answer comes out off topic. Then only the question is compared.
        topic_hint = "" if judges.is_generic(hint[:300]) else hint[:300]
        relevance_result = relevance.check(*models.rel, question, answer, topic_hint, nli=models.nli or None)
        if question.strip():  # DeBERTa improves on the check above; if it is missing or fails, that check stands
            if judges.folder(ROOT, "deberta").exists():
                try:
                    if "deberta" not in models.judges:
                        models.judges["deberta"] = judges.load(ROOT, "deberta")
                    if topic_hint.strip():
                        relevance_result = judges.relevance_from_deberta(
                            models.judges["deberta"], answer, topic_hint, relevance_result, question
                        )
                    else:
                        relevance_result = judges.relevance_from_question(
                            models.judges["deberta"], question, answer, relevance_result
                        )
                except Exception as error:
                    print("WARNING: DeBERTa relevance failed, kept the earlier check:", type(error).__name__)
    wording = score_wording(models, answer, listener)
    return {
        "grammar": grammar_result,
        "relevance": relevance_result,
        "wording": wording,
        "fluency_hints": disfluency.check(answer),  # repeats and long unlinked stretches, plain rules
        "vocabulary": vocabulary.check(answer, question),  # word variety and overused words, counting only
        "seconds_taken": round(time.time() - started, 1),
    }


def gate_answer(models, question, answer, hint, methods):
    """Experimental relevance gate: the verdict of each requested method, so they can be shown side by side."""
    from conversation import judges

    answer = answer.strip()
    if not answer:
        raise ValueError("There is no answer text to check.")
    if len(answer) > 2000:
        raise ValueError("The answer is too long.")
    unknown = [m for m in methods if m not in judges.NAMES]
    if unknown or not methods:
        raise ValueError("Unknown method.")

    def get(method):
        key = "nli" if method in ("current", "sentences") else method
        if key not in models.judges:
            models.judges[key] = judges.load(ROOT, method)
        return models.judges[key]

    with models.lock:
        return {"results": [judges.judge(get, m, question, answer, hint[:300]) for m in methods]}


STUDY_DIR = ROOT / "collected"  # recordings and scores for the speaker study; stays on this computer
SAFE = re.compile(r"[^A-Za-z0-9_-]")
RATINGS = {"", "fine", "has a mistake"}


def save_study(models, wav_bytes, text, speaker, rating):
    """Keep one recording with its scores so the results can be compared with a human rating later."""
    import csv

    speaker = SAFE.sub("", speaker)[:30]
    if not speaker:
        raise ValueError("Enter a speaker code (letters and numbers only, no real names).")
    if rating not in RATINGS:
        raise ValueError("Unknown rating.")
    result = assess_pronunciation(
        models, wav_bytes, text
    )  # the log keeps the raw numbers: they are what the pilot compares
    STUDY_DIR.mkdir(exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    name = f"{speaker}_{stamp}.wav"
    (STUDY_DIR / name).write_bytes(wav_bytes)
    scores = result["sentence_scores_0_100"]
    flagged = [f"{w['word']}({p['phone']})" for w in result["words"] for p in w["phones"] if p["possibly_wrong"]]
    table = STUDY_DIR / "results.csv"
    fresh = not table.exists()
    with table.open("a", newline="", encoding="utf-8") as fh:
        out = csv.writer(fh)
        if fresh:
            out.writerow(
                [
                    "file",
                    "speaker",
                    "sentence",
                    "rater_verdict",
                    "total",
                    "accuracy",
                    "fluency",
                    "prosodic",
                    "sentence_match",
                    "flagged_sounds",
                    "lowest_word",
                ]
            )
        lowest = min(result["words"], key=lambda w: w["score_0_100"])
        if text.startswith(("=", "+", "-", "@")):
            text = "'" + text  # or a spreadsheet would run it as a formula
        out.writerow(
            [
                name,
                speaker,
                text,
                rating,
                scores["total"],
                scores["accuracy"],
                scores["fluency"],
                scores["prosodic"],
                result["sentence_match"],
                " ".join(flagged),
                f"{lowest['word']}={lowest['score_0_100']}",
            ]
        )
    count = sum(1 for _ in table.open(encoding="utf-8")) - 1
    return {"saved": name, "folder": str(STUDY_DIR), "rows": count, "result": withhold_if_unreliable(result)}


def sentences(text):
    parts = [s.strip() for s in re.findall(r"[^.!?]+[.!?]*", text)]
    return [s for s in parts if normalise(s)]


def score_wording(models, text, audience):
    from conversation import fillers
    from politeness.predict import to_0_100
    from politeness.train import predict_scores

    if audience not in EXPECTED_REGISTER:
        raise ValueError("Unknown listener.")
    parts = sentences(text)[:12]
    if not parts:
        raise ValueError("Type or paste some text first.")
    with models.lock:
        # scored without the greeting, which otherwise hides a blunt order (see language_feedback/rules.py)
        plain = [fillers.strip(s) for s in parts] if fillers.merging() else parts
        raw = predict_scores(models.polite, models.tokenizer, [without_greeting(s) for s in plain], "cpu")
    scores = to_0_100(raw, models.polite_info["quantiles"]).round(1).tolist()
    commands = direct_commands(text, audience)
    asks = [has_request(s) for s in parts]
    request_scores = [v for v, ask in zip(scores, asks, strict=False) if ask]
    return {
        "listener": audience,
        "expected_register": EXPECTED_REGISTER[audience],
        "sentences": [
            {"text": s, "score": v, "is_request": ask} for s, v, ask in zip(parts, scores, asks, strict=False)
        ],
        "average": round(float(np.mean(scores)), 1),
        # politeness only means something for sentences that ask or tell someone to do something
        "has_request": bool(request_scores),
        "request_average": round(float(np.mean(request_scores)), 1) if request_scores else None,
        "direct_commands": commands,
        "informal_words": informal_wording(text, audience),
        "politeness_markers": politeness_markers(text),
    }


def main(argv=None):
    """There is one server, service/app.py; this older command starts it too."""
    from service.app import main as serve

    serve(argv)


if __name__ == "__main__":
    main()
