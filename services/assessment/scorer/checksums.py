"""Trained model files are used only if their SHA-256 matches scorer/models.sha256."""

import hashlib
from pathlib import Path

CHECKSUMS = Path(__file__).with_name("models.sha256")


def read_checksums(path=CHECKSUMS):
    """Name -> SHA-256, from lines of "<hash>  <name>"."""
    pairs = (line.split() for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip())
    return {name: digest for digest, name in pairs}


def verify_folder(folder, prefix, checksums=None):
    """Raise unless the folder holds exactly the files listed under "<prefix>/", each with its listed SHA-256."""
    if checksums is None:
        checksums = read_checksums()
    expected = {name[len(prefix) + 1 :]: digest for name, digest in checksums.items() if name.startswith(prefix + "/")}
    found = {path.name: path for path in Path(folder).iterdir() if path.is_file()}
    if not expected or set(found) != set(expected):
        raise ValueError(f"The {prefix} model folder does not hold the expected files, so it was not loaded.")
    for name, digest in expected.items():
        with found[name].open("rb") as file:
            if hashlib.file_digest(file, "sha256").hexdigest() != digest:
                raise ValueError(f"{prefix}/{name} does not match its expected SHA-256, so the model was not loaded.")
