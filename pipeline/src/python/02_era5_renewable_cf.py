"""
02_era5_renewable_cf.py
Converts hourly Copernicus ERA5 100m wind (u100, v100 / wind_speed_100m) and
surface shortwave solar radiation (ssrd / shortwave_radiation, t2m) into
subnational/national renewable capacity factors (cf_wind, cf_solar) and
Dunkelflaute stress shares for DE-ESI and SJ-ESI.

Supports three execution paths:
  1. `compute_cf_with_atlite`: full cutout polygon aggregation via atlite (when installed)
  2. `compute_cf_raw_xarray`: direct ERA5 NetCDF processing via xarray + numpy
  3. `fetch_era5_open_meteo_hourly`: live Copernicus ERA5 hourly archive API
     for 36 global representative territories/bidding zones (8,760 hours, 2024)

Outputs:
  data/interim/era5_subnational_cf_hourly.parquet
  data/interim/era5_subnational_cf_annual.parquet
"""

from __future__ import annotations

import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
import polars as pl
import requests
import xarray as xr
import yaml

try:
    import atlite
    import geopandas as gpd

    HAS_ATLITE = True
except ImportError:
    HAS_ATLITE = False

BASE_DIR = Path(__file__).resolve().parents[2]
RAW_DIR = BASE_DIR / "data" / "raw"
INTERIM_DIR = BASE_DIR / "data" / "interim"
PARAMS_PATH = BASE_DIR / "config" / "params.yaml"
OPEN_METEO_ERA5_URL = "https://archive-api.open-meteo.com/v1/archive"

# 36 representative global energy zones spanning all continents & climate belts
REPRESENTATIVE_ZONES = [
    ("NOR", "NO-NO1", 59.91, 10.75),
    ("DEU", "DE-LU", 52.52, 13.40),
    ("FRA", "FR", 48.86, 2.35),
    ("GBR", "GB", 53.48, -2.24),
    ("ESP", "ES", 40.42, -3.70),
    ("ITA", "IT-NORD", 45.46, 9.19),
    ("POL", "PL", 52.23, 21.01),
    ("SWE", "SE3", 59.33, 18.07),
    ("DNK", "DK1", 56.16, 10.20),
    ("NLD", "NL", 52.37, 4.90),
    ("TUR", "TR", 39.93, 32.86),
    ("UKR", "UA", 50.45, 30.52),
    ("USA", "US-ERCOT", 31.97, -99.90),
    ("CAN", "CA-ON", 43.65, -79.38),
    ("MEX", "MX-CEN", 19.43, -99.13),
    ("BRA", "BR-SE", -23.55, -46.63),
    ("CHL", "CL-SING", -23.65, -70.40),
    ("ARG", "AR-BAS", -34.60, -58.38),
    ("COL", "CO", 4.71, -74.07),
    ("CHN", "CN-NC", 39.90, 116.41),
    ("IND", "IN-W", 23.02, 72.57),
    ("JPN", "JP-TK", 35.68, 139.65),
    ("KOR", "KR", 37.57, 126.98),
    ("IDN", "ID-JV", -6.21, 106.85),
    ("VNM", "VN-S", 10.82, 106.63),
    ("AUS", "AU-NSW", -33.87, 151.21),
    ("THA", "TH", 13.76, 100.50),
    ("MYS", "MY", 3.14, 101.69),
    ("PHL", "PH", 14.60, 120.98),
    ("SAU", "SA", 24.71, 46.68),
    ("ARE", "AE", 24.45, 54.38),
    ("MAR", "MA", 33.57, -7.59),
    ("EGY", "EG", 30.04, 31.24),
    ("ZAF", "ZA", -26.20, 28.05),
    ("NGA", "NG", 9.08, 7.40),
    ("KEN", "KE", -1.29, 36.82),
]


def load_era5_params() -> dict:
    if PARAMS_PATH.exists():
        cfg = yaml.safe_load(PARAMS_PATH.read_text(encoding="utf-8"))
        return cfg.get("era5", {})
    return {
        "year": 2024,
        "v_cut_in": 3.0,
        "v_rated": 12.0,
        "v_cut_out": 25.0,
        "g_stc": 1000.0,
        "t_stc": 25.0,
        "gamma_t": -0.004,
        "noct": 45.0,
        "performance_ratio": 0.85,
        "drought_threshold": 0.05,
    }


