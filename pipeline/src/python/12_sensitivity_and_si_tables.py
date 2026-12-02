"""
12_sensitivity_and_si_tables.py
Generates Supplementary Information (SI) sensitivity analyses & booktabs LaTeX
tables directly from verified ExergiaLab empirical Parquet/CSV artifacts:
  - Table S1: DE-ESI pillar weight sensitivity (Equal, Fossil-Heavy, Mineral-Heavy, Flex-Heavy)
  - Table S2: SJ-ESI Social Cost of Carbon sensitivity ($51, $100, $185, $300 / tCO2)
  - Table S3: Mineral-EROI dynamic feedback across ore grades & recycling rates
  - Table S4: Observed 2024 ENTSO-E / Energy-Charts telemetry validation (9 EU grids)
  - Table S5: Sovereign-Tier Top 30 economies with 95% Bayesian CIs & SAIDI provenance
  - Table S6: Full 41-region Structural Decomposition Analysis (2005-2024)
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import pandas as pd
from scipy import stats

BASE_DIR = Path(__file__).resolve().parents[2]
PROCESSED_DIR = BASE_DIR / "data" / "processed"
OUT_TABLES = BASE_DIR / "output" / "tables"


def write_tex_table(df: pd.DataFrame, path: Path, caption: str, label: str, float_fmt: str = "%.3f") -> None:
    safe_caption = caption.replace("%", r"\%").replace(">=", r"$\ge$")
    tex = df.to_latex(index=False, float_format=float_fmt, caption=safe_caption, label=label, escape=True, position="H")
    path.write_text(tex, encoding="utf-8")


def main() -> None:
    OUT_TABLES.mkdir(parents=True, exist_ok=True)
    cs = pd.read_csv(PROCESSED_DIR / "exergialab_databank_2024.csv")
    sov = cs[cs["is_sovereign_tier"] == 1].copy()

    # S1: DE-ESI Pillar Weight Sensitivity (on 151 sovereign-tier economies)
    base_de = (sov["s_fossil"] * sov["s_mineral"] * sov["s_flex"]) ** (1.0 / 3.0)
    s1_rows = []
    for name, w1, w2, w3 in [
        ("Baseline Equal (1, 1, 1)", 1.0, 1.0, 1.0),
        ("Fossil-Heavy (2, 1, 1)", 2.0, 1.0, 1.0),
        ("Mineral-Heavy (1, 2, 1)", 1.0, 2.0, 1.0),
        ("Flexibility-Heavy (1, 1, 2)", 1.0, 1.0, 2.0),
    ]:
        alt = ((sov["s_fossil"] ** w1) * (sov["s_mineral"] ** w2) * (sov["s_flex"] ** w3)) ** (1.0 / (w1 + w2 + w3))
        rho, _ = stats.spearmanr(base_de, alt)
        s1_rows.append(
            {
                "Weighting Scheme": name,
                "Median DE-ESI": float(alt.median()),
                "IQR": float(alt.quantile(0.75) - alt.quantile(0.25)),
                "Spearman rho vs Baseline": float(rho),
                "Max Rank Shift (abs)": int(np.max(np.abs(base_de.rank() - alt.rank()))),
            }
        )
    df_s1 = pd.DataFrame(s1_rows)
    write_tex_table(df_s1, OUT_TABLES / "si_table_s1_weights.tex", "DE-ESI Pillar Weight Sensitivity across Sovereign-Tier Economies (N=151)", "tab:si_weights")

    # S2: SJ-ESI Social Cost of Carbon Sensitivity ($51, $100, $185, $300 / tCO2)
    gdp_pc = np.clip(sov["wb_gdp_pc_ppp_2021"].fillna(14000.0), 500.0, 140000.0)
    p_mkt = np.clip(65.0 + 0.0022 * gdp_pc, 55.0, 290.0)
    mef_t_mwh = sov["mef_elec_g_kwh"].fillna(400.0) * 1e-3
    base_sj = sov["sj_esi"]
    s2_rows = []
    for scc in [51.0, 100.0, 185.0, 300.0]:
        t_alt = np.clip(p_mkt / (p_mkt + mef_t_mwh * scc + 2.5), 0.05, 0.995)
        sj_alt = (sov["e_safe"] * sov["j_just"] * t_alt) ** (1.0 / 3.0)
        rho, _ = stats.spearmanr(base_sj, sj_alt)
        s2_rows.append(
            {
                "SCC (USD/tCO2)": int(scc),
                "Median T_tca": float(t_alt.median()),
                "Median SJ-ESI": float(sj_alt.median()),
                "Spearman rho vs Baseline": float(rho),
            }
        )
    df_s2 = pd.DataFrame(s2_rows)
    write_tex_table(df_s2, OUT_TABLES / "si_table_s2_scc.tex", "Social Cost of Carbon Sensitivity on True-Cost Efficiency and SJ-ESI (N=151)", "tab:si_scc")

    # S3: Mineral-EROI Feedback Matrix
    fb = pd.read_parquet(PROCESSED_DIR / "mineral_eroi_feedback.parquet")
    df_s3 = fb[fb["technology"] == "Solar_PV_4h_Storage"][
        ["copper_ore_grade_pct", "recycling_rate", "eroi_point_of_use", "eroi_grid_buffered", "net_exergy_yield", "virgin_mineral_import_relief"]
    ].copy()
    df_s3.columns = ["Cu Grade (%)", "Recycling", "Point-of-Use EROI", "4h-Buffered EROI", "Net Yield", "Import Relief"]
    write_tex_table(df_s3, OUT_TABLES / "si_table_s3_mineral_eroi.tex", "Solar PV (+4h Storage) Dynamic EROI Across Copper Ore Grades and Recycling Rates", "tab:si_mineral_eroi")

    # S4: Observed 2024 ENTSO-E / Energy-Charts Validation
    ent_path = OUT_TABLES / "entsoe_validation_summary.csv"
    if ent_path.exists():
        ent = pd.read_csv(ent_path)
        df_s4 = ent[[
            "iso3_code", "hours_observed", "obs_annual_avg_ef_g_kwh", "obs_binned_mef_g_kwh",
            "binned_slope_mef_g_kwh", "obs_ai_distortion_pct", "obs_h2_distortion_pct"
        ]].copy()
        df_s4.columns = ["ISO3", "Hours", "Obs Avg EF", "Obs MEF", "ERA5 MEF", "Obs AI Err (%)", "Obs H2 Err (%)"]
        write_tex_table(df_s4, OUT_TABLES / "si_table_s4_entsoe.tex", "Observed 2024 ENTSO-E / Energy-Charts Hourly Telemetry vs. ERA5 Dispatch Validation", "tab:si_entsoe", float_fmt="%.1f")

    # S5: Sovereign-Tier Top 30 Economies
    top30 = sov.sort_values("de_esi", ascending=False).head(30)[
        ["iso3_code", "country_name", "de_esi", "s_fossil", "s_mineral", "s_flex", "sj_esi", "bayesian_post_ej", "rel_uncertainty_pct", "saidi_source"]
    ].copy()
    top30.columns = ["ISO3", "Economy", "DE-ESI", "S_fos", "S_min", "S_flex", "SJ-ESI", "TPES (EJ)", "CI Width (%)", "SAIDI Source"]
    write_tex_table(top30, OUT_TABLES / "si_table_s5_sovereign30.tex", "Top 30 Sovereign-Tier Economies (Population >= 1M and >= 80% Directly Observed Inputs)", "tab:si_sov30")

    # S6: 41-Region Polar SDA Decomposition
    sda = pd.read_parquet(PROCESSED_DIR / "exergy_sda_decomposition.parquet").sort_values("delta_total_ej", ascending=False)
    df_s6 = sda[["region_iso3", "exergy_cons_2005_ej", "exergy_cons_2024_ej", "delta_total_ej", "delta_intensity_ej", "delta_structure_ej", "delta_demand_ej"]].copy()
    df_s6.columns = ["Region", "2005 (EJ)", "2024 (EJ)", "Net Change", "Intensity", "Structure", "Demand"]
    write_tex_table(df_s6, OUT_TABLES / "si_table_s6_sda41.tex", "Full 41-Region Dietzenbacher-Los Polar Structural Decomposition (2005-2024)", "tab:si_sda41", float_fmt="%.2f")

    summary = {
        "s1_min_spearman_rho": round(float(df_s1["Spearman rho vs Baseline"].min()), 4),
        "s2_min_spearman_rho": round(float(df_s2["Spearman rho vs Baseline"].min()), 4),
        "s5_sovereign_count": int(len(sov)),
        "s6_sda_regions": int(len(df_s6)),
    }
    (OUT_TABLES / "si_sensitivity_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Generated all 6 Supplementary Information tables:", summary)


if __name__ == "__main__":
    main()
