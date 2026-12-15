"""Build app/core/data/cefr_words.tsv from the two open CEFR word lists.

Run it again when the lists are updated (see app/core/data/NOTICE.md for the sources):

    python scripts/build_cefr_words.py cefrj-vocabulary-profile-1.5.csv octanove-vocabulary-profile-c1c2-1.0.csv

The result has one line per single word: `word<TAB>level`. A word that appears at several levels (for example a
verb and a noun) keeps its easiest level, because that is the sense a learner meets first. Words of the
Octanove C1/C2 list are added only when the CEFR-J list does not already have them.
"""

import csv
import re
import sys
from pathlib import Path

LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
OUTPUT = Path(__file__).resolve().parent.parent / "app" / "core" / "data" / "cefr_words.tsv"
SINGLE_WORD = re.compile(r"^[a-z]+(?:['-][a-z]+)*$")


def words_of(headword: str) -> list[str]:
    """'colour/color' -> both spellings; 'sing (a song)' -> 'sing'. Phrases and abbreviations are dropped."""
    result = []
    for part in headword.split("/"):
        part = re.sub(r"\(.*?\)", "", part).strip().lower()
        if SINGLE_WORD.match(part):
            result.append(part)
    return result


def read_levels(path: Path) -> dict[str, str]:
    levels: dict[str, str] = {}
    with path.open(encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            level = row["CEFR"].strip().upper()
            if level not in LEVELS:
                continue
            for word in words_of(row["headword"]):
                if word not in levels or LEVELS.index(level) < LEVELS.index(levels[word]):
                    levels[word] = level
    return levels


def main(cefrj: Path, octanove: Path) -> None:
    levels = read_levels(cefrj)
    extra = {word: level for word, level in read_levels(octanove).items() if word not in levels}
    levels.update(extra)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8", newline="\n") as f:
        for word in sorted(levels):
            f.write(f"{word}\t{levels[word]}\n")

    counts = {level: sum(1 for v in levels.values() if v == level) for level in LEVELS}
    print(f"wrote {len(levels)} words to {OUTPUT}")
    print(f"  from the Octanove list: {len(extra)}")
    print("  per level:", counts)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
