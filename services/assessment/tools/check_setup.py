"""Check that a copy of the project is ready to run: python -m tools.check_setup [--smoke]

Looks for every model folder and package the service needs and says what to do about anything missing.
--smoke also loads the service's models and scores one tiny synthetic clip (takes about a minute, needs about 2 GB RAM).
"""

import argparse
import hashlib
import importlib
import json
import sys
from pathlib import Path

from scorer.checksums import read_checksums

REQUIRED = {
    "outputs/models/info.json": "trained pronunciation scorers (trained-models.zip)",
    "outputs/models/phone.joblib": "trained pronunciation scorers (trained-models.zip)",
    "outputs/politeness/model/model.safetensors": "trained politeness encoder (trained-models.zip)",
    "outputs/acoustic_model/config.json": "python -m tools.download_models",
    "outputs/acoustic_model/vocab.json": "python -m tools.download_models",
    "outputs/whisper_small/model.safetensors": "python -m tools.download_models",
    "outputs/gec_unbabel/config.json": "python -m tools.download_models",
    "outputs/minilm/model.safetensors": "python -m tools.download_models",
    "outputs/judge_deberta/model.safetensors": "python -m tools.download_models",
    "outputs/xenc_nli/model.safetensors": "python -m tools.download_models (else relevance falls back to embeddings)",
}
OPTIONAL = {"outputs/whisper_base/model.safetensors": "only for WHISPER_SIZE=base"}
PACKAGES = [
    "torch",
    "transformers",
    "soundfile",
    "numpy",
    "scipy",
    "pandas",
    "sklearn",
    "joblib",
    "cmudict",
    "fastapi",
    "uvicorn",
]


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("--smoke", action="store_true", help="also load the models and score a tiny clip")
    parser.add_argument("--root", default=".")
    args = parser.parse_args(argv)
    root = Path(args.root).resolve()
    problems = 0

    print(f"Python {sys.version.split()[0]}")
    if sys.version_info[:2] != (3, 13):
        problems += 1
        print(
            "VERSION  Python 3.13 is needed: the pinned numpy 2.1.3 and scikit-learn 1.6.1 have no builds for newer "
            "versions. Create the environment with: py -3.13 -m venv .venv"
        )
    for name in PACKAGES:
        try:
            module = importlib.import_module(name)
            print(f"ok       {name} {getattr(module, '__version__', '')}")
        except Exception as error:
            problems += 1
            print(f"MISSING  {name}: {error}   -> pip install -r requirements.txt")

    info_path = root / "outputs/models/info.json"
    if info_path.exists():
        info = json.loads(info_path.read_text(encoding="utf-8"))
        import numpy
        import sklearn

        for key, installed, package in (
            ("sklearn", sklearn.__version__, "scikit-learn"),
            ("numpy", numpy.__version__, "numpy"),
        ):
            wanted = info.get(key)
            if wanted and wanted != installed:
                problems += 1
                print(
                    f"VERSION  {package} is {installed} but the trained scorers were saved with {wanted}: "
                    f"pip install {package}=={wanted}"
                )

    for path, how in REQUIRED.items():
        found = (root / path).exists()
        problems += not found
        print(f"{'ok      ' if found else 'MISSING '} {path}" + ("" if found else f"   -> {how}"))
    weights = (root / "outputs/acoustic_model/model.safetensors").exists() or (
        root / "outputs/acoustic_model/pytorch_model.bin"
    ).exists()
    problems += not weights
    print(
        f"{'ok      ' if weights else 'MISSING '} outputs/acoustic_model weights"
        + " (model.safetensors or pytorch_model.bin)"
        + ("" if weights else "   -> python -m tools.download_models")
    )
    for name, digest in read_checksums().items():
        folder = {"politeness": "outputs/politeness/model", "tone": None, "filler": None}
        prefix, _, file = name.rpartition("/")
        base = folder[prefix] if prefix else "outputs/models"
        if base is None:  # the tone and filler models are optional; they are checked when loaded
            continue
        path = root / base / file
        if path.exists():
            with path.open("rb") as handle:
                if hashlib.file_digest(handle, "sha256").hexdigest() != digest:
                    problems += 1
                    print(f"CHANGED  {base}/{file}   -> not the file listed in scorer/models.sha256")
    for path, note in OPTIONAL.items():
        print(f"{'ok      ' if (root / path).exists() else 'optional'} {path}   ({note})")

    if problems:
        print(f"\n{problems} problem(s). Fix them and run this again.")
        return 1
    print("\nSetup looks complete.")
    if args.smoke:
        sys.path.insert(0, str(root))
        import numpy as np

        from demo import server

        print("Loading models and scoring a 2 s test tone (no speech, so the result should be 'no score')...")
        models = server.Models(root)
        import io
        import wave

        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(16000)
            wav.writeframes((np.sin(np.arange(32000) / 20) * 3000).astype("<i2").tobytes())
        result = server.score_pronunciation(models, buffer.getvalue(), "We will finish the project tomorrow")
        print(f"sentence_match={result['sentence_match']} reliable={result['reliable']}  (expected: reliable False)")
        return 0 if result["reliable"] is False else 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
