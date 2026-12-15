"""The IELTS "Grammatical Range & Accuracy" (GRA) band of an answer.

Three measures from the grammar check each become a band, and GRA is their average rounded to 0.5:
  - error_free_pct       how many sentences have no mistake   (accuracy)
  - errors_per_100_words how many mistakes there are          (accuracy)
  - complex_structures   how many kinds of side-part words    (range)
"""

from dataclasses import dataclass
from typing import Any

from app.core.grammar import GrammarResult

from .scoring import band_for, load_settings, round_half


@dataclass
class GrammarBand:
    band: float  # GRA, 4-9 in steps of 0.5
    measure_bands: dict[str, int]  # the band of each measure, e.g. {"error_free_pct": 6, ...}


def grammar_band(result: GrammarResult, settings: dict[str, Any] | None = None) -> GrammarBand:
    """Work out GRA. `settings` is only for tests; normally the yaml file is read."""
    rules = (settings or load_settings())["grammar"]
    values = {
        "error_free_pct": result.error_free_pct,
        "errors_per_100_words": result.errors_per_100_words,
        "complex_structures": len(result.complex_signs),
    }
    measure_bands = {name: band_for(value, rules[name]) for name, value in values.items()}
    average = sum(measure_bands.values()) / len(measure_bands)
    return GrammarBand(band=round_half(average), measure_bands=measure_bands)
