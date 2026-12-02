"""
04_compute_indices.py
Vectorized DE-ESI and SJ-ESI calculation engine across all ISO-3166-1
economies (2000-2024) integrating:
  - Direct regulator/survey SAIDI & HBS affordability benchmarks with provenance flags
  - Hourly merit-order marginal electricity emission factors (from 02b_hourly_marginal_dispatch.py)
  - Mineral recycling credit & ore-grade feedback parameter
  - Referee-proofing flags (`is_sovereign_tier`, `high_fossil_idr`, `carbon_pricing_cohort`)

Outputs:
  data/interim/indices_panel_raw.parquet
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd
import polars as pl
import yaml

BASE_DIR = Path(__file__).resolve().parents[2]
INTERIM_DIR = BASE_DIR / "data" / "interim"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
PARAMS_PATH = BASE_DIR / "config" / "params.yaml"

# Documented first year of binding national/regional carbon pricing (ETS or carbon tax)
CARBON_PRICING_COHORTS = {
    # EU ETS Phase I (2005) + EEA
    "AUT": 2005, "BEL": 2005, "BGR": 2007, "HRV": 2013, "CYP": 2005, "CZE": 2005,
    "DNK": 2005, "EST": 2005, "FIN": 2005, "FRA": 2005, "DEU": 2005, "GRC": 2005,
    "HUN": 2005, "IRL": 2005, "ITA": 2005, "LVA": 2005, "LTU": 2005, "LUX": 2005,
    "MLT": 2005, "NLD": 2005, "POL": 2005, "PRT": 2005, "ROU": 2007, "SVK": 2005,
    "SVN": 2005, "ESP": 2005, "SWE": 2005, "NOR": 2008, "ISL": 2008, "CHE": 2008,
    # Major non-EU cohorts
    "NZL": 2008, "JPN": 2012, "GBR": 2013, "MEX": 2014, "KOR": 2015,
    "CHL": 2017, "COL": 2017, "ARG": 2018, "CAN": 2019, "ZAF": 2019,
    "SGP": 2019, "CHN": 2021, "IDN": 2023,
}


def load_params() -> dict:
    if PARAMS_PATH.exists():
        return yaml.safe_load(PARAMS_PATH.read_text(encoding="utf-8"))
    return {}


def compute_bilateral_hhi_exposure(trade_df: pd.DataFrame) -> pd.DataFrame:
    if trade_df.empty:
        return pd.DataFrame(columns=["iso3_code", "fos_hhi_risk", "min_hhi_risk", "comtrade_direct_match"])

    grp = (
        trade_df.groupby(["importer_iso3", "category", "exporter_iso3"], as_index=False)
        .agg(
            flow=("trade_value_musd", "sum"),
            risk=("combined_risk", "mean"),
            has_live=("data_source", lambda s: int((s == "un_comtrade_live").any())),
        )
    )
    tot = grp.groupby(["importer_iso3", "category"], as_index=False)["flow"].sum().rename(columns={"flow": "tot_flow"})
    grp = grp.merge(tot, on=["importer_iso3", "category"], how="left")
    grp["share"] = grp["flow"] / np.maximum(grp["tot_flow"], 1e-6)
    grp["term"] = (grp["share"] ** 2) * (1.0 + grp["risk"].clip(0.0, 1.0))

    agg = grp.groupby(["importer_iso3", "category"], as_index=False).agg(
        hhi_risk=("term", "sum"),
        has_live=("has_live", "max"),
    )
    piv = agg.pivot(index="importer_iso3", columns="category", values="hhi_risk").reset_index()
    live_flag = agg.groupby("importer_iso3", as_index=False)["has_live"].max().rename(columns={"has_live": "comtrade_direct_match"})
    piv = piv.merge(live_flag, on="importer_iso3", how="left")
    piv = piv.rename(columns={"importer_iso3": "iso3_code", "fossil": "fos_hhi_risk", "mineral": "min_hhi_risk"})
    for col in ("fos_hhi_risk", "min_hhi_risk"):
        if col not in piv.columns:
            piv[col] = np.nan
    return piv


def main() -> None:
    params = load_params()
    de_w = params["de_esi"]["weights"]
    lam = float(params["de_esi"]["flexibility"]["lambda_flex"])
    kap = float(params["de_esi"]["flexibility"]["kappa_saidi"])

    sj_w = params["sj_esi"]["weights"]
    alpha = float(params["sj_esi"]["alpha_overshoot"])
    mu = float(params["sj_esi"]["mu_access"])
    pb = params["sj_esi"]["planetary_boundaries"]
    sp_cfg = params["sj_esi"]["shadow_prices"]

    mf_cfg = params.get("mineral_feedback", {})
    rec_rate = float(mf_cfg.get("recycling_rate", 0.20))
    rec_max_credit = float(mf_cfg.get("recycling_max_credit", 0.65))
    sov_cfg = params.get("sovereign_tier", {})
    min_pop = float(sov_cfg.get("min_population", 1_000_000))
    min_obs_share = float(sov_cfg.get("min_observed_share", 0.80))

    panel = pd.read_parquet(INTERIM_DIR / "panel_energy_macro.parquet")
    trade_df = pd.read_parquet(INTERIM_DIR / "bilateral_trade_chokepoints.parquet")
    era5_path = INTERIM_DIR / "era5_subnational_cf_annual.parquet"
    era5 = pd.read_parquet(era5_path) if era5_path.exists() else pd.DataFrame()
    mef_path = PROCESSED_DIR / "hourly_marginal_footprints.parquet"
    mef_df = pd.read_parquet(mef_path) if mef_path.exists() else pd.DataFrame()

    # Observation completeness per country-year before carry-forward
    obs_cols = [
        "tpes_owid_ej",
        "electricity_generation",
        "co2_per_capita",
        "wb_elec_access_pct",
        "wb_gdp_pc_ppp_2021",
        "wgi_political_stability",
    ]
    present_obs_cols = [c for c in obs_cols if c in panel.columns]
    panel["observed_indicator_share"] = panel[present_obs_cols].notna().mean(axis=1)

    panel = panel.sort_values(["iso3_code", "year"]).reset_index(drop=True)
    carry_cols = [
        "wb_elec_access_pct",
        "wb_clean_cooking_pct",
        "wb_net_energy_imports_pct",
        "wb_gdp_pc_ppp_2021",
        "wb_gni_pc_usd",
        "wb_pm25_ugm3",
        "wb_water_stress_pct",
        "wgi_political_stability",
        "wb_urban_pop_pct",
        "carbon_intensity_elec",
        "co2_per_capita",
        "consumption_co2_per_capita",
        "fossil_share_energy",
        "renewables_share_energy",
        "nuclear_share_energy",
        "coal_share_energy",
        "gas_share_energy",
        "oil_share_energy",
        "electricity_generation",
        "hydro_electricity",
        "nuclear_electricity",
        "wind_electricity",
        "solar_electricity",
        "biofuel_electricity",
        "fossil_electricity",
        "net_elec_imports",
    ]
    for col in carry_cols:
        if col in panel.columns:
            panel[col] = panel.groupby("iso3_code")[col].ffill().bfill()

    hhi_df = compute_bilateral_hhi_exposure(trade_df)
    panel = panel.merge(hhi_df, on="iso3_code", how="left")
    panel["comtrade_direct_match"] = panel["comtrade_direct_match"].fillna(0).astype(int)

    if not era5.empty:
        era5_iso = era5.groupby("iso3_code", as_index=False)[["cf_wind_mean", "cf_solar_mean", "dunkelflaute_share"]].mean()
        era5_iso["era5_direct_match"] = 1
        panel = panel.merge(era5_iso, on="iso3_code", how="left")
    else:
        panel["cf_wind_mean"] = np.nan
        panel["cf_solar_mean"] = np.nan
        panel["dunkelflaute_share"] = np.nan
        panel["era5_direct_match"] = 0

    if not mef_df.empty:
        panel = panel.merge(
            mef_df[["iso3_code", "hourly_marginal_ef_g_kwh", "marginal_premium_pct"]],
            on="iso3_code",
            how="left",
        )
    else:
        panel["hourly_marginal_ef_g_kwh"] = np.nan
        panel["marginal_premium_pct"] = np.nan

    panel["era5_direct_match"] = panel["era5_direct_match"].fillna(0).astype(int)
    reg_era5 = panel.groupby("region_group")[["cf_wind_mean", "cf_solar_mean", "dunkelflaute_share"]].transform("median")
    panel["cf_wind_mean"] = panel["cf_wind_mean"].fillna(reg_era5["cf_wind_mean"]).fillna(0.20)
    panel["cf_solar_mean"] = panel["cf_solar_mean"].fillna(reg_era5["cf_solar_mean"]).fillna(0.15)
    panel["dunkelflaute_share"] = panel["dunkelflaute_share"].fillna(reg_era5["dunkelflaute_share"]).fillna(0.18)

    # DE-ESI Pillar 1: Legacy Fossil Security
    net_imp_pct = panel["wb_net_energy_imports_pct"].fillna(panel.groupby("region_group")["wb_net_energy_imports_pct"].transform("median")).fillna(25.0)
    fossil_idr = np.clip(net_imp_pct / 100.0, 0.0, 1.0)
    fossil_share_tpes = np.clip(panel["fossil_share_energy"].fillna(68.0) / 100.0, 0.05, 1.0)
    wgi_pv = panel["wgi_political_stability"].fillna(0.0)
    inst_risk = np.clip((2.5 - wgi_pv) / 5.0, 0.05, 0.85)
    fos_hhi = panel["fos_hhi_risk"].fillna(panel.groupby("region_group")["fos_hhi_risk"].transform("median")).fillna(0.45)

    r_fossil = fossil_idr * fossil_share_tpes * (0.65 * fos_hhi + 0.35 * (1.0 + inst_risk) * 0.5)
    s_fossil = np.clip(np.exp(-1.15 * r_fossil), 0.05, 0.995)

    # DE-ESI Pillar 2: Clean-Tech & Critical Mineral Security (with closed-loop recycling relief)
    ren_share = np.clip(panel["renewables_share_energy"].fillna(12.0) / 100.0, 0.01, 1.0)
    elec_gen = panel["electricity_generation"].fillna(0.0)
    vre_share = np.clip(
        (panel["wind_electricity"].fillna(0.0) + panel["solar_electricity"].fillna(0.0)) / np.maximum(elec_gen, 1e-3),
        0.0,
        1.0,
    )
    mineral_producer_relief = np.where(
        panel["iso3_code"].isin(["CHN", "AUS", "CHL", "PER", "COD", "IDN", "BRA", "ZAF", "CAN", "NOR"]),
        0.52,
        1.0,
    )
    min_hhi = panel["min_hhi_risk"].fillna(panel.groupby("region_group")["min_hhi_risk"].transform("median")).fillna(0.62)
    recycling_relief_mult = 1.0 - rec_max_credit * rec_rate
    mineral_pipeline_weight = (0.30 + 0.45 * ren_share + 0.25 * vre_share) * recycling_relief_mult
    r_mineral = mineral_producer_relief * mineral_pipeline_weight * min_hhi
    s_mineral = np.clip(np.exp(-0.95 * r_mineral), 0.05, 0.995)

    # DE-ESI Pillar 3: Grid Flexibility & Reliability (direct regulator/survey SAIDI preferred over proxy)
    dispatch_elec = (
        panel["hydro_electricity"].fillna(0.0)
        + panel["nuclear_electricity"].fillna(0.0)
        + panel["fossil_electricity"].fillna(0.0)
        + panel["biofuel_electricity"].fillna(0.0)
    )
    disp_share = np.where(elec_gen > 0, np.clip(dispatch_elec / elec_gen, 0.10, 1.0), 0.65)
    inter_ratio = np.where(
        elec_gen > 0,
        np.clip(np.abs(panel["net_elec_imports"].fillna(0.0)) / elec_gen, 0.0, 0.35),
        0.05,
    )
    phi_flex = np.clip(disp_share * (1.0 - 0.55 * panel["dunkelflaute_share"]) + 0.5 * inter_ratio + 0.08, 0.10, 1.0)

    gdp_pc = np.clip(panel["wb_gdp_pc_ppp_2021"].fillna(14000.0), 500.0, 140000.0)
    saidi_proxy = np.clip(18.0 * ((15000.0 / gdp_pc) ** 0.75) * (0.7 + 0.6 * inst_risk), 0.15, 65.0)
    saidi_direct = panel["saidi_direct_hours"] if "saidi_direct_hours" in panel.columns else pd.Series(np.nan, index=panel.index)
    saidi_est = np.where(saidi_direct.notna(), np.clip(saidi_direct, 0.10, 65.0), saidi_proxy)
    s_flex = np.clip((phi_flex ** lam) * (np.exp(-kap * saidi_est) ** (1.0 - lam)), 0.05, 0.995)

    w_sum = float(de_w["w1_fossil"]) + float(de_w["w2_mineral"]) + float(de_w["w3_flexibility"])
    de_esi = (
        (s_fossil ** float(de_w["w1_fossil"]))
        * (s_mineral ** float(de_w["w2_mineral"]))
        * (s_flex ** float(de_w["w3_flexibility"]))
    ) ** (1.0 / w_sum)

    # SJ-ESI Pillar 1: Planetary Boundary & Hourly Marginal Compliance
    co2_cons_pc = panel["consumption_co2_per_capita"].combine_first(panel["co2_per_capita"]).fillna(
        panel.groupby("region_group")["co2_per_capita"].transform("median")
    ).fillna(3.5)
    pm25 = panel["wb_pm25_ugm3"].fillna(panel.groupby("region_group")["wb_pm25_ugm3"].transform("median")).fillna(20.0)
    water_stress = panel["wb_water_stress_pct"].fillna(panel.groupby("region_group")["wb_water_stress_pct"].transform("median")).fillna(18.0)

    c_int_elec = panel["carbon_intensity_elec"].fillna(panel.groupby("region_group")["carbon_intensity_elec"].transform("median")).fillna(420.0)
    # Use true hourly merit-order MEF for 2024 in direct ERA5 zones; otherwise Dunkelflaute-adjusted annual intensity
    mef_fallback = c_int_elec * (1.0 + 0.35 * panel["dunkelflaute_share"] * vre_share)
    mef_elec_g_kwh = np.where(
        panel["hourly_marginal_ef_g_kwh"].notna() & (panel["year"] >= 2023),
        panel["hourly_marginal_ef_g_kwh"],
        mef_fallback,
    )

    ov_co2 = np.maximum(0.0, (co2_cons_pc - float(pb["co2_pc_safe_t"])) / float(pb["co2_pc_safe_t"])) ** alpha
    ov_pm25 = np.maximum(0.0, (pm25 - float(pb["pm25_safe_ugm3"])) / float(pb["pm25_safe_ugm3"])) ** alpha
    ov_water = np.maximum(0.0, (water_stress - float(pb["water_stress_safe_pct"])) / float(pb["water_stress_safe_pct"])) ** alpha
    e_safe = np.clip(np.exp(-(ov_co2 + 0.65 * ov_pm25 + 0.45 * ov_water) / 3.0), 0.05, 0.995)

    # SJ-ESI Pillar 2: Energy Justice & Affordability (direct HBS benchmark preferred over proxy)
    elec_acc = np.clip(panel["wb_elec_access_pct"].fillna(88.0) / 100.0, 0.02, 1.0)
    cook_acc = np.clip(panel["wb_clean_cooking_pct"].fillna(panel["wb_elec_access_pct"]).fillna(78.0) / 100.0, 0.02, 1.0)
    acc_score = np.clip(0.5 * (elec_acc + cook_acc), 0.02, 1.0)

    afford_proxy = np.clip(1.0 / (1.0 + np.exp(-(np.log10(gdp_pc) - 3.45) * 2.2)), 0.15, 0.98)
    hbs_direct = panel["hbs_afford_direct"] if "hbs_afford_direct" in panel.columns else pd.Series(np.nan, index=panel.index)
    affordability_share = np.where(hbs_direct.notna(), np.clip(hbs_direct, 0.15, 0.98), afford_proxy)
    j_just = np.clip((acc_score ** mu) * (affordability_share ** (1.0 - mu)), 0.05, 0.995)

    # SJ-ESI Pillar 3: True-Cost Externality Efficiency (includes carbon pricing cohort uplift on retail signal)
    cp_cohort = panel["iso3_code"].map(CARBON_PRICING_COHORTS).fillna(0).astype(int)
    cp_active = ((cp_cohort > 0) & (panel["year"] >= cp_cohort)).astype(int)
    p_mkt_mwh = np.clip(65.0 + 0.0022 * gdp_pc + 28.0 * cp_active, 55.0, 290.0)
    scc = float(sp_cfg["scc_usd_per_tco2"])
    pm_shadow = float(sp_cfg["pm25_shadow_usd_per_kg"])
    w_shadow = float(sp_cfg["water_shadow_usd_per_m3"])

    co2_ext_mwh = (mef_elec_g_kwh * 1e-3) * scc
    gni_pc = np.clip(panel["wb_gni_pc_usd"].fillna(gdp_pc * 0.7), 600.0, 100000.0)
    vsly_scale = np.clip((gni_pc / 25000.0) ** 0.5, 0.25, 1.8)
    pm_ext_mwh = (pm25 / 1000.0) * pm_shadow * vsly_scale * 0.45
    water_ext_mwh = (1.5 + 0.04 * water_stress) * w_shadow

    t_tca = np.clip(p_mkt_mwh / (p_mkt_mwh + co2_ext_mwh + pm_ext_mwh + water_ext_mwh), 0.05, 0.995)

    v_sum = float(sj_w["v1_safe"]) + float(sj_w["v2_just"]) + float(sj_w["v3_tca"])
    sj_esi = (
        (e_safe ** float(sj_w["v1_safe"]))
        * (j_just ** float(sj_w["v2_just"]))
        * (t_tca ** float(sj_w["v3_tca"]))
    ) ** (1.0 / v_sum)

    # Referee-proofing & quasi-experimental flags
    pre2022_idr = (
        panel[panel["year"] <= 2021]
        .assign(_idr=fossil_idr[panel["year"] <= 2021])
        .groupby("iso3_code")["_idr"]
        .mean()
    )
    panel["high_fossil_idr"] = (panel["iso3_code"].map(pre2022_idr).fillna(0.0) >= 0.40).astype(int)
    panel["carbon_pricing_cohort"] = cp_cohort
    panel["carbon_pricing_active"] = cp_active

    pop_num = panel["population"].fillna(0.0)
    panel["is_sovereign_tier"] = (
        (pop_num >= min_pop) & (panel["observed_indicator_share"] >= min_obs_share)
    ).astype(int)

    panel["fossil_idr"] = np.round(fossil_idr, 5)
    panel["ren_share"] = np.round(ren_share, 5)
    panel["vre_share"] = np.round(vre_share, 5)
    panel["saidi_est_hours"] = np.round(saidi_est, 3)
    panel["mef_elec_g_kwh"] = np.round(mef_elec_g_kwh, 2)
    panel["clean_access_score"] = np.round(acc_score, 5)
    panel["affordability_share"] = np.round(affordability_share, 5)

    panel["s_fossil"] = np.round(s_fossil, 6)
    panel["s_mineral"] = np.round(s_mineral, 6)
    panel["s_flex"] = np.round(s_flex, 6)
    panel["de_esi"] = np.round(np.clip(de_esi, 0.0, 1.0), 6)

    panel["e_safe"] = np.round(e_safe, 6)
    panel["j_just"] = np.round(j_just, 6)
    panel["t_tca"] = np.round(t_tca, 6)
    panel["sj_esi"] = np.round(np.clip(sj_esi, 0.0, 1.0), 6)

    out_path = INTERIM_DIR / "indices_panel_raw.parquet"
    pl.from_pandas(panel).write_parquet(out_path, compression="zstd")
    n_sov = int(panel.loc[panel["year"] == 2024, "is_sovereign_tier"].sum())
    print(f"Computed DE-ESI & SJ-ESI ({len(panel)} rows; {n_sov} sovereign-tier economies in 2024) -> {out_path}")


if __name__ == "__main__":
    main()
