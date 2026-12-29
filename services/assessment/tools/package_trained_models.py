"""Zip the models trained in this project so teammates can unzip them into their copy.

    python -m tools.package_trained_models


Writes handoff/trained-models.zip with outputs/models (pronunciation scorers) and outputs/politeness (fine-tuned
encoder and its report), plus a SHA-256 list. The zip holds no recordings and no data, only weights and reports.
"""

import hashlib
import sys
import zipfile
from pathlib import Path

INCLUDE = [Path("outputs/models"), Path("outputs/politeness")]


def main(root="."):
    root = Path(root).resolve()
    files = []
    for folder in INCLUDE:
        if not (root / folder).is_dir():
            print(f"missing {folder}: nothing to package", file=sys.stderr)
            return 1
        files += sorted(p for p in (root / folder).rglob("*") if p.is_file())
    out = root / "handoff"
    out.mkdir(exist_ok=True)
    zip_path = out / "trained-models.zip"
    lines = []
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in files:
            archive.write(path, path.relative_to(root).as_posix())
            lines.append(f"{hashlib.sha256(path.read_bytes()).hexdigest()}  {path.relative_to(root).as_posix()}")
    (out / "trained-models.sha256.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"{len(files)} files, {zip_path.stat().st_size / 1e6:.0f} MB -> {zip_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
