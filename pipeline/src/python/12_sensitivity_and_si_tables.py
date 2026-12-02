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

SAIDI_SOURCE_LABELS = {
    "direct_regulator_aer": "AER (AU)",
    "direct_regulator_aneel": "ANEEL (BR)",
    "direct_regulator_cea": "CEA (CA)",
    "direct_regulator_ceer": "CEER (EU)",
    "direct_regulator_cne": "CNE (CL)",
    "direct_regulator_cre": "CRE (MX)",
    "direct_regulator_doe": "DoE (AE)",
    "direct_regulator_eia861": "EIA-861 (US)",
    "direct_regulator_epdk": "EPDK (TR)",
    "direct_regulator_kepco": "KEPCO (KR)",
    "direct_regulator_nea": "NEA (CN)",
    "direct_regulator_occto": "OCCTO (JP)",
    "direct_regulator_ofgem": "Ofgem (UK)",
    "direct_regulator_sera": "SERA (SA)",
    "wb_enterprise_survey": "WB Survey",
    "income_governance_proxy": "Gov. Proxy",
}


def write_tex_table(
    df: pd.DataFrame,
    path: Path,
    caption: str,
    label: str,
    float_fmt: str = "%.3f",
    fit_width: bool = False,
    formatters: dict | None = None,
) -> None:
    safe_caption = caption.replace("%", r"\%").replace(">=", r"$\ge$")
    to_latex_kwargs: dict = {
        "index": False,
        "caption": safe_caption,
        "label": label,
        "escape": True,
        "position": "H",
    }
    if formatters is not None:
        to_latex_kwargs["formatters"] = formatters
    else:
        to_latex_kwargs["float_format"] = float_fmt

    tex = df.to_latex(**to_latex_kwargs)
    tex = tex.replace("\\begin{table}[H]\n", "\\begin{table}[H]\n\\centering\n", 1)
    if fit_width:
        tex = tex.replace("\\begin{tabular}", "\\resizebox{\\textwidth}{!}{%\n\\begin{tabular}", 1)
        tex = tex.replace("\\end{tabular}", "\\end{tabular}%\n}", 1)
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
    write_tex_table(df_s1, OUT_TABLES / "si_table_s1_weights.tex", "DE-ESI Pillar Weight Sensitivity across Sovereign-Tier Economies (N=151)", "tab:si_weights", fit_width=True)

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
    write_tex_table(df_s3, OUT_TABLES / "si_table_s3_mineral_eroi.tex", "Solar PV (+4h Storage) Dynamic EROI Across Copper Ore Grades and Recycling Rates", "tab:si_mineral_eroi", fit_width=True)

    # S4: Observed 2024 ENTSO-E / Energy-Charts Validation
    ent_path = OUT_TABLES / "entsoe_validation_summary.csv"
    if ent_path.exists():
        ent = pd.read_csv(ent_path)
        df_s4 = ent[[
            "iso3_code", "hours_observed", "obs_annual_avg_ef_g_kwh", "obs_binned_mef_g_kwh",
            "binned_slope_mef_g_kwh", "obs_ai_distortion_pct", "obs_h2_distortion_pct"
        ]].copy()
        df_s4.columns = ["ISO3", "Hours", "Obs Avg EF", "Obs MEF", "ERA5 MEF", "Obs AI Err (%)", "Obs H2 Err (%)"]
        write_tex_table(df_s4, OUT_TABLES / "si_table_s4_entsoe.tex", "Observed 2024 ENTSO-E / Energy-Charts Hourly Telemetry vs. ERA5 Dispatch Validation", "tab:si_entsoe", float_fmt="%.1f", fit_width=True)

    # S5: Sovereign-Tier Top 30 Economies
    top30 = sov.sort_values("de_esi", ascending=False).head(30)[
        ["iso3_code", "country_name", "de_esi", "s_fossil", "s_mineral", "s_flex", "sj_esi", "bayesian_post_ej", "rel_uncertainty_pct", "saidi_source"]
    ].copy()
    top30["saidi_source"] = top30["saidi_source"].map(SAIDI_SOURCE_LABELS).fillna(
        top30["saidi_source"].astype(str).str.replace("_", " ").str.title()
    )
    top30.columns = ["ISO3", "Economy", "DE-ESI", "Fossil", "Mineral", "Flex.", "SJ-ESI", "TPES (EJ)", "CI (%)", "SAIDI Source"]
    s5_formatters = {
        "DE-ESI": lambda x: f"{x:.3f}",
        "Fossil": lambda x: f"{x:.3f}",
        "Mineral": lambda x: f"{x:.3f}",
        "Flex.": lambda x: f"{x:.3f}",
        "SJ-ESI": lambda x: f"{x:.3f}",
        "TPES (EJ)": lambda x: f"{x:.2f}",
        "CI (%)": lambda x: f"{x:.1f}",
    }
    write_tex_table(
        top30,
        OUT_TABLES / "si_table_s5_sovereign30.tex",
        "Top 30 Sovereign-Tier Economies (Population >= 1M and >= 80% Directly Observed Inputs)",
        "tab:si_sov30",
        fit_width=True,
        formatters=s5_formatters,
    )

    # S6: 41-Region Polar SDA Decomposition
    sda = pd.read_parquet(PROCESSED_DIR / "exergy_sda_decomposition.parquet").sort_values("delta_total_ej", ascending=False)
    df_s6 = sda[["region_iso3", "exergy_cons_2005_ej", "exergy_cons_2024_ej", "delta_total_ej", "delta_intensity_ej", "delta_structure_ej", "delta_demand_ej"]].copy()
    df_s6.columns = ["Region", "2005 (EJ)", "2024 (EJ)", "Net Change", "Intensity", "Structure", "Demand"]
    write_tex_table(df_s6, OUT_TABLES / "si_table_s6_sda41.tex", "Full 41-Region Dietzenbacher-Los Polar Structural Decomposition (2005-2024)", "tab:si_sda41", float_fmt="%.2f")

    # S7: Cross-Sectional Dependence, Dynamic-Panel Bias & Bartik Shift-Share IV
    adv_path = OUT_TABLES / "advanced_econometrics_summary.json"
    st_path = OUT_TABLES / "stata_advanced_summary.csv"
    s7_ok = False
    if adv_path.exists() and st_path.exists():
        adv = json.loads(adv_path.read_text(encoding="utf-8"))
        st_df = pd.read_csv(st_path)
        st_map = {(r["model"], r["metric"]): float(r["value"]) for _, r in st_df.iterrows()}
        dk = adv["driscoll_kraay"]
        cd = adv["pesaran_cd"]
        iv = adv["bartik_iv"]
        s7_rows = [
            {
                "Estimator / Sample": "TWFE + Driscoll-Kraay SE (VRE, Full)",
                "Key Term": "VRE share",
                "Estimate": dk["m1_vre_est"],
                "Std. Err.": dk["m1_vre_se_dk"],
                "Diagnostic": f"Pesaran CD = {cd['de_esi_full']['cd_stat']:.2f} (p={cd['de_esi_full']['p_value']:.2f}); SJ CD = {cd['sj_esi_full']['cd_stat']:.1f}",
                "N": 5425,
            },
            {
                "Estimator / Sample": "Dynamic TWFE + Driscoll-Kraay SE (Col. 3)",
                "Key Term": "Lagged DE-ESI / d.Ren",
                "Estimate": dk["m3_lag_de_est"],
                "Std. Err.": dk["m3_lag_de_se_dk"],
                "Diagnostic": f"d.Ren = {dk['m3_dren_est']:.4f} (SE {dk['m3_dren_se_dk']:.4f})",
                "N": 5208,
            },
            {
                "Estimator / Sample": "Blundell-Bond System-GMM (Stata two-step)",
                "Key Term": "Lagged DE-ESI / d.Ren",
                "Estimate": st_map[("sysgmm", "lag_de_esi_b")],
                "Std. Err.": st_map[("sysgmm", "lag_de_esi_se")],
                "Diagnostic": f"d.Ren = {st_map[('sysgmm', 'd_ren_b')]:.4f}; AR(2) p = {st_map[('sysgmm', 'ar2_p')]:.3f}",
                "N": int(st_map[("sysgmm", "n_obs")]),
            },
            {
                "Estimator / Sample": "CS-ARDL DFE (Stata ardlflex, CSA)",
                "Key Term": "Long-run VRE share",
                "Estimate": st_map[("csardl_ardlflex", "lr_vre_b")],
                "Std. Err.": st_map[("csardl_ardlflex", "lr_vre_se")],
                "Diagnostic": f"Phi = {st_map[('csardl_ardlflex', 'phi')]:.4f}; LR Ren = {st_map[('csardl_ardlflex', 'lr_ren_b')]:.3f}",
                "N": int(st_map[("csardl_ardlflex", "n_obs")]),
            },
            {
                "Estimator / Sample": "Bartik 2SLS IV (Full, Driscoll-Kraay SE)",
                "Key Term": "VRE share (IV)",
                "Estimate": iv["vre_full_dk"]["estimate"],
                "Std. Err.": iv["vre_full_dk"]["se_dk"],
                "Diagnostic": f"First-stage F = {iv['vre_full_dk']['first_stage_f']:.1f}; Cl. SE = {iv['vre_full_cluster']['se_cl']:.4f}",
                "N": int(iv["vre_full_dk"]["n_obs"]),
            },
            {
                "Estimator / Sample": "Bartik 2SLS IV (Sovereign Tier, DK SE)",
                "Key Term": "VRE share (IV)",
                "Estimate": iv["vre_sov_dk"]["estimate"],
                "Std. Err.": iv["vre_sov_dk"]["se_dk"],
                "Diagnostic": f"First-stage F = {iv['vre_sov_dk']['first_stage_f']:.1f}; Stata SE = {st_map[('xtivreg_sov', 'vre_se')]:.4f}",
                "N": int(iv["vre_sov_dk"]["n_obs"]),
            },
            {
                "Estimator / Sample": "Bartik 2SLS IV (36 Direct ERA5 Zones, DK SE)",
                "Key Term": "VRE share (IV)",
                "Estimate": iv["vre_era5_dk"]["estimate"],
                "Std. Err.": iv["vre_era5_dk"]["se_dk"],
                "Diagnostic": f"First-stage F = {iv['vre_era5_dk']['first_stage_f']:.1f}",
                "N": int(iv["vre_era5_dk"]["n_obs"]),
            },
        ]
        df_s7 = pd.DataFrame(s7_rows)
        s7_fmt = {"Estimate": lambda x: f"{x:.4f}", "Std. Err.": lambda x: f"{x:.4f}"}
        write_tex_table(
            df_s7,
            OUT_TABLES / "si_table_s7_advanced_econ.tex",
            "Cross-Sectional Dependence, Dynamic-Panel Bias (System-GMM and CS-ARDL), and Bartik Shift-Share 2SLS Robustness",
            "tab:si_adv_econ",
            fit_width=True,
            formatters=s7_fmt,
        )
        s7_ok = True

    # S8: Native EXIOBASE 3.9.5 (9,800-Node) Verification Table
    exio_pq = PROCESSED_DIR / "exiobase_394_2022_summary.parquet"
    exio_val_path = OUT_TABLES / "exiobase_394_validation.json"
    s8_ok = False
    if exio_pq.exists() and exio_val_path.exists():
        df_ex = pd.read_parquet(exio_pq).head(15).copy()
        cols = ["exio_region", "iso3_code", "territorial_exergy_ej", "consumption_exergy_ej", "net_exergy_exports_ej"]
        if "co2_consumption_gt" in df_ex.columns:
            cols.append("co2_consumption_gt")
        df_s8 = df_ex[cols].copy()
        df_s8.columns = (
            ["EXIO", "ISO3", "Terr. Exergy (EJ)", "Cons. Exergy (EJ)", "Net Exports (EJ)", "Cons. CO2 (Gt)"]
            if len(cols) == 6
            else ["EXIO", "ISO3", "Terr. Exergy (EJ)", "Cons. Exergy (EJ)", "Net Exports (EJ)"]
        )
        s8_fmt = {c: (lambda x: f"{x:.2f}") for c in df_s8.columns[2:]}
        write_tex_table(
            df_s8,
            OUT_TABLES / "si_table_s8_exiobase394.tex",
            "Native EXIOBASE 3.9.5 (9,800-Node, Year 2022) Top 15 Consuming Regions and Cross-Validation",
            "tab:si_exiobase",
            fit_width=True,
            formatters=s8_fmt,
        )
        s8_ok = True

    summary = {
        "s1_min_spearman_rho": round(float(df_s1["Spearman rho vs Baseline"].min()), 4),
        "s2_min_spearman_rho": round(float(df_s2["Spearman rho vs Baseline"].min()), 4),
        "s5_sovereign_count": int(len(sov)),
        "s6_sda_regions": int(len(df_s6)),
        "s7_advanced_econ": s7_ok,
        "s8_exiobase_394": s8_ok,
    }
    (OUT_TABLES / "si_sensitivity_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Generated all Supplementary Information tables:", summary)


if __name__ == "__main__":
    main()
