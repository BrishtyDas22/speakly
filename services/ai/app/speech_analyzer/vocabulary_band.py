"""The IELTS "Lexical Resource" (LR) band of an answer.

Four measures each become a band, and LR is their average rounded to 0.5:
  - b2_plus_pct        share of B2+ words                      (range)
  - rare_words_per_100 less common words per 100 words         (range)
  - variety            Guiraud's index                          (range)
  - overused_words     plain words used 3+ times (very, good)   (flexibility)
"""

from dataclasses import dataclass
from typing import Any

from app.core.vocabulary import VocabularyResult

from .overused_words import overused_count
from .scoring import FLOOR_BAND, band_for, load_settings, round_half


@dataclass
class VocabularyBand:
    band: float  # LR, 4-9 in steps of 0.5
    measure_bands: dict[str, int]  # the band of each measure


def vocabulary_band(result: VocabularyResult, settings: dict[str, Any] | None = None) -> VocabularyBand:
    """Work out LR. `settings` is only for tests; normally the yaml file is read."""
    rules = (settings or load_settings())["vocabulary"]
    if result.word_count == 0:  # nothing was said, so there is nothing to score
        return VocabularyBand(band=FLOOR_BAND, measure_bands={name: FLOOR_BAND for name in rules})
    values = {
        "b2_plus_pct": result.b2_plus_pct,
        "rare_words_per_100": len(result.rare_words) * 100 / result.word_count,
        "variety": result.variety,
        "overused_words": overused_count(result.word_counts),
    }
    measure_bands = {name: band_for(value, rules[name]) for name, value in values.items()}
    average = sum(measure_bands.values()) / len(measure_bands)
    return VocabularyBand(band=round_half(average), measure_bands=measure_bands)