def compute_cf_with_atlite(
    cutout_path: Path,
    regions_gdf,
    region_id_col: str = "region_id",
    turbine: str = "Vestas_V112_3MW",
    panel: str = "CSi",
    orientation: str = "latitude_optimal",
) -> pl.DataFrame:
    if not HAS_ATLITE:
        raise ImportError("atlite is required for cutout polygon aggregation.")
    cutout = atlite.Cutout(path=cutout_path)
    regions = regions_gdf.to_crs("EPSG:4326").set_index(region_id_col)
    availability = cutout.availabilitymatrix(regions, excluder=None)
    weights = availability / availability.sum(dim=["x", "y"])

    cf_wind_da = cutout.wind(turbine=turbine, matrix=weights, index=regions.index, per_unit=True)
    cf_solar_da = cutout.pv(panel=panel, orientation=orientation, matrix=weights, index=regions.index, per_unit=True)

    df_wind = cf_wind_da.to_dataframe(name="cf_wind").reset_index().rename(columns={"time": "timestamp", region_id_col: "region_id"})
    df_solar = cf_solar_da.to_dataframe(name="cf_solar").reset_index().rename(columns={"time": "timestamp", region_id_col: "region_id"})

    return (
        pl.from_pandas(df_wind)
        .join(pl.from_pandas(df_solar), on=["timestamp", "region_id"], how="inner")
        .with_columns(
            pl.col("cf_wind").clip(0.0, 1.0).cast(pl.Float32),
            pl.col("cf_solar").clip(0.0, 1.0).cast(pl.Float32),
        )
        .sort(["region_id", "timestamp"])
    )


def wind_power_curve_array(
    wind_speed_ms: np.ndarray,
    v_cut_in: float = 3.0,
    v_rated: float = 12.0,
    v_cut_out: float = 25.0,
) -> np.ndarray:
    v = np.asarray(wind_speed_ms, dtype=np.float32)
    cf = np.zeros_like(v, dtype=np.float32)
    ramp = (v >= v_cut_in) & (v < v_rated)
    cf[ramp] = (v[ramp] ** 3 - v_cut_in**3) / (v_rated**3 - v_cut_in**3)
    rated = (v >= v_rated) & (v <= v_cut_out)
    cf[rated] = 1.0
    return np.clip(cf, 0.0, 1.0)


def solar_pv_cf_array(
    ghi_wm2: np.ndarray,
    t_amb_c: np.ndarray,
    g_stc: float = 1000.0,
    t_stc: float = 25.0,
    gamma_t: float = -0.004,
    noct: float = 45.0,
    pr: float = 0.85,
) -> np.ndarray:
    ghi = np.maximum(np.asarray(ghi_wm2, dtype=np.float32), 0.0)
    t_amb = np.asarray(t_amb_c, dtype=np.float32)
    t_cell = t_amb + ((noct - 20.0) / 800.0) * ghi
    eta_temp = 1.0 + gamma_t * (t_cell - t_stc)
    cf = pr * (ghi / g_stc) * eta_temp
    return np.clip(cf, 0.0, 1.0).astype(np.float32)


def compute_cf_raw_xarray(
    era5_nc_path: Path,
    region_centroids: pd.DataFrame,
    region_id_col: str = "region_id",
) -> pl.DataFrame:
    params = load_era5_params()
    ds = xr.open_dataset(era5_nc_path)
    ws_100m = np.hypot(ds["u100"], ds["v100"])
    cf_wind = xr.DataArray(
        wind_power_curve_array(ws_100m.values, params["v_cut_in"], params["v_rated"], params["v_cut_out"]),
        coords=ws_100m.coords,
        dims=ws_100m.dims,
    )
    ghi = ds["ssrd"].values / 3600.0
    t_amb_c = ds["t2m"].values - 273.15
    cf_solar = xr.DataArray(
        solar_pv_cf_array(ghi, t_amb_c, params["g_stc"], params["t_stc"], params["gamma_t"], params["noct"], params["performance_ratio"]),
        coords=ds["ssrd"].coords,
        dims=ds["ssrd"].dims,
    )

    lats = xr.DataArray(region_centroids["lat"].values, dims="region_id")
    lons = xr.DataArray(region_centroids["lon"].values, dims="region_id")
    sampled = xr.Dataset({"cf_wind": cf_wind, "cf_solar": cf_solar}).sel(latitude=lats, longitude=lons, method="nearest")
    sampled = sampled.assign_coords(region_id=region_centroids[region_id_col].values)

    df = sampled.to_dataframe().reset_index().rename(columns={"valid_time": "timestamp", "time": "timestamp"})
    return pl.from_pandas(df[["timestamp", "region_id", "cf_wind", "cf_solar"]]).sort(["region_id", "timestamp"])


