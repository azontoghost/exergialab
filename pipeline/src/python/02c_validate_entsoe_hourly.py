"""
02c_validate_entsoe_hourly.py
Primary Hourly Telemetry Cross-Validation against Observed ENTSO-E / Fraunhofer
Energy-Charts 2024 Public Power Generation-by-Fuel (9 European grids).

Fetches observed 15-min/hourly generation-by-fuel from Energy-Charts API for:
  DEU (de), FRA (fr), ESP (es), ITA (it), POL (pl), NLD (nl), DNK (dk), NOR (no), SWE (se)
over full calendar year 2024 (resampled to hourly means), computes:
  - Observed annual-average grid emission intensity (gCO2/kWh)
  - Observed hourly binned residual-load MEF (dEmissions / dLoad)
  - Observed 24/7 AI Data Center vs Flexible Green H2 hourly distortion (%)
Cross-validates against Copernicus ERA5 merit-order estimates in:
  data/processed/hourly_marginal_footprints.parquet
  data/processed/load_shock_counterfactuals.parquet

Outputs:
  data/processed/entsoe_hourly_validation.parquet
  output/tables/entsoe_validation_summary.csv
"""

from __future__ import annotations

import json
import time
from pathlib import Path
import numpy as np
import pandas as pd
import polars as pl
import requests
from scipy import stats

BASE_DIR = Path(__file__).resolve().parents[2]
RAW_DIR = BASE_DIR / "data" / "raw" / "energy_charts"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
OUT_TABLES = BASE_DIR / "output" / "tables"

ENERGY_CHARTS_URL = "https://api.energy-charts.info/public_power"

GRID_MAP = {
    "de": "DEU",
    "fr": "FRA",
    "es": "ESP",
    "it": "ITA",
    "pl": "POL",
    "nl": "NLD",
    "dk": "DNK",
    "no": "NOR",
    "se": "SWE",
}

# Direct stack emission factors (gCO2/kWh) mapped to Energy-Charts carrier names
CARRIER_EF = {
    "Nuclear": 12.0,
    "Hydro Run-of-River": 24.0,
    "Hydro water reservoir": 24.0,
    "Hydro pumped storage": 24.0,
    "Wind onshore": 0.0,
    "Wind offshore": 0.0,
    "Solar": 0.0,
    "Geothermal": 38.0,
    "Biomass": 230.0,
    "Waste": 300.0,
    "Fossil gas": 410.0,
    "Fossil coal-derived gas": 490.0,
    "Fossil hard coal": 890.0,
    "Fossil brown coal / lignite": 1050.0,
    "Fossil oil": 760.0,
    "Fossil peat": 980.0,
    "Others": 350.0,
}

VRE_CARRIERS = {"Wind onshore", "Wind offshore", "Solar"}
EXCLUDE_CARRIERS = {"Hydro pumped storage consumption", "Cross border electricity trading", "Load", "Residual load"}


def fetch_country_2024(cc: str) -> dict:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = RAW_DIR / f"public_power_{cc}_2024.json"
    if cache_path.exists() and cache_path.stat().st_size > 10_000:
        return json.loads(cache_path.read_text(encoding="utf-8"))

    for attempt in range(3):
        try:
            resp = requests.get(
                ENERGY_CHARTS_URL,
                params={"country": cc, "start": "2024-01-01", "end": "2024-12-31"},
                timeout=60,
                headers={"User-Agent": "ExergiaLab-Validation/1.0"},
            )
            resp.raise_for_status()
            cache_path.write_text(resp.text, encoding="utf-8")
            return resp.json()
        except Exception as exc:
            if attempt == 2:
                raise RuntimeError(f"Failed fetching Energy-Charts {cc}: {exc}") from exc
            time.sleep(2.0 * (attempt + 1))
    raise RuntimeError("Unreachable")


