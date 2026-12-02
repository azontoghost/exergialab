"""exergialab — Python SDK for ExergiaLab DE-ESI, SJ-ESI, Exergy MRIO & Bayesian Databank."""

from __future__ import annotations

from pathlib import Path
import polars as pl

__version__ = "1.0.0"
__author__ = "Samuel Asumadu Sarkodie"
__orcid__ = "https://orcid.org/0000-0001-5035-5983"

def _find_default_parquet() -> Path:
    candidates = [
        Path.cwd() / "data" / "processed" / "exergialab_master_panel.parquet",
        Path.cwd() / "pipeline" / "data" / "processed" / "exergialab_master_panel.parquet",
        Path(__file__).resolve().parents[2] / "data" / "processed" / "exergialab_master_panel.parquet",
        Path(__file__).resolve().parents[3] / "data" / "processed" / "exergialab_master_panel.parquet",
        Path(__file__).resolve().parents[3] / "pipeline" / "data" / "processed" / "exergialab_master_panel.parquet",
    ]
    for p in candidates:
        if p.exists():
            return p
    return candidates[0]


DEFAULT_PARQUET = _find_default_parquet()


def load_databank(source: str | Path = DEFAULT_PARQUET) -> pl.DataFrame:
    """Loads the harmonized ExergiaLab panel directly into Polars."""
    return pl.read_parquet(str(source))


def compute_de_esi(
    df: pl.DataFrame,
    w1: float = 1.0,
    w2: float = 1.0,
    w3: float = 1.0,
) -> pl.DataFrame:
    w_sum = w1 + w2 + w3
    return df.with_columns(
        ((pl.col("s_fossil") ** w1) * (pl.col("s_mineral") ** w2) * (pl.col("s_flex") ** w3))
        .pow(1.0 / w_sum)
        .alias("de_esi")
    )


def compute_sj_esi(
    df: pl.DataFrame,
    v1: float = 1.0,
    v2: float = 1.0,
    v3: float = 1.0,
) -> pl.DataFrame:
    v_sum = v1 + v2 + v3
    return df.with_columns(
        ((pl.col("e_safe") ** v1) * (pl.col("j_just") ** v2) * (pl.col("t_tca") ** v3))
        .pow(1.0 / v_sum)
        .alias("sj_esi")
    )
