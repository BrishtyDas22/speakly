"""Download and read the two ConvoKit politeness corpora, and split them."""

import json
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
import pandas as pd

CORPORA = ("wikipedia-politeness-corpus", "stack-exchange-politeness-corpus")
# The host ConvoKit's own download() uses. https is tried first; ConvoKit itself uses http.
HOST = "zissou.infosci.cornell.edu/convokit/datasets"


def download(name, dest):
    folder = Path(dest) / name
    if not list(folder.rglob("utterances.json*")):
        folder.mkdir(parents=True, exist_ok=True)
        archive = Path(dest) / f"{name}.zip"
        for scheme in ("https", "http"):
            url = f"{scheme}://{HOST}/{name}/{name}.zip"
            try:
                print("Downloading", url)
                urllib.request.urlretrieve(url, archive)
                break
            except OSError as error:
                print("  failed:", error)
        else:
            raise RuntimeError(f"Could not download {name}. Check that Internet is On.")
        with zipfile.ZipFile(archive) as zipped:
            zipped.extractall(folder)
    return folder


def read_utterances(folder):
    files = sorted(Path(folder).rglob("utterances.json*"))
    if not files:
        raise FileNotFoundError(f"No utterances.json or utterances.jsonl under {folder}")
    text = files[0].read_text(encoding="utf-8")
    if files[0].suffix == ".jsonl":
        return [json.loads(line) for line in text.splitlines() if line.strip()]
    return json.loads(text)


def load_corpus(folder, source):
    """Return text, politeness score and the label (1 polite, 0 neutral, -1 impolite)."""
    rows = []
    for item in read_utterances(folder):
        meta = item.get("meta", {})
        if "Normalized Score" not in meta or "Binary" not in meta:
            raise KeyError(f"Expected 'Normalized Score' and 'Binary' in meta, found {sorted(meta)}")
        text = " ".join(str(item.get("text", "")).split())
        if text:
            rows.append(
                {"text": text, "score": float(meta["Normalized Score"]), "label": int(meta["Binary"]), "source": source}
            )
    return pd.DataFrame(rows)


def split(table, seed=42):
    """80% train, 10% validation, 10% test. Repeated texts are removed first so none crosses splits."""
    table = table.drop_duplicates("text").reset_index(drop=True)
    order = np.random.default_rng(seed).permutation(len(table))
    a, b = int(0.8 * len(table)), int(0.9 * len(table))
    names = np.empty(len(table), dtype=object)
    names[order[:a]], names[order[a:b]], names[order[b:]] = "train", "validation", "test"
    return table.assign(split=names)


def load_all(dest):
    tables = [load_corpus(download(name, dest), name.split("-politeness")[0]) for name in CORPORA]
    return split(pd.concat(tables, ignore_index=True))
