"""Turn a measured number into an IELTS band, using the limits in scoring_settings.yaml.

The limits live in the yaml file, never in code. The file is read on every call (it is tiny), so a changed
limit is used by the very next report without restarting the service.
"""

import math
from pathlib import Path
from typing import Any

import yaml

SETTINGS_FILE = Path(__file__).with_name("scoring_settings.yaml")

FLOOR_BAND = 4
TOP_BAND = 9


class ScoringSettingsError(Exception):
    """scoring_settings.yaml is missing something or has limits that do not make sense."""


def load_settings(path: Path = SETTINGS_FILE) -> dict[str, Any]:
    with path.open(encoding="utf-8") as f:
        return yaml.safe_load(f)


def validate_rule(name: str, rule: dict[str, Any]) -> None:
    """A rule needs a direction and limits that get stricter as the band goes up."""
    if rule.get("better") not in ("lower", "higher"):
        raise ScoringSettingsError(f"{name}: 'better' must be 'lower' or 'higher'.")
    limits = rule.get("limits") or {}
    bands = sorted(limits, reverse=True)
    if not bands or any(not FLOOR_BAND < b <= TOP_BAND for b in bands):
        raise ScoringSettingsError(f"{name}: limits must use bands {FLOOR_BAND + 1} to {TOP_BAND}.")
    values = [limits[b] for b in bands]  # from the highest band down
    pairs = list(zip(values, values[1:], strict=False))
    if rule["better"] == "higher":
        stricter_first = all(upper > lower for upper, lower in pairs)  # e.g. 95 > 80 > 65
    else:
        stricter_first = all(upper < lower for upper, lower in pairs)  # e.g. 1 < 2.5 < 4
    if not stricter_first:
        raise ScoringSettingsError(f"{name}: a higher band must have a stricter limit than a lower band.")


def band_for(value: float, rule: dict[str, Any]) -> int:
    """The highest band whose limit `value` meets. A value that meets none gets the floor band 4."""
    higher_is_better = rule["better"] == "higher"
    for band in sorted(rule["limits"], reverse=True):
        limit = rule["limits"][band]
        if (value >= limit) if higher_is_better else (value <= limit):
            return band
    return FLOOR_BAND


def round_half(x: float) -> float:
    """Round to the nearest 0.5, with .25 and .75 going up (the same as the web app's roundBand)."""
    return math.floor(x * 2 + 0.5) / 2
