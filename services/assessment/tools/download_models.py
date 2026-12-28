"""Download the pretrained models the service uses into outputs/ (about 3 GB). Safe to re-run: finished folders are skipped.

    python -m tools.download_models                  # everything
    python -m tools.download_models --skip whisper_base
    python -m tools.download_models --only minilm xenc_nli

Only public models are fetched. The models trained in this project (outputs/models, outputs/politeness/model) are
not on the Hub: they come from trained-models.zip, shared separately by the team.
"""
import argparse
import sys
from pathlib import Path

# folder under outputs/  ->  Hugging Face repository
MODELS = {
    "acoustic_model": "facebook/wav2vec2-lv-60-espeak-cv-ft",   # phoneme recogniser, about 1.2 GB
    "whisper_small": "openai/whisper-small",                      # default speech to text, about 0.9 GB
    "whisper_base": "openai/whisper-base",                        # faster, less accurate, about 0.3 GB (optional)
    "gec_unbabel": "Unbabel/gec-t5_small",                        # grammar correction
    "minilm": "sentence-transformers/all-MiniLM-L6-v2",           # relevance without a hint
    "xenc_nli": "cross-encoder/nli-MiniLM2-L6-H768",              # relevance with a question hint
    "judge_deberta": "MoritzLaurer/deberta-v3-base-zeroshot-v2.0",  # relevance with a question hint, and the gate, 0.4 GB
}
SKIP_ALWAYS = ["*.h5", "*.msgpack", "tf_model*", "flax_model*", "*.onnx", "onnx/*", "openvino/*", "*.tflite",
               "rust_model.ot", "*.ot", "coreml/*"]


def done(folder):
    """A model folder counts as finished when it has weights (some repos, like the wav2vec2 one, ship only .bin)."""
    return folder.is_dir() and (any(folder.glob("*.safetensors")) or any(folder.glob("pytorch_model.bin")))


def download(name, repo, root):
    from huggingface_hub import HfApi, snapshot_download

    target = root / "outputs" / name
    if done(target):
        print(f"skip   {name:15} already in {target}")
        return True
    ignore = list(SKIP_ALWAYS)
    if "model.safetensors" in HfApi().list_repo_files(repo):
        ignore.append("*.bin")     # the same weights twice
    print(f"fetch  {name:15} {repo} ...", flush=True)
    snapshot_download(repo_id=repo, local_dir=str(target), ignore_patterns=ignore)
    print(f"ok     {name}")
    return True


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--only", nargs="+", choices=MODELS, help="download just these")
    parser.add_argument("--skip", nargs="+", choices=MODELS, default=[], help="leave these out, e.g. whisper_base")
    parser.add_argument("--root", default=".", help="project folder (default: current folder)")
    args = parser.parse_args(argv)
    root = Path(args.root).resolve()
    wanted = [n for n in (args.only or MODELS) if n not in args.skip]
    failed = []
    for name in wanted:
        try:
            download(name, MODELS[name], root)
        except Exception as error:   # network, disk or proxy problems: keep going, report at the end
            failed.append(name)
            print(f"FAILED {name}: {type(error).__name__}: {error}", file=sys.stderr)
    if failed:
        print(f"\n{len(failed)} failed: {', '.join(failed)}. Re-run to retry; finished ones are skipped.", file=sys.stderr)
        return 1
    print("\nAll requested models are in outputs/. Next: unzip trained-models.zip into the project folder, then python -m tools.check_setup")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
