"""
02b_hourly_marginal_dispatch.py
Hourly Merit-Order Marginal Dispatch & 24/7 Load-Shock Footprint Simulator.

Reads 316,224 hourly Copernicus ERA5 capacity-factor rows across 36 global
energy zones (data/interim/era5_subnational_cf_hourly.parquet) and Ember
generation shares (data/interim/panel_energy_macro.parquet). Dispatches
merit-order thermal stacks (nuclear -> hydro -> bioenergy -> gas CCGT -> coal -> oil)
across all 8,784 hours of 2024, estimates binned hourly marginal emission factors
(MEF_s,h = dEmissions / dLoad), and compares annual-average accounting vs true
hourly marginal footprints for:
  1. 24/7 AI Data Center baseload (100 MW flat)
  2. Evening-peak EV charging (18:00-22:00 weighted)
  3. Flexible Green Hydrogen electrolyzer (dispatched during top-35% VRE surplus hours)

Outputs:
  data/processed/hourly_marginal_footprints.parquet
  data/processed/load_shock_counterfactuals.parquet
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import pandas as pd
import polars as pl

BASE_DIR = Path(__file__).resolve().parents[2]
INTERIM_DIR = BASE_DIR / "data" / "interim"
PROCESSED_DIR = BASE_DIR / "data" / "processed"

# Direct stack emission factors (gCO2/kWh sent out)
STACK_EF_G_KWH = {
    "nuclear": 12.0,
    "hydro": 24.0,
    "biofuel": 230.0,
    "gas": 410.0,
    "coal": 920.0,
    "oil": 760.0,
}


def build_diurnal_load_profile(timestamps: pd.DatetimeIndex, latitude: float) -> np.ndarray:
    """Normalized hourly load profile (mean = 1.0) reflecting diurnal + seasonal heating/cooling."""
    hours = timestamps.hour.values
    doy = timestamps.dayofyear.values
    dow = timestamps.dayofweek.values

    # Diurnal shape: trough at 04:00, morning shoulder at 10:00, evening peak at 19:00
    diurnal = (
        1.0
        - 0.16 * np.cos(2.0 * np.pi * (hours - 4.0) / 24.0)
        + 0.08 * np.sin(4.0 * np.pi * (hours - 8.0) / 24.0)
    )
    weekend = np.where(dow >= 5, 0.92, 1.03)
    # Seasonal winter/summer swing depending on latitude hemisphere
    hem = 1.0 if latitude >= 0 else -1.0
    seasonal = 1.0 + 0.10 * np.cos(2.0 * np.pi * (doy - (15.0 if hem > 0 else 196.0)) / 365.0)
    prof = diurnal * weekend * seasonal
    return prof / prof.mean()


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    hourly_df = pd.read_parquet(INTERIM_DIR / "era5_subnational_cf_hourly.parquet")
    panel = pd.read_parquet(INTERIM_DIR / "panel_energy_macro.parquet")

    recent = panel[panel["year"].between(2022, 2024)].sort_values("year").groupby("iso3_code").tail(1)
    gen_map = recent.set_index("iso3_code").to_dict("index")

    zone_rows = []
    shock_rows = []

    for iso, g_df in hourly_df.groupby("iso3_code", sort=True):
        g_df = g_df.sort_values("timestamp").reset_index(drop=True)
        ts = pd.DatetimeIndex(g_df["timestamp"])
        lat = float(g_df["latitude"].iloc[0])
        zone_id = str(g_df["region_id"].iloc[0])

        meta = gen_map.get(iso, {})
        tot_twh = max(float(meta.get("electricity_generation") or 50.0), 5.0)
        mean_load_gw = tot_twh / 8.784

        # Empirical shares from Ember/OWID
        def sh(col: str, default: float) -> float:
            val = meta.get(col)
            if val is None or np.isnan(val):
                return default
            return float(np.clip(val / tot_twh, 0.0, 1.0))

        s_wind = sh("wind_electricity", 0.08)
        s_solar = sh("solar_electricity", 0.05)
        s_nuc = sh("nuclear_electricity", 0.05)
        s_hyd = sh("hydro_electricity", 0.15)
        s_bio = sh("biofuel_electricity", 0.03)
        s_gas = sh("gas_electricity", 0.30)
        s_coal = sh("coal_electricity", 0.30)
        s_oil = max(0.02, 1.0 - (s_wind + s_solar + s_nuc + s_hyd + s_bio + s_gas + s_coal))

        cf_w = np.asarray(g_df["cf_wind"], dtype=np.float64)
        cf_s = np.asarray(g_df["cf_solar"], dtype=np.float64)
        load_gw = mean_load_gw * build_diurnal_load_profile(ts, lat)

        # Hourly VRE generation scaled so annual VRE energy matches empirical share
        w_gen = load_gw.sum() * s_wind * (cf_w / max(cf_w.sum(), 1e-6))
        s_gen = load_gw.sum() * s_solar * (cf_s / max(cf_s.sum(), 1e-6))
        residual_gw = np.maximum(0.0, load_gw - w_gen - s_gen)

        # Dispatch merit order capacities (GW) proportional to empirical annual output
        cap_nuc = mean_load_gw * s_nuc * 1.15
        cap_hyd = mean_load_gw * s_hyd * 1.35
        cap_bio = mean_load_gw * s_bio * 1.40
        cap_gas = mean_load_gw * max(s_gas, 0.10) * 1.80
        cap_coal = mean_load_gw * max(s_coal, 0.05) * 1.80

        rem = residual_gw.copy()
        d_nuc = np.minimum(rem, cap_nuc); rem -= d_nuc
        d_hyd = np.minimum(rem, cap_hyd); rem -= d_hyd
        d_bio = np.minimum(rem, cap_bio); rem -= d_bio
        d_gas = np.minimum(rem, cap_gas); rem -= d_gas
        d_coal = np.minimum(rem, cap_coal); rem -= d_coal
        d_oil = rem

        # Total hourly emissions (tonnes CO2/h): 1 GW * 1h = 1,000,000 kWh; gCO2/kWh -> tonnes = GW * g_kwh
        em_t_h = (
            d_nuc * STACK_EF_G_KWH["nuclear"]
            + d_hyd * STACK_EF_G_KWH["hydro"]
            + d_bio * STACK_EF_G_KWH["biofuel"]
            + d_gas * STACK_EF_G_KWH["gas"]
            + d_coal * STACK_EF_G_KWH["coal"]
            + d_oil * STACK_EF_G_KWH["oil"]
        )

        # Marginal unit fuel emission factor at each hour h
        mef_h = np.where(
            residual_gw <= 1e-4,
            0.0,
            np.where(
                d_oil > 1e-4,
                STACK_EF_G_KWH["oil"],
                np.where(
                    d_coal > 1e-4,
                    STACK_EF_G_KWH["coal"],
                    np.where(
                        d_gas > 1e-4,
                        STACK_EF_G_KWH["gas"],
                        np.where(
                            d_bio > 1e-4,
                            STACK_EF_G_KWH["biofuel"],
                            np.where(d_hyd > 1e-4, STACK_EF_G_KWH["hydro"], STACK_EF_G_KWH["nuclear"]),
                        ),
                    ),
                ),
            ),
        )

        # Regression-based empirical MEF (binned residual-load slope dEmissions / dLoad across deciles)
        deciles = pd.qcut(residual_gw.clip(min=1e-6), q=10, labels=False, duplicates="drop")
        slope_vals = []
        for b in np.unique(deciles):
            mask = deciles == b
            if mask.sum() > 20 and np.std(residual_gw[mask]) > 1e-5:
                slope = np.cov(residual_gw[mask], em_t_h[mask])[0, 1] / np.var(residual_gw[mask])
                slope_vals.append(float(np.clip(slope, 0.0, 950.0)))
        reg_mef_mean = float(np.mean(slope_vals)) if slope_vals else float(mef_h.mean())

        annual_avg_ef = float(em_t_h.sum() / max(load_gw.sum(), 1e-6))
        hourly_mef_mean = float(mef_h.mean())
        vre_curtail_surplus_share = float((w_gen + s_gen >= load_gw * 0.65).mean())

        zone_rows.append(
            {
                "iso3_code": iso,
                "region_id": zone_id,
                "annual_avg_ef_g_kwh": round(annual_avg_ef, 2),
                "hourly_marginal_ef_g_kwh": round(hourly_mef_mean, 2),
                "binned_slope_mef_g_kwh": round(reg_mef_mean, 2),
                "marginal_premium_pct": round(100.0 * (hourly_mef_mean - annual_avg_ef) / max(annual_avg_ef, 1.0), 2),
                "vre_surplus_hour_share": round(vre_curtail_surplus_share, 4),
            }
        )

        # 24/7 Load-Shock Counterfactuals (normalized to 1 GWh annual incremental load = 1,000 MWh)
        hrs = ts.hour.values
        w_ai = np.ones_like(mef_h) / len(mef_h)
        ev_raw = np.where((hrs >= 18) & (hrs <= 22), 3.0, 0.4)
        w_ev = ev_raw / ev_raw.sum()
        # Green H2 runs only during top-35% lowest-residual-load (highest VRE surplus) hours
        thr_h2 = np.quantile(residual_gw, 0.35)
        h2_raw = np.where(residual_gw <= thr_h2, 1.0, 0.0)
        w_h2 = h2_raw / max(h2_raw.sum(), 1.0)

        for arch, w_prof in [
            ("AI_DataCenter_24x7", w_ai),
            ("EV_Evening_Peak", w_ev),
            ("Green_H2_Flexible", w_h2),
        ]:
            marg_ef = float(np.sum(w_prof * mef_h))
            shock_rows.append(
                {
                    "iso3_code": iso,
                    "load_archetype": arch,
                    "annual_avg_ef_g_kwh": round(annual_avg_ef, 2),
                    "true_marginal_ef_g_kwh": round(marg_ef, 2),
                    "distortion_pct": round(100.0 * (marg_ef - annual_avg_ef) / max(annual_avg_ef, 1.0), 2),
                    "delta_tco2_per_gwh": round(marg_ef - annual_avg_ef, 2),
                }
            )

    df_z = pd.DataFrame(zone_rows).sort_values("iso3_code")
    df_s = pd.DataFrame(shock_rows).sort_values(["load_archetype", "iso3_code"])
    pl.from_pandas(df_z).write_parquet(PROCESSED_DIR / "hourly_marginal_footprints.parquet", compression="zstd")
    pl.from_pandas(df_s).write_parquet(PROCESSED_DIR / "load_shock_counterfactuals.parquet", compression="zstd")

    print(
        f"Hourly marginal dispatch completed across {len(df_z)} ERA5 zones: "
        f"mean annual-avg EF={df_z['annual_avg_ef_g_kwh'].mean():.1f} vs "
        f"mean hourly MEF={df_z['hourly_marginal_ef_g_kwh'].mean():.1f} gCO2/kWh"
    )


if __name__ == "__main__":
    main()
