"""Count "um" and "uh" in recordings with a fine-tuned Whisper model. Started by `conversation.fillers`.

Runs as its own program because faster-whisper lives in a different environment (services/ai/.venv). It reads one
recording at a time from stdin (a line with the byte count, then the WAV bytes) and prints {"fillers": n, "text": ...}
for the program that started it. Nothing is saved or logged.
"""

import io
import json
import re
import sys

PROMPT = "Umm, uh, like, you know, hmm, so, er, I mean..."
FILLER = re.compile(r"^(u+m+|u+h+|e+r+m*|h+m+|a+h+)$")


def count(text):
    return sum(1 for word in re.findall(r"[a-z']+", text.lower()) if FILLER.match(word))


def main(model_dir):
    from faster_whisper import WhisperModel

    model = WhisperModel(model_dir, device="cpu", compute_type="int8", local_files_only=True)
    while line := sys.stdin.buffer.readline():
        audio = sys.stdin.buffer.read(int(line))
        try:
            segments, _ = model.transcribe(
                io.BytesIO(audio), language="en", beam_size=5, initial_prompt=PROMPT, condition_on_previous_text=False
            )
            text = " ".join(s.text.strip() for s in segments)
            reply = {"fillers": count(text), "text": text}
        except Exception as error:  # one bad recording must not stop the worker
            reply = {"error": type(error).__name__}
        print(json.dumps(reply), flush=True)


if __name__ == "__main__":
    main(sys.argv[1])
