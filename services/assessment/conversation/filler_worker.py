"""Count "um" and "uh" in recordings with a fine-tuned Whisper model. Started by `conversation.fillers`.

Runs as its own program because faster-whisper lives in a different environment (services/ai/.venv). It reads one
recording at a time from stdin (a line with the byte count, then the WAV bytes) and prints {"fillers": n, "text": ...}
for the program that started it. Nothing is saved or logged.
"""

import io
import json
import re
import sys

PROMPT = "Umm, mmm, uh, umm, I was, mmm, umm, thinking. Uh, hmm, umm."
FILLER = re.compile(r"^(u+m+|u+h+m*|e+r+m*|h+m+|m{2,}|a+h+)$")


# The article "a" is over in a blink; one held this long is a drawn-out "um" or "ah" that was written down as "a".
DRAWN_SECONDS = 0.45
QUIET = 0.01  # loudness below this is a pause that the word's times swallowed, not a held sound


def drawn(word, start, end, audio, rate=16000):
    """Is this "a" really a filler? It must be long, and sound for nearly all of that time."""
    if re.sub(r"[^a-z]", "", word.lower()) != "a" or end - start < DRAWN_SECONDS:
        return False
    if audio is None:
        return False
    step = rate // 20
    parts = [audio[i : i + step] for i in range(int(start * rate), int(end * rate) - step + 1, step)]
    loud = sum(1 for p in parts if float((p**2).mean()) ** 0.5 >= QUIET)
    return bool(parts) and loud >= 0.8 * len(parts)


# Words an article is never put before. Only here can a drawn-out "a" be removed without breaking the sentence.
NO_ARTICLE_BEFORE = frozenset(
    "a an the i we they you he she it and but so or because if when is are was were to of in on at for from "
    "with that this these those there then also".split()
)


def no_article_before(word):
    plain = re.sub(r"[^a-z']", "", word.lower())
    return not plain or plain in NO_ARTICLE_BEFORE or bool(FILLER.match(plain))


def fillers_for(words, audio):
    """The words as heard, with each drawn-out "a" shown as "umm"; the article stays when the next word may need it."""
    out = []
    for i, (word, start, end) in enumerate(words):
        if not drawn(word, start, end, audio):
            out.append(word.strip())
            continue
        following = words[i + 1][0] if i + 1 < len(words) else ""
        out.append("umm" if no_article_before(following) else "umm a")
    return " ".join(out)


def count(text):
    return sum(1 for word in re.findall(r"[a-z']+", text.lower()) if FILLER.match(word))


def main(model_dir):
    from faster_whisper import WhisperModel
    from faster_whisper.audio import decode_audio

    model = WhisperModel(model_dir, device="cpu", compute_type="int8", local_files_only=True)
    while line := sys.stdin.buffer.readline():
        audio = sys.stdin.buffer.read(int(line))
        try:
            samples = decode_audio(io.BytesIO(audio), sampling_rate=16000)
            segments, _ = model.transcribe(
                samples,
                language="en",
                beam_size=5,
                initial_prompt=PROMPT,
                condition_on_previous_text=False,
                word_timestamps=True,
            )
            text = fillers_for([(w.word, w.start, w.end) for s in segments for w in s.words], samples)
            reply = {"fillers": count(text), "text": text}
        except Exception as error:  # one bad recording must not stop the worker
            reply = {"error": type(error).__name__}
        print(json.dumps(reply), flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
