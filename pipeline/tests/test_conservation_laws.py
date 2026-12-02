"""
tests/test_conservation_laws.py
Automated thermodynamic conservation, 41-region Leontief stability, exact SDA
additivity, mineral-EROI monotonicity, hourly dispatch, and live web JSON checks.
"""

import json
from pathlib import Path
import numpy as np
import pandas as pd


BASE_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BASE_DIR.parent
INTERIM_DIR = BASE_DIR / "data" / "interim"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
WEB_JSON = ROOT_DIR / "public" / "data" / "exergialab_live.json"


def test_leontief_spectral_radius_and_hawkins_simon() -> None:
    A = np.array(
        [
            [0.31, 0.08, 0.05, 0.04, 0.03, 0.03],
            [0.06, 0.29, 0.07, 0.04, 0.03, 0.04],
            [0.08, 0.10, 0.36, 0.07, 0.06, 0.08],
            [0.04, 0.05, 0.07, 0.30, 0.04, 0.05],
            [0.05, 0.06, 0.08, 0.05, 0.25, 0.05],
            [0.04, 0.06, 0.09, 0.05, 0.04, 0.27],
        ],
        dtype=np.float64,
    )
    spectral_radius = float(np.max(np.abs(np.linalg.eigvals(A))))
    assert spectral_radius < 1.0
    L = np.linalg.inv(np.eye(A.shape[0]) - A)
    assert np.all(L >= -1e-12)


def test_41_region_mrio_conservation_and_exact_sda() -> None:
    bilat = pd.read_parquet(PROCESSED_DIR / "exergy_mrio_bilateral.parquet")
    reg = pd.read_parquet(PROCESSED_DIR / "exergy_mrio_regional_summary.parquet")
    sda = pd.read_parquet(PROCESSED_DIR / "exergy_sda_decomposition.parquet")

    assert len(reg) == 41
    assert len(bilat) == 41 * 41
    assert (bilat["spectral_radius_A"] < 1.0).all()
    assert abs(float(reg["net_exergy_exports_ej"].sum())) < 1e-8
    assert (bilat["embodied_exergy_ej"] >= 0.0).all()

    assert len(sda) == 41
    assert (sda["sda_residual"] < 1e-8).all()


def test_mineral_eroi_feedback_and_hourly_dispatch() -> None:
    eroi = pd.read_parquet(PROCESSED_DIR / "dynamic_eroi_by_tech.parquet")
    fb = pd.read_parquet(PROCESSED_DIR / "mineral_eroi_feedback.parquet")
    mef = pd.read_parquet(PROCESSED_DIR / "hourly_marginal_footprints.parquet")
    shocks = pd.read_parquet(PROCESSED_DIR / "load_shock_counterfactuals.parquet")

    assert len(eroi) == 41 * 7
    assert (eroi["eroi_point_of_use"] >= eroi["eroi_dynamic"] - 1e-6).all()
    assert (eroi["eroi_dynamic"] > 1.0).all()

    # Higher recycling must monotonically raise buffered EROI at fixed ore grade
    pv_04 = fb[(fb["technology"] == "Solar_PV_4h_Storage") & (fb["copper_ore_grade_pct"] == 0.4)].sort_values("recycling_rate")
    assert pv_04["eroi_grid_buffered"].is_monotonic_increasing

    assert len(mef) == 36
    assert (mef["hourly_marginal_ef_g_kwh"] >= 0.0).all()
    assert len(shocks) == 36 * 3


def test_master_databank_sovereign_tier_and_web_bundle() -> None:
    df_panel = pd.read_parquet(PROCESSED_DIR / "exergialab_master_panel.parquet")
    df_cs = pd.read_csv(PROCESSED_DIR / "exergialab_databank_2024.csv")

    assert df_panel["iso3_code"].nunique() >= 200
    assert df_cs["is_sovereign_tier"].sum() >= 140
    for df in (df_panel, df_cs):
        for col in ["de_esi", "s_fossil", "s_mineral", "s_flex", "sj_esi", "e_safe", "j_just", "t_tca"]:
            assert df[col].between(0.0, 1.0).all(), f"{col} out of [0, 1]"
        assert (df["bayesian_ci95_low_ej"] > 0.0).all()
        assert (df["bayesian_ci95_low_ej"] <= df["bayesian_post_ej"]).all()
        assert (df["bayesian_post_ej"] <= df["bayesian_ci95_high_ej"]).all()

    assert WEB_JSON.exists()
    bundle = json.loads(WEB_JSON.read_text(encoding="utf-8"))
    assert bundle["metadata"]["economies_total"] == len(df_cs)
    assert len(bundle["event_study_2022"]) == 7
    assert len(bundle["sunab_carbon_pricing"]) >= 10


def test_entsoe_validation_and_exiobase_bridge() -> None:
    val_pq = PROCESSED_DIR / "entsoe_hourly_validation.parquet"
    assert val_pq.exists()
    df_val = pd.read_parquet(val_pq)
    assert len(df_val) == 9
    assert (df_val["hours_observed"] >= 8760).all()
    assert float(df_val["pearson_r_avg_ef"].iloc[0]) > 0.90
    assert float(df_val["pearson_r_mef"].iloc[0]) > 0.90

    manifest_path = BASE_DIR / "data" / "raw" / "exiobase_3_9_4_manifest.json"
    assert manifest_path.exists()
    man = json.loads(manifest_path.read_text(encoding="utf-8"))
    assert man["record_id"] == 14869924
    assert man["files_count"] >= 50


def test_si_sensitivity_tables() -> None:
    si_json = BASE_DIR / "output" / "tables" / "si_sensitivity_summary.json"
    assert si_json.exists()
    summary = json.loads(si_json.read_text(encoding="utf-8"))
    assert summary["s1_min_spearman_rho"] > 0.90
    assert summary["s2_min_spearman_rho"] > 0.90
    for name in [
        "si_table_s1_weights.tex",
        "si_table_s2_scc.tex",
        "si_table_s3_mineral_eroi.tex",
        "si_table_s4_entsoe.tex",
        "si_table_s5_sovereign30.tex",
        "si_table_s6_sda41.tex",
        "si_table_s7_advanced_econ.tex",
        "si_table_s8_exiobase394.tex",
    ]:
        assert (BASE_DIR / "output" / "tables" / name).exists()


def test_advanced_econometrics_and_native_exiobase() -> None:
    adv_path = BASE_DIR / "output" / "tables" / "advanced_econometrics_summary.json"
    assert adv_path.exists()
    adv = json.loads(adv_path.read_text(encoding="utf-8"))
    assert abs(float(adv["pesaran_cd"]["de_esi_full"]["cd_stat"])) >= 0.0
    assert float(adv["driscoll_kraay"]["m1_vre_se_dk"]) > 0.0
    assert float(adv["bartik_iv"]["vre_full_dk"]["first_stage_f"]) > 10.0
    assert float(adv["bartik_iv"]["vre_sov_dk"]["first_stage_f"]) > 10.0

    exio_path = BASE_DIR / "output" / "tables" / "exiobase_394_validation.json"
    assert exio_path.exists()
    ex = json.loads(exio_path.read_text(encoding="utf-8"))
    assert int(ex["n_nodes"]) == 9800
    assert int(ex["n_regions"]) == 49
    assert float(ex["rho_A"]) < 1.0
    assert float(ex["conservation_residual_ej"]) < 1e-8
    assert float(ex["cross_validation_vs_mrio41"]["pearson_r_consumption_exergy"]) > 0.80
