"""Try the trained tone model on your own recordings, on this computer.

Name each file after the tone you acted, then compare:   python -m tone.predict calm.wav cheerful.wav annoyed.wav
Use recordings only with the speaker's consent, keep them local and delete them afterwards.
"""

import argparse
import json
from pathlib import Path

from .train import load_audio, predict


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("wavs", nargs="+")
    parser.add_argument("--model", default="outputs/tone/model")
    args = parser.parse_args(argv)

    from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

    labels = json.loads((Path(args.model) / "info.json").read_text())["labels"]
    extractor = AutoFeatureExtractor.from_pretrained(args.model)
    model = AutoModelForAudioClassification.from_pretrained(args.model)
    for path in args.wavs:
        # the model only sees the first few seconds, so use short single sentences
        row = predict(model, extractor, [load_audio(path)], "cpu")[0]
        print(
            f"{Path(path).name:30s} "
            + "  ".join(f"{label} {p:.0%}" for label, p in sorted(zip(labels, row, strict=False), key=lambda x: -x[1]))
        )


if __name__ == "__main__":
    main()
