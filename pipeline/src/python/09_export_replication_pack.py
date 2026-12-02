"""
src/python/09_export_replication_pack.py
Emits labeled Stata 18 (.dta) panel & cross-section binaries and sovereign-tier
booktabs LaTeX summary tables for reproducible empirical econometrics.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd
import pyreadstat

BASE_DIR = Path(__file__).resolve().parents[2]
PROCESSED_DIR = BASE_DIR / "data" / "processed"
OUT_TABLES = BASE_DIR / "output" / "tables"

MASTER_PARQUET = PROCESSED_DIR / "exergialab_master_panel.parquet"
OUT_PANEL_DTA = PROCESSED_DIR / "exergialab_master_panel.dta"
OUT_CS_DTA = PROCESSED_DIR / "exergialab_databank_2024.dta"
OUT_TEX = OUT_TABLES / "table_exergialab_summary.tex"

VARIABLE_LABELS = {
    "country_id": "Numeric economy ID for panel xtset",
    "iso3_code": "ISO-3166-1 alpha-3 economy code",
    "country_name": "Economy name (World Bank)",
    "region_group": "Macro-region grouping",
    "year": "Calendar year (2000-2024)",
    "is_sovereign_tier": "Sovereign tier (pop >= 1M & obs share >= 0.80)",
    "observed_indicator_share": "Share of core WDI/OWID/WGI inputs directly observed",
    "high_fossil_idr": "Pre-2022 fossil import dependency >= 0.40 indicator",
    "carbon_pricing_cohort": "First binding carbon-pricing year (0=never treated)",
    "carbon_pricing_active": "Binding carbon pricing active indicator",
    "saidi_source": "Provenance of SAIDI outage reliability measure",
    "de_esi": "Dual-Era Energy Security Index (0-1)",
    "s_fossil": "DE-ESI Pillar 1: Legacy Fossil Security (0-1)",
    "s_mineral": "DE-ESI Pillar 2: Critical Mineral & Clean-Tech Security (0-1)",
    "s_flex": "DE-ESI Pillar 3: Grid Flexibility & Reliability (0-1)",
    "sj_esi": "Safe & Just Energy Sustainability Index (0-1)",
    "e_safe": "SJ-ESI Pillar 1: Planetary Boundary Safety (0-1)",
    "j_just": "SJ-ESI Pillar 2: Energy Justice & Affordability (0-1)",
    "t_tca": "SJ-ESI Pillar 3: True-Cost Externality Efficiency (0-1)",
    "bayesian_post_ej": "Bayesian Harmonized TPES Posterior Mean (EJ)",
    "bayesian_ci95_low_ej": "Bayesian TPES 95% CI Lower Bound (EJ)",
    "bayesian_ci95_high_ej": "Bayesian TPES 95% CI Upper Bound (EJ)",
    "informal_biomass_gap_ej": "Implied Unrecorded Biomass/Harmonization Gap (EJ)",
    "rel_uncertainty_pct": "Bayesian TPES Relative Uncertainty (%)",
    "ren_share": "Renewables share of primary energy (0-1)",
    "vre_share": "Wind + Solar share of electricity generation (0-1)",
    "fossil_idr": "Net fossil energy import dependency ratio (0-1)",
    "clean_access_score": "Electricity & clean cooking composite access (0-1)",
    "affordability_share": "Share of households below 10% energy budget burden",
    "mef_elec_g_kwh": "Hourly-adjusted marginal electricity emission factor (gCO2/kWh)",
    "saidi_est_hours": "Annual grid interruption duration (SAIDI, hours)",
    "cf_wind_mean": "ERA5 annual mean 100m wind capacity factor (0-1)",
    "cf_solar_mean": "ERA5 annual mean PV capacity factor (0-1)",
    "dunkelflaute_share": "ERA5 share of hours with wind & solar CF < 0.05",
    "log_gdp_pc": "Log GDP per capita (PPP, constant 2021 USD)",
    "log_tpes": "Log Bayesian posterior TPES (EJ)",
    "carbon_int": "Electricity carbon intensity (tCO2/MWh)",
    "co2_pc": "Territorial CO2 emissions per capita (tonnes)",
    "pm25_ugm3": "Population-weighted PM2.5 exposure (ug/m3)",
}

STATA_EXPORT_COLS = list(VARIABLE_LABELS.keys())


def prepare_stata_df(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    codes = sorted(out["iso3_code"].astype(str).unique())
    id_map = {iso: i + 1 for i, iso in enumerate(codes)}
    out["country_id"] = out["iso3_code"].map(id_map).astype("int32")
    out["year"] = out["year"].astype("int32")
    for int_col in ("is_sovereign_tier", "high_fossil_idr", "carbon_pricing_cohort", "carbon_pricing_active"):
        if int_col in out.columns:
            out[int_col] = out[int_col].fillna(0).astype("int32")
    out["log_gdp_pc"] = np.log(np.clip(out["wb_gdp_pc_ppp_2021"].fillna(14000.0), 300.0, 200000.0))
    out["log_tpes"] = np.log(np.clip(out["bayesian_post_ej"].fillna(0.01), 1e-4, 500.0))
    out["carbon_int"] = out["carbon_intensity_elec"].fillna(400.0) / 1000.0
    out["co2_pc"] = out["co2_per_capita"].fillna(out["consumption_co2_per_capita"]).fillna(3.0)
    out["pm25_ugm3"] = out["wb_pm25_ugm3"].fillna(20.0)

    keep = [c for c in STATA_EXPORT_COLS if c in out.columns]
    out = out[keep].copy()
    for str_col, max_len in [("iso3_code", 3), ("country_name", 64), ("region_group", 24), ("saidi_source", 32)]:
        if str_col in out.columns:
            out[str_col] = out[str_col].fillna("").astype(str).str.slice(0, max_len)
    return out.sort_values(["country_id", "year"]).reset_index(drop=True)


def write_dta_safe(df: pd.DataFrame, out_path: Path, file_label: str) -> None:
    labels = {k: v for k, v in VARIABLE_LABELS.items() if k in df.columns}
    try:
        pyreadstat.write_dta(df, str(out_path), column_labels=labels, file_label=file_label, version=118)
    except Exception:
        df.to_stata(str(out_path), write_index=False, version=118, variable_labels=labels)


def main() -> None:
    OUT_TABLES.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)

    df_raw = pd.read_parquet(MASTER_PARQUET)
    df_panel = prepare_stata_df(df_raw)
    write_dta_safe(df_panel, OUT_PANEL_DTA, "ExergiaLab Global Energy Security & Exergy Panel (2000-2024)")

    df_cs = (
        df_panel.sort_values("year")
        .groupby("iso3_code", as_index=False)
        .tail(1)
        .sort_values("de_esi", ascending=False)
        .reset_index(drop=True)
    )
    write_dta_safe(df_cs, OUT_CS_DTA, "ExergiaLab Global Databank Latest Cross-Section (2024)")

    # Sovereign-tier headline Top 15 (>=1M pop & >=80% observed)
    top15 = df_cs[df_cs["is_sovereign_tier"] == 1].head(15)[
        ["iso3_code", "country_name", "de_esi", "s_fossil", "s_mineral", "s_flex", "sj_esi", "bayesian_post_ej"]
    ].copy()
    top15.columns = ["ISO3", "Economy", "DE-ESI", "S_fos", "S_min", "S_flex", "SJ-ESI", "TPES (EJ)"]
    latex_str = top15.to_latex(
        index=False,
        float_format="%.3f",
        caption="ExergiaLab Sovereign-Tier Top 15 Economies (Population >= 1M and >= 80% Directly Observed Inputs)",
        label="tab:exergialab_summary",
    )
    OUT_TEX.write_text(latex_str, encoding="utf-8")
    print(f"Wrote Stata panel ({len(df_panel)} rows -> {OUT_PANEL_DTA}), cross-section ({len(df_cs)} rows), and sovereign summary {OUT_TEX}")


if __name__ == "__main__":
    main()
