"""Loads the small ONNX models of the voice assessment (pretrained only, nothing is trained here).

Files are downloaded from the Hugging Face Hub into MODEL_CACHE_DIR on first use and never committed.
Set `<NAME>_DIR` (for example `POLITENESS_DIR`) to a local folder to use files from disk instead.
A model that is not installed raises ModelMissingError, which the router turns into 503, never into a made-up score.
"""

import os
from functools import cache
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

MAX_TOKENS = 256


class ModelMissingError(RuntimeError):
    """The model files are not available (no local folder, no download possible, or no repo configured)."""


def cache_dir() -> str:
    return os.getenv("MODEL_CACHE_DIR", "./models")


def fetch(name: str, repo: str | None, filename: str) -> Path:
    """Path of `filename` of model `name`: from `<NAME>_DIR` if set, otherwise downloaded from `repo`."""
    local = os.getenv(f"{name.upper()}_DIR")
    if local:
        path = Path(local) / Path(filename).name
        if not path.exists():
            raise ModelMissingError(f"{path} not found")
        return path
    if not repo:
        raise ModelMissingError(f"{name}: set {name.upper()}_DIR or {name.upper()}_REPO")
    from huggingface_hub import hf_hub_download

    try:
        return Path(hf_hub_download(repo, filename, cache_dir=cache_dir()))
    except Exception as error:  # offline, wrong repo, no access: all mean "model not available"
        raise ModelMissingError(f"{name}: could not get {repo}/{filename}") from error


@cache
def session(name: str, repo: str | None, filename: str) -> ort.InferenceSession:
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    options.enable_cpu_mem_arena = False
    return ort.InferenceSession(str(fetch(name, repo, filename)), options, providers=["CPUExecutionProvider"])


@cache
def tokenizer(name: str, repo: str | None, filename: str = "tokenizer.json") -> Tokenizer:
    return Tokenizer.from_file(str(fetch(name, repo, filename)))


def text_logits(sess: ort.InferenceSession, tok: Tokenizer, text: str, pair: str | None = None) -> np.ndarray:
    """Run a text model on one text (or one text pair) and return its first output, flattened."""
    encoded = tok.encode(text, pair) if pair is not None else tok.encode(text)
    ids = encoded.ids[:MAX_TOKENS]
    feeds = {"input_ids": np.array([ids], dtype=np.int64), "attention_mask": np.ones((1, len(ids)), dtype=np.int64)}
    if "token_type_ids" in {i.name for i in sess.get_inputs()}:
        feeds["token_type_ids"] = np.zeros((1, len(ids)), dtype=np.int64)
    return sess.run(None, feeds)[0]