def fetch_era5_open_meteo_hourly(year: int = 2024) -> pl.DataFrame:
    """
    Fetches live hourly Copernicus ERA5 reanalysis (wind_speed_100m in km/h or m/s,
    shortwave_radiation in W/m^2, temperature_2m in C) from the Open-Meteo ERA5
    Archive API for 36 global energy zones.
    """
    params = load_era5_params()
    cache_dir = RAW_DIR / "era5_open_meteo"
    cache_dir.mkdir(parents=True, exist_ok=True)
    frames: list[pl.DataFrame] = []

    for idx, (iso3, zone_id, lat, lon) in enumerate(REPRESENTATIVE_ZONES, 1):
        zone_cache = cache_dir / f"era5_{iso3}_{year}.json"
        if not zone_cache.exists():
            query = {
                "latitude": lat,
                "longitude": lon,
                "start_date": f"{year}-01-01",
                "end_date": f"{year}-12-31",
                "hourly": "temperature_2m,shortwave_radiation,wind_speed_100m",
                "wind_speed_unit": "ms",
                "models": "era5",
                "timezone": "UTC",
            }
            for attempt in range(3):
                try:
                    resp = requests.get(OPEN_METEO_ERA5_URL, params=query, timeout=45)
                    resp.raise_for_status()
                    zone_cache.write_text(resp.text, encoding="utf-8")
                    break
                except Exception as exc:
                    if attempt == 2:
                        raise RuntimeError(f"Open-Meteo ERA5 fetch failed for {iso3}: {exc}") from exc
                    time.sleep(1.5 * (attempt + 1))
            time.sleep(0.2)

        payload = json.loads(zone_cache.read_text(encoding="utf-8"))
        hourly = payload["hourly"]
        ts = pd.to_datetime(hourly["time"], utc=True)
        ws_100 = np.asarray(hourly["wind_speed_100m"], dtype=np.float32)
        ghi = np.asarray(hourly["shortwave_radiation"], dtype=np.float32)
        t2m_c = np.asarray(hourly["temperature_2m"], dtype=np.float32)

        cf_w = wind_power_curve_array(ws_100, params["v_cut_in"], params["v_rated"], params["v_cut_out"])
        cf_s = solar_pv_cf_array(
            ghi,
            t2m_c,
            params["g_stc"],
            params["t_stc"],
            params["gamma_t"],
            params["noct"],
            params["performance_ratio"],
        )

        zone_df = pl.DataFrame(
            {
                "timestamp": ts,
                "iso3_code": [iso3] * len(ts),
                "region_id": [zone_id] * len(ts),
                "latitude": np.full(len(ts), lat, dtype=np.float32),
                "longitude": np.full(len(ts), lon, dtype=np.float32),
                "wind_speed_100m_ms": ws_100,
                "shortwave_wm2": ghi,
                "temp_2m_c": t2m_c,
                "cf_wind": cf_w,
                "cf_solar": cf_s,
            }
        )
        frames.append(zone_df)
        if idx % 12 == 0 or idx == len(REPRESENTATIVE_ZONES):
            print(f"   - ERA5 hourly processed {idx}/{len(REPRESENTATIVE_ZONES)} zones ({iso3})")

    return pl.concat(frames).sort(["iso3_code", "timestamp"])


def main() -> None:
    INTERIM_DIR.mkdir(parents=True, exist_ok=True)
    params = load_era5_params()
    year = int(params.get("year", 2024))
    drought_thr = float(params.get("drought_threshold", 0.05))

    cutout_path = RAW_DIR / f"era5_{year}_cutout.nc"
    regions_path = RAW_DIR / "gadm_adm1.gpkg"

    if HAS_ATLITE and cutout_path.exists() and regions_path.exists():
        regions_gdf = gpd.read_file(regions_path)
        cf_df = compute_cf_with_atlite(cutout_path=cutout_path, regions_gdf=regions_gdf, region_id_col="GID_1")
        cf_df = cf_df.with_columns(
            pl.col("region_id").str.slice(0, 3).alias("iso3_code"),
            pl.lit("era5_atlite_cutout").alias("data_source"),
        )
    else:
        print(f"[ERA5] Fetching hourly Copernicus ERA5 reanalysis for {year} via Open-Meteo Archive API...")
        cf_df = fetch_era5_open_meteo_hourly(year=year).with_columns(
            pl.lit("copernicus_era5_open_meteo").alias("data_source")
        )

    hourly_out = INTERIM_DIR / "era5_subnational_cf_hourly.parquet"
    cf_df.write_parquet(hourly_out, compression="zstd")

    annual_summary = (
        cf_df.with_columns(pl.col("timestamp").dt.year().alias("year"))
        .group_by(["iso3_code", "region_id", "year", "data_source"])
        .agg(
            pl.col("cf_wind").mean().alias("cf_wind_mean"),
            pl.col("cf_solar").mean().alias("cf_solar_mean"),
            (pl.col("cf_wind") < drought_thr).mean().alias("wind_drought_share"),
            ((pl.col("cf_wind") < drought_thr) & (pl.col("cf_solar") < drought_thr))
            .mean()
            .alias("dunkelflaute_share"),
            pl.len().alias("hours_count"),
        )
        .sort(["iso3_code", "year"])
    )
    annual_out = INTERIM_DIR / "era5_subnational_cf_annual.parquet"
    annual_summary.write_parquet(annual_out, compression="zstd")
    print(f"Saved {len(cf_df)} hourly ERA5 rows -> {hourly_out} and {len(annual_summary)} annual summaries -> {annual_out}")


if __name__ == "__main__":
    main()
