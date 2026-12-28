"""Does speech-to-text keep a speaker's mistakes? Counts planted mistakes that survive and errors that are added.

    python -m conversation.evaluate_verbatim make <folder>      # sentences to record, as JSON
    python -m conversation.evaluate_verbatim run <folder>       # needs <folder>/<voice>_<n>.wav, 16 kHz mono

The clips used so far are computer voices, which are far clearer than a learner. Treat the figures as a comparison
between settings, not as the accuracy real users will get.
"""

import json
import re
import sys
import time
from difflib import SequenceMatcher
from pathlib import Path

# (sentence as spoken, the wrong words that must survive)
MISTAKES = [
    ("My town are famous for its sweets.", "town are"),
    ("Last year the government build a new bridge.", "government build"),
    ("I like to living there.", "to living"),
    ("The peoples are friendly.", "peoples"),
    ("My brother don't want to leave.", "brother don't"),
    ("I have lived there since ten years.", "since"),
    ("There are many thing to do.", "many thing"),
    ("She go to the office every day.", "she go"),
    ("Yesterday I send the report to my manager.", "i send"),
    ("He have two childs.", "he have"),
    ("We discussed about the budget.", "discussed about"),
    ("I am agree with your idea.", "am agree"),
    ("The informations are in the file.", "informations"),
    ("I did not went to the meeting.", "not went"),
    ("This is more better than before.", "more better"),
    ("They was waiting for the client.", "they was"),
    ("I want want to join the team.", "want want"),
    ("Please check the the schedule.", "the the"),
]
CLEAN = [
    "My town is famous for its sweets.",
    "Last year the government built a new bridge.",
    "I like living there because people are friendly.",
    "My brother does not want to leave.",
    "I have lived there for ten years.",
    "There are many things to do.",
    "She goes to the office every day.",
    "Yesterday I sent the report to my manager.",
    "We discussed the budget with the client.",
    "I agree with your idea.",
    "I did not go to the meeting.",
    "This is better than before.",
]
PER_CLIP = 6
PROMPTS = {
    "mistakes example": "Um, I, I goes to the the office yesterday. He don't have no informations.",
    "instruction": "Verbatim transcript of an English learner, keeping every grammar mistake and repeated word.",
}


def clips():
    """Clip number -> text to speak: mistake sentences and correct sentences, a few per clip like a real answer."""
    texts = [s for s, _ in MISTAKES] + CLEAN
    return {i // PER_CLIP: " ".join(texts[i : i + PER_CLIP]) for i in range(0, len(texts), PER_CLIP)}


def words(text):
    text = text.lower().replace("’", "'").replace("10 years", "ten years")
    return re.findall(r"[a-z']+", text)


def word_errors(said, heard):
    """Words of `said` that were changed or lost, plus words added."""
    ops = SequenceMatcher(None, said, heard, autojunk=False).get_opcodes()
    return sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in ops if tag != "equal")


def score(heard_by_clip):
    """`heard_by_clip`: clip number -> transcript, for one voice."""
    joined = {n: " ".join(words(t)) for n, t in heard_by_clip.items()}
    kept = sum(f" {key} " in f" {joined[i // PER_CLIP]} " for i, (_, key) in enumerate(MISTAKES))
    # correct sentences: a clip's transcript is compared with everything said in it, minus the mistake clips
    first_clean = len(MISTAKES) // PER_CLIP
    clean_said, clean_heard = [], []
    for n, text in clips().items():
        if n >= first_clean:
            clean_said += words(text)
            clean_heard += joined[n].split()
    return kept, word_errors(clean_said, clean_heard), len(clean_said)


def transcribe_all(folder, size, prompt, beams):
    import soundfile as sf
    from transformers import WhisperForConditionalGeneration, WhisperProcessor

    path = Path(__file__).resolve().parent.parent / "outputs" / f"whisper_{size}"
    processor = WhisperProcessor.from_pretrained(path)
    model = WhisperForConditionalGeneration.from_pretrained(path).eval()
    ids = processor.get_prompt_ids(prompt, return_tensors="pt") if prompt else None
    out = {}
    for wav in sorted(Path(folder).glob("*_*.wav")):
        audio, rate = sf.read(wav, dtype="float32")
        assert rate == 16000, wav
        features = processor(audio, sampling_rate=rate, return_tensors="pt").input_features
        extra = {"prompt_ids": ids} if prompt else {}
        generated = model.generate(features, language="en", task="transcribe", num_beams=beams, **extra)
        text = processor.batch_decode(generated, skip_special_tokens=True)[0].strip()
        if prompt and text.startswith(prompt):
            text = text[len(prompt) :].strip()
        voice, n = wav.stem.rsplit("_", 1)
        out.setdefault(voice, {})[int(n)] = text
    return out


def run(folder):
    settings = [
        ("small, as now", "small", "", 1),
        ("small, mistakes example prompt", "small", PROMPTS["mistakes example"], 1),
        ("small, instruction prompt", "small", PROMPTS["instruction"], 1),
        ("small, beam search", "small", "", 5),
        ("base, as now", "base", "", 1),
        ("base, mistakes example prompt", "base", PROMPTS["mistakes example"], 1),
    ]
    results = {}
    for name, size, prompt, beams in settings:
        started = time.time()
        heard = transcribe_all(folder, size, prompt, beams)
        scores = {voice: score(t) for voice, t in heard.items()}
        kept = sum(s[0] for s in scores.values())
        errors = sum(s[1] for s in scores.values())
        total = sum(s[2] for s in scores.values())
        print(
            f"{name:34s} kept {kept}/{len(MISTAKES) * len(scores)} mistakes | {errors} word errors in {total} "
            f"correct words | {time.time() - started:.0f}s",
            flush=True,
        )
        results[name] = {"kept": {v: s[0] for v, s in scores.items()}, "errors": errors, "heard": heard}
    Path(folder, "results.json").write_text(json.dumps(results, indent=1), encoding="utf-8")


if __name__ == "__main__":
    if sys.argv[1] == "make":
        Path(sys.argv[2]).mkdir(parents=True, exist_ok=True)
        Path(sys.argv[2], "clips.json").write_text(json.dumps(clips()), encoding="utf-8")
    else:
        run(sys.argv[2])
