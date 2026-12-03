"""
src/python/11_export_web_databank.py
Exports compact, verified empirical JSON bundle from the ExergiaLab polyglot
pipeline into public/data/exergialab_live.json for the React interactive
War-Game, Mineral-EROI Feedback, Hourly Marginal Dispatch, and Causal Evidence tabs.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent
PROCESSED_DIR = BASE_DIR / "data" / "processed"
INTERIM_DIR = BASE_DIR / "data" / "interim"
OUT_TABLES = BASE_DIR / "output" / "tables"
OUT_JSON = ROOT_DIR / "public" / "data" / "exergialab_live.json"


def sanitize_json(obj):
    """Recursively convert non-finite floats (NaN/Inf) to None for RFC-8259 JSON."""
    if hasattr(obj, "item"):
        obj = obj.item()
    if isinstance(obj, dict):
        return {k: sanitize_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [sanitize_json(v) for v in obj]
    if obj is None:
        return None
    if isinstance(obj, float):
        return obj if math.isfinite(obj) else None
    try:
        if pd.isna(obj):
            return None
    except (TypeError, ValueError):
        pass
    return obj


def clean_records(df: pd.DataFrame) -> list[dict]:
    records = df.to_dict("records")
    cleaned = []
    for rec in records:
        row = {}
        for k, v in rec.items():
            if hasattr(v, "item"):
                v = v.item()
            if v is None or (isinstance(v, float) and not math.isfinite(v)):
                row[k] = None
                continue
            try:
                if pd.isna(v):
                    row[k] = None
                    continue
            except (TypeError, ValueError):
                pass
            if isinstance(v, float):
                row[k] = round(v, 4)
            else:
                row[k] = v
        cleaned.append(row)
    return cleaned


def main() -> None:
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)

    cs = pd.read_csv(PROCESSED_DIR / "exergialab_databank_2024.csv")
    cs_cols = [
        "iso3_code", "country_name", "region_group", "year", "population",
        "is_sovereign_tier", "observed_indicator_share", "saidi_source", "hbs_source",
        "de_esi", "s_fossil", "s_mineral", "s_flex",
        "sj_esi", "e_safe", "j_just", "t_tca",
        "fossil_idr", "ren_share", "vre_share", "saidi_est_hours", "mef_elec_g_kwh",
        "cf_wind_mean", "cf_solar_mean", "dunkelflaute_share",
        "bayesian_post_ej", "bayesian_ci95_low_ej", "bayesian_ci95_high_ej",
        "informal_biomass_gap_ej", "rel_uncertainty_pct",
    ]
    cs_keep = [c for c in cs_cols if c in cs.columns]

    mrio = pd.read_parquet(PROCESSED_DIR / "exergy_mrio_regional_summary.parquet")
    sda = pd.read_parquet(PROCESSED_DIR / "exergy_sda_decomposition.parquet")
    eroi = pd.read_parquet(PROCESSED_DIR / "dynamic_eroi_by_tech.parquet")
    eroi_med = eroi.groupby("technology", as_index=False).agg(
        capacity_factor=("capacity_factor", "median"),
        eroi_point_of_use=("eroi_point_of_use", "median"),
        eroi_dynamic=("eroi_dynamic", "median"),
        net_exergy_yield=("net_exergy_yield", "median"),
        lit_eroi_low=("lit_eroi_low", "first"),
        lit_eroi_high=("lit_eroi_high", "first"),
        lit_source=("lit_source", "first"),
    )
    mineral_fb = pd.read_parquet(PROCESSED_DIR / "mineral_eroi_feedback.parquet")
    hourly_mef = pd.read_parquet(PROCESSED_DIR / "hourly_marginal_footprints.parquet")
    load_shocks = pd.read_parquet(PROCESSED_DIR / "load_shock_counterfactuals.parquet")
    chokepoints = pd.read_csv(PROCESSED_DIR / "chokepoint_summary.csv")
    es_2022 = pd.read_csv(OUT_TABLES / "event_study_2022_shock.csv")
    sunab_cp = pd.read_csv(OUT_TABLES / "sunab_carbon_pricing.csv")
    fixest_res = pd.read_csv(OUT_TABLES / "fixest_panel_results.csv")
    diag = json.loads((PROCESSED_DIR / "bayesian_diagnostics.json").read_text(encoding="utf-8"))
    adv_econ_path = OUT_TABLES / "advanced_econometrics_summary.json"
    adv_econ = json.loads(adv_econ_path.read_text(encoding="utf-8")) if adv_econ_path.exists() else {}
    exio_val_path = OUT_TABLES / "exiobase_394_validation.json"
    exio_val = json.loads(exio_val_path.read_text(encoding="utf-8")) if exio_val_path.exists() else {}

    bundle = {
        "metadata": {
            "economies_total": int(len(cs)),
            "sovereign_tier_count": int(cs["is_sovereign_tier"].sum()) if "is_sovereign_tier" in cs.columns else 0,
            "mrio_regions": int(len(mrio)),
            "era5_zones": int(len(hourly_mef)),
            "bayesian": diag,
            "exiobase_394": exio_val,
        },
        "economies": clean_records(cs[cs_keep]),
        "mrio_regional": clean_records(mrio),
        "sda_decomposition": clean_records(sda),
        "eroi_summary": clean_records(eroi_med),
        "mineral_eroi_feedback": clean_records(mineral_fb),
        "hourly_marginal": clean_records(hourly_mef),
        "load_shock_counterfactuals": clean_records(load_shocks),
        "chokepoints": clean_records(chokepoints.head(15)),
        "event_study_2022": clean_records(es_2022),
        "sunab_carbon_pricing": clean_records(sunab_cp),
        "fixest_results": clean_records(fixest_res),
        "advanced_econometrics": adv_econ,
    }

    bundle = sanitize_json(bundle)
    OUT_JSON.write_text(json.dumps(bundle, separators=(",", ":"), allow_nan=False), encoding="utf-8")
    size_kb = OUT_JSON.stat().st_size / 1024.0
    print(f"Exported live empirical bundle ({size_kb:.1f} KB, {len(cs)} economies) -> {OUT_JSON}")


if __name__ == "__main__":
    main()