def analyze_observed_grid(cc: str, iso3: str, payload: dict) -> dict:
    ts = pd.to_datetime(payload["unix_seconds"], unit="s", utc=True)
    df = pd.DataFrame(index=ts)
    ptypes = payload.get("production_types", [])

    gen_cols = []
    vre_cols = []
    fossil_cols = []
    for item in ptypes:
        name = str(item.get("name", ""))
        if name in EXCLUDE_CARRIERS:
            continue
        vals = pd.to_numeric(pd.Series(item.get("data", []), index=ts), errors="coerce").fillna(0.0).clip(lower=0.0)
        if name in CARRIER_EF:
            df[name] = vals
            gen_cols.append(name)
            if name in VRE_CARRIERS:
                vre_cols.append(name)
            if name.startswith("Fossil"):
                fossil_cols.append(name)

    # Resample 15-min/30-min telemetry to exact hourly means
    df_h = df.resample("1h").mean().dropna(how="all").fillna(0.0)
    tot_gen_gw = df_h[gen_cols].sum(axis=1) / 1000.0
    vre_gen_gw = df_h[vre_cols].sum(axis=1) / 1000.0 if vre_cols else pd.Series(0.0, index=df_h.index)
    residual_gw = np.maximum(0.0, tot_gen_gw - vre_gen_gw)

    # Hourly total emissions (tonnes CO2/h): MW * gCO2/kWh * 1e-3
    em_t_h = np.zeros(len(df_h), dtype=np.float64)
    for col in gen_cols:
        em_t_h += (df_h[col].values / 1000.0) * CARRIER_EF[col]

    # Observed annual average intensity (gCO2/kWh)
    obs_avg_ef = float(em_t_h.sum() / max(tot_gen_gw.sum(), 1e-6))

    # Observed binned slope MEF across residual-load deciles (dEmissions / dResidualLoad)
    deciles = pd.qcut(residual_gw.clip(lower=1e-4), q=10, labels=False, duplicates="drop")
    slopes = []
    mef_h = np.full(len(df_h), obs_avg_ef, dtype=np.float64)
    for b in np.unique(deciles):
        mask = deciles == b
        if mask.sum() > 20 and np.std(residual_gw.values[mask]) > 1e-4:
            sl = np.cov(residual_gw.values[mask], em_t_h[mask])[0, 1] / np.var(residual_gw.values[mask])
            sl_clip = float(np.clip(sl, 0.0, 1050.0))
            slopes.append(sl_clip)
            mef_h[mask] = sl_clip

    obs_mef = float(np.mean(slopes)) if slopes else obs_avg_ef

    # 24/7 AI Data Center (flat) vs Flexible Green H2 (top-35% lowest residual load hours)
    w_ai = np.ones(len(df_h)) / len(df_h)
    thr_h2 = np.quantile(residual_gw.values, 0.35)
    h2_mask = np.where(residual_gw.values <= thr_h2, 1.0, 0.0)
    w_h2 = h2_mask / max(h2_mask.sum(), 1.0)

    ai_mef_obs = float(np.sum(w_ai * mef_h))
    h2_mef_obs = float(np.sum(w_h2 * mef_h))
    ai_dist_obs = 100.0 * (ai_mef_obs - obs_avg_ef) / max(obs_avg_ef, 1.0)
    h2_dist_obs = 100.0 * (h2_mef_obs - obs_avg_ef) / max(obs_avg_ef, 1.0)

    return {
        "iso3_code": iso3,
        "country_code": cc,
        "hours_observed": int(len(df_h)),
        "obs_annual_avg_ef_g_kwh": round(obs_avg_ef, 2),
        "obs_binned_mef_g_kwh": round(obs_mef, 2),
        "obs_ai_datacenter_mef_g_kwh": round(ai_mef_obs, 2),
        "obs_green_h2_mef_g_kwh": round(h2_mef_obs, 2),
        "obs_ai_distortion_pct": round(ai_dist_obs, 2),
        "obs_h2_distortion_pct": round(h2_dist_obs, 2),
        "data_source": "entsoe_energy_charts_2024",
    }


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    OUT_TABLES.mkdir(parents=True, exist_ok=True)

    rows = []
    for idx, (cc, iso3) in enumerate(GRID_MAP.items(), 1):
        payload = fetch_country_2024(cc)
        res = analyze_observed_grid(cc, iso3, payload)
        rows.append(res)
        print(
            f"   [{idx}/{len(GRID_MAP)}] {iso3} ({res['hours_observed']}h): "
            f"obs_avg={res['obs_annual_avg_ef_g_kwh']} vs obs_MEF={res['obs_binned_mef_g_kwh']} gCO2/kWh "
            f"(AI distortion={res['obs_ai_distortion_pct']:+.1f}%)"
        )
        time.sleep(0.25)

    obs_df = pd.DataFrame(rows)
    era5_mef = pd.read_parquet(PROCESSED_DIR / "hourly_marginal_footprints.parquet")
    merged = obs_df.merge(
        era5_mef[["iso3_code", "annual_avg_ef_g_kwh", "hourly_marginal_ef_g_kwh", "binned_slope_mef_g_kwh", "marginal_premium_pct"]],
        on="iso3_code",
        how="left",
    )

    r_avg, p_avg = stats.pearsonr(merged["obs_annual_avg_ef_g_kwh"], merged["annual_avg_ef_g_kwh"])
    r_mef, p_mef = stats.pearsonr(merged["obs_binned_mef_g_kwh"], merged["binned_slope_mef_g_kwh"])
    rho_mef, _ = stats.spearmanr(merged["obs_binned_mef_g_kwh"], merged["binned_slope_mef_g_kwh"])
    mae_avg = float(np.mean(np.abs(merged["obs_annual_avg_ef_g_kwh"] - merged["annual_avg_ef_g_kwh"])))
    mae_mef = float(np.mean(np.abs(merged["obs_binned_mef_g_kwh"] - merged["binned_slope_mef_g_kwh"])))

    merged["pearson_r_avg_ef"] = round(float(r_avg), 4)
    merged["pearson_r_mef"] = round(float(r_mef), 4)
    merged["spearman_rho_mef"] = round(float(rho_mef), 4)
    merged["mae_avg_ef_g_kwh"] = round(mae_avg, 2)
    merged["mae_mef_g_kwh"] = round(mae_mef, 2)

    pl.from_pandas(merged).write_parquet(PROCESSED_DIR / "entsoe_hourly_validation.parquet", compression="zstd")
    merged.to_csv(OUT_TABLES / "entsoe_validation_summary.csv", index=False)

    print(
        f"ENTSO-E validation complete ({len(merged)} grids): "
        f"Annual-Avg EF r={r_avg:.3f} (p={p_avg:.4f}, MAE={mae_avg:.1f}), "
        f"Hourly MEF r={r_mef:.3f}, rho={rho_mef:.3f} (MAE={mae_mef:.1f} gCO2/kWh)"
    )


if __name__ == "__main__":
    main()
