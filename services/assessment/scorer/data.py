"""Download and read speechocean762."""

import json
import tarfile
import urllib.request
from pathlib import Path

URLS = [
    "https://openslr.trmal.net/resources/101/speechocean762.tar.gz",
    "https://openslr.elda.org/resources/101/speechocean762.tar.gz",
    "https://openslr.magicdatatech.com/resources/101/speechocean762.tar.gz",
]


def download(dest):
    dest = Path(dest)
    dest.mkdir(parents=True, exist_ok=True)
    archive = dest / "speechocean762.tar.gz"
    if not archive.exists():
        partial = archive.with_suffix(".part")
        for url in URLS:
            try:
                print("Downloading", url)
                urllib.request.urlretrieve(url, partial)
                partial.rename(archive)
                break
            except OSError as error:
                print("  failed:", error)
        else:
            raise RuntimeError("All download mirrors failed. See the guide, section Troubleshooting.")
    print("Extracting ...")
    with tarfile.open(archive) as tar:
        tar.extractall(dest, filter="data")
    return find_root(dest)


def find_root(base):
    """Return the folder that contains train/wav.scp and test/wav.scp."""
    for scp in sorted(Path(base).rglob("wav.scp")):
        root = scp.parent.parent
        if (root / "train" / "wav.scp").exists() and (root / "test" / "wav.scp").exists():
            return root
    raise FileNotFoundError(f"speechocean762 not found under {base}")


def read_pairs(path):
    pairs = {}
    if Path(path).exists():
        for line in Path(path).read_text(encoding="utf-8").splitlines():
            parts = line.split(maxsplit=1)
            if len(parts) == 2:
                pairs[parts[0]] = parts[1].strip()
    return pairs


def load_corpus(root):
    """Return a list of utterance dicts with split, speaker, audio path and human scores."""
    root = Path(root)
    score_files = sorted(root.rglob("scores.json"))
    if not score_files:
        raise FileNotFoundError("scores.json not found")
    scores = json.loads(score_files[0].read_text(encoding="utf-8"))
    wavs = {p.stem: p for p in root.rglob("*") if p.suffix.lower() == ".wav"}

    items = []
    for split in ("train", "test"):
        folder = root / split
        speakers = read_pairs(folder / "utt2spk")
        ages = read_pairs(folder / "spk2age")
        genders = read_pairs(folder / "spk2gender")
        for utt_id in read_pairs(folder / "wav.scp"):
            if utt_id not in scores or utt_id not in wavs:
                print("Skipping (missing audio or scores):", utt_id)
                continue
            speaker = speakers.get(utt_id, utt_id)
            items.append(
                {
                    "utt_id": utt_id,
                    "split": split,
                    "speaker": speaker,
                    "age": int(ages[speaker]) if speaker in ages else -1,
                    "gender": genders.get(speaker, "unknown"),
                    "wav": wavs[utt_id],
                    "scores": scores[utt_id],
                }
            )
    return items
