"""Turn phone-level rows into word-level and sentence-level features."""
import pandas as pd

STATS = ["mean", "min", "max", "std"]
SOURCE = ["pred_phone", "f_gop_mean", "f_target_post", "f_margin", "f_duration"]


def aggregate(phones, keys):
    """phones must contain a 'pred_phone' column. Returns one row per group."""
    grouped = phones.groupby(keys, sort=False)
    table = grouped[SOURCE].agg(STATS)
    table.columns = [f"a_{col}_{stat}" for col, stat in table.columns]
    table["a_count"] = grouped.size()
    table["a_low_share"] = grouped["pred_phone"].agg(lambda s: float((s < 1.0).mean()))
    return table.fillna(0.0).reset_index()


def word_table(phones):
    return aggregate(phones, ["utt_id", "word_idx"])


def utterance_table(phones, timing):
    return aggregate(phones, ["utt_id"]).merge(timing, on="utt_id", how="left")


def feature_columns(df):
    return [c for c in df.columns if c.startswith(("f_", "a_", "t_"))]
