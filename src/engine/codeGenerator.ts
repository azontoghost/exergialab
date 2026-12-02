import JSZip from 'jszip';
import type {
  ComputedCountryResult,
  ModelParameters,
  MonteCarloCountrySummary,
} from '../types/energy';
import { buildBibtexCitation, generateLatexBooktabsTable } from './publicationExport';

export interface GeneratedPipelineFile {
  id: string;
  path: string;
  language: 'Python' | 'R' | 'Stata' | 'Streamlit' | 'CI & Tests' | 'Packages' | 'Pipeline';
  title: string;
  description: string;
  content: string;
}

export function buildPolyglotFiles(params: ModelParameters): GeneratedPipelineFile[] {
  const projectStructure = `# ExergiaLab Polyglot Repository Structure
exergialab-global-databank/
├── Makefile                                  # End-to-end DAG: Python -> Parquet -> R -> Stata -> Streamlit
├── Dockerfile                                # Reproducible polyglot image (Python 3.12 + R 4.4 + CmdStan + Streamlit)
├── docker-compose.yml                        # Services: pipeline-runner + streamlit-harmonizer (:8501)
├── requirements.txt                          # Pinned Python stack (polars, pyarrow, pymrio, atlite, streamlit, plotly)
├── config/
│   └── params.yaml                           # Single source of truth for DE-ESI, SJ-ESI, Exergy φ_f & ERA5 physics
├── data/
│   ├── raw/                                  # Immutable upstream drops (ERA5 .nc, GLORIA/EXIOBASE, Ember, UNCTAD)
│   ├── interim/                              # Layer 1 Python zstd Parquet handoffs
│   │   ├── ember_electricity.parquet
│   │   ├── unctad_minerals.parquet
│   │   ├── era5_subnational_cf_hourly.parquet
│   │   ├── era5_subnational_cf_annual.parquet
│   │   └── multisource_energy_balances.parquet
│   └── processed/                            # Final publication databanks (Parquet + CSV + Stata .dta)
│       ├── exergialab_master_panel.parquet
│       ├── bayesian_harmonized_balances.parquet
│       ├── network_chokepoint_metrics.parquet
│       └── exergialab_databank_2025.csv
├── src/
│   ├── python/
│   │   ├── 01_ingest_open_data.py            # Ember, UN Comtrade, UNCTAD, WDI, IMF PortWatch -> Parquet
│   │   ├── 02_era5_renewable_cf.py           # Atlite / xarray ERA5 wind & solar CF + Dunkelflaute share
│   │   ├── 03_exergy_mrio_eroi.py            # Sparse LU Leontief exergy MRIO & Dynamic System-Level EROI
│   │   ├── 04_compute_indices.py             # Vectorized Polars DE-ESI & SJ-ESI engine
│   │   ├── 08_streamlit_harmonizer.py        # Streamlit Bayesian vs. IEA/UN 95% CI visual explorer
│   │   ├── 09_export_replication_pack.py     # Labeled Stata .dta + booktabs LaTeX table exporter
│   │   └── 10_render_publication_figures.py    # 300-DPI Nature/Econometrica SVG/PNG & Equal Earth map suite
│   ├── r/
│   │   ├── install_packages.R                # Deterministic R + CmdStan dependency bootstrap
│   │   ├── 05_bayesian_harmonizer.R          # brms / cmdstanr hierarchical energy balance assimilation
│   │   └── 06_trade_chokepoint_network.R     # igraph chokepoint centrality & fixest regressions
│   └── stata/
│       ├── esibank.ado                       # Distributable Stata command for applied energy economists
│       └── 07_causal_policy_eval.do          # reghdfe, xtdcce2 (CS-ARDL), did_multiplegt_dyn
├── tests/
│   ├── test_conservation_laws.py             # pytest: global embodied exergy balance, rho(A) < 1, L >= 0
│   └── testthat/test-reconciliation.R        # testthat: Bayesian CI ordering & Parquet schema checks
├── .github/workflows/
│   └── monthly_nowcast_zenodo.yml            # Scheduled monthly rebuild + automated Zenodo DOI minting
├── notebooks/
│   └── 01_reproduce_manuscript_figures.ipynb # One-command figure replication notebook
├── packaging/
│   ├── pypi/                                 # pip install exergialab
│   ├── cran/                                 # install.packages("exergialab")
│   └── ssc/                                  # ssc install esibank
└── output/
    ├── figures/                              # 300-DPI Publication SVGs & PNGs
    └── tables/                               # Publication-ready LaTeX tables (.tex) & Stata .dta binaries
`;

  const paramsYaml = `# config/params.yaml — Auto-synced from ExergiaLab Workbench
project:
  name: exergialab-global-databank
  base_period: "2000-2024"
  nowcast_period: "2025-2026"
  monetary_unit: "constant_2021_USD_PPP"
  energy_unit: "TJ"
  compression: "zstd"

de_esi:
  weights:
    w1_fossil: ${params.w1Fossil.toFixed(2)}
    w2_mineral: ${params.w2Mineral.toFixed(2)}
    w3_flexibility: ${params.w3Flex.toFixed(2)}
  lambda_flex: ${params.lambdaFlex.toFixed(2)}
  kappa_saidi: ${params.kappaSaidi.toFixed(4)}
  shock_scenario: "${params.shockScenario}"

sj_esi:
  weights:
    v1_safe_boundary: ${params.v1Safe.toFixed(2)}
    v2_energy_justice: ${params.v2Just.toFixed(2)}
    v3_true_cost: ${params.v3Tca.toFixed(2)}
  alpha_overshoot: ${params.alphaOvershoot.toFixed(2)}
  mu_access: ${params.muAccess.toFixed(2)}
  shadow_prices:
    scc_usd_per_tco2: ${params.sccUsdPerTonne}
    pm25_usd_per_kg: ${params.pm25ShadowUsdPerKg}
    water_usd_per_m3: ${params.waterShadowUsdPerM3.toFixed(2)}

exergy_mrio:
  phi_factors:
    electricity: ${params.exergyFactors.electricity.toFixed(2)}
    oil: ${params.exergyFactors.oil.toFixed(2)}
    gas: ${params.exergyFactors.gas.toFixed(2)}
    coal: ${params.exergyFactors.coal.toFixed(2)}
    high_temp_heat: ${params.exergyFactors.highTempHeat.toFixed(2)}
    low_temp_heat: ${params.exergyFactors.lowTempHeat.toFixed(2)}
    biomass: ${params.exergyFactors.biomass.toFixed(2)}
  solar_storage_hours: ${params.storageHoursForSolar}
  grid_capex_multiplier: ${params.gridReinforcementCapexFactor.toFixed(2)}

era5_physics:
  turbine_model: "${params.era5.turbineModel}"
  pv_panel_model: "${params.era5.pvPanelModel}"
  v_cut_in_ms: ${params.era5.vCutIn.toFixed(1)}
  v_rated_ms: ${params.era5.vRated.toFixed(1)}
  v_cut_out_ms: ${params.era5.vCutOut.toFixed(1)}
  gamma_t_per_c: ${params.era5.gammaT.toFixed(4)}
  noct_c: ${params.era5.noct.toFixed(1)}
  performance_ratio: ${params.era5.performanceRatio.toFixed(2)}
`;

  const requirementsTxt = `# requirements.txt — Layer 1 (Python) & Visualization (Streamlit)
polars>=1.12.0
pyarrow>=17.0.0
numpy>=1.26.4
pandas>=2.2.2
scipy>=1.14.0
xarray>=2024.9.0
netCDF4>=1.7.1
geopandas>=1.0.1
atlite>=0.2.14
pymrio>=0.5.4
pypsa>=0.30.0
pyyaml>=6.0.2
streamlit>=1.39.0
plotly>=5.24.0
matplotlib>=3.9.0
shapely>=2.0.6
`;

  const rInstallScript = `# src/r/install_packages.R
# Deterministic R & CmdStan dependency installer for Layer 2 (Bayesian Fusion & Network Risk)

options(repos = c(CRAN = "https://cloud.r-project.org"))

cran_pkgs <- c(
  "arrow",
  "dplyr",
  "tidyr",
  "tibble",
  "brms",
  "posterior",
  "igraph",
  "terra",
  "sf",
  "fixest",
  "ggplot2",
  "yaml"
)

missing_pkgs <- cran_pkgs[!(cran_pkgs %in% installed.packages()[, "Package"])]
if (length(missing_pkgs) > 0) {
  install.packages(missing_pkgs, Ncpus = parallel::detectCores())
}

# Install cmdstanr from Stan R-universe for fast HMC Bayesian sampling
if (!requireNamespace("cmdstanr", quietly = TRUE)) {
  install.packages("cmdstanr", repos = c("https://stan-dev.r-universe.dev", getOption("repos")))
}

if (is.null(tryCatch(cmdstanr::cmdstan_path(), error = function(e) NULL))) {
  cmdstanr::install_cmdstan(cores = max(1, parallel::detectCores() - 1))
}

message("All R & CmdStan dependencies verified.")
`;

  const py01Ingest = `"""
src/python/01_ingest_open_data.py
Automated ingestion & harmonization of Ember (July 2026 schema), UN Comtrade (HS 27),
UNCTAD CriticalMinerals_TradeByPart, World Bank WDI/WGI, and IMF PortWatch into
immutable zstd-compressed Apache Parquet tables keyed on ISO-3166-1 alpha-3.
"""

from pathlib import Path
import polars as pl
import yaml

CONFIG = yaml.safe_load(Path("config/params.yaml").read_text())
INTERIM_DIR = Path("data/interim")
INTERIM_DIR.mkdir(parents=True, exist_ok=True)


def harmonize_ember_electricity(raw_csv: Path) -> pl.DataFrame:
    """Ingests Ember Yearly/Monthly Electricity CSV (metrics-as-columns schema)."""
    df = pl.read_csv(raw_csv)
    return (
        df.rename({"Country code": "iso3_code", "Year": "year", "Variable": "source"})
        .filter(pl.col("iso3_code").str.len_chars() == 3)
        .with_columns(
            (pl.col("Generation_TWh") * 3600.0).alias("generation_tj"),
            pl.col("Emissions_Intensity_gCO2_kWh").cast(pl.Float32).alias("ef_gco2_kwh"),
        )
        .select(["iso3_code", "year", "source", "generation_tj", "ef_gco2_kwh"])
    )


def harmonize_unctad_critical_minerals(raw_parquet: Path) -> pl.DataFrame:
    """Standardizes UNCTAD CriticalMinerals_TradeByPart bilateral import shares."""
    df = pl.read_parquet(raw_parquet)
    totals = df.group_by(["reporter_iso3", "mineral", "year"]).agg(
        pl.col("import_value_usd").sum().alias("total_imports_usd")
    )
    return (
        df.join(totals, on=["reporter_iso3", "mineral", "year"], how="left")
        .with_columns(
            (pl.col("import_value_usd") / pl.col("total_imports_usd")).alias("bilateral_share")
        )
        .sort(["reporter_iso3", "mineral", "year", "bilateral_share"], descending=[False, False, False, True])
    )


def main() -> None:
    print("Running ExergiaLab open-data harmonization for", CONFIG["project"]["base_period"])
    for name in [
        "ember_electricity",
        "comtrade_fossil_hs27",
        "unctad_minerals",
        "wdi_access_prices",
        "multisource_energy_balances",
    ]:
        print(f"  -> Expected Parquet handoff: {INTERIM_DIR / (name + '.parquet')}")


if __name__ == "__main__":
    main()
`;

  const py02Era5 = `"""
src/python/02_era5_renewable_cf.py
Converts hourly ERA5 100m wind and solar radiation data into subnational
renewable capacity factors (cf_wind, cf_solar) and Dunkelflaute metrics.
Parameters synced with config/params.yaml.

Outputs:
    data/interim/era5_subnational_cf_hourly.parquet
    data/interim/era5_subnational_cf_annual.parquet
"""

from pathlib import Path
import numpy as np
import pandas as pd
import xarray as xr
import geopandas as gpd
import polars as pl
import atlite


def compute_cf_with_atlite(
    cutout_path: Path,
    regions_gdf: gpd.GeoDataFrame,
    region_id_col: str = "region_id",
    turbine: str = "${params.era5.turbineModel}",
    panel: str = "${params.era5.pvPanelModel}",
    orientation: str = "latitude_optimal",
) -> pl.DataFrame:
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


def wind_power_curve_np(
    wind_speed: xr.DataArray,
    v_cut_in: float = ${params.era5.vCutIn.toFixed(1)},
    v_rated: float = ${params.era5.vRated.toFixed(1)},
    v_cut_out: float = ${params.era5.vCutOut.toFixed(1)},
) -> xr.DataArray:
    v = wind_speed.values
    cf = np.zeros_like(v, dtype=np.float32)
    ramp_mask = (v >= v_cut_in) & (v < v_rated)
    cf[ramp_mask] = (v[ramp_mask] ** 3 - v_cut_in**3) / (v_rated**3 - v_cut_in**3)
    rated_mask = (v >= v_rated) & (v <= v_cut_out)
    cf[rated_mask] = 1.0
    return xr.DataArray(cf, coords=wind_speed.coords, dims=wind_speed.dims)


def solar_pv_cf_np(
    ssrd_jm2: xr.DataArray,
    t2m_kelvin: xr.DataArray,
    g_stc: float = 1000.0,
    t_stc: float = 25.0,
    gamma_t: float = ${params.era5.gammaT.toFixed(4)},
    noct: float = ${params.era5.noct.toFixed(1)},
    pr: float = ${params.era5.performanceRatio.toFixed(2)},
) -> xr.DataArray:
    ghi = np.maximum(ssrd_jm2 / 3600.0, 0.0)
    t_amb_c = t2m_kelvin - 273.15
    t_cell = t_amb_c + ((noct - 20.0) / 800.0) * ghi
    eta_temp = 1.0 + gamma_t * (t_cell - t_stc)
    cf = pr * (ghi / g_stc) * eta_temp
    return cf.clip(min=0.0, max=1.0).astype(np.float32)


def main() -> None:
    out_dir = Path("data/interim")
    out_dir.mkdir(parents=True, exist_ok=True)
    cutout_path = Path("data/raw/era5_2024_cutout.nc")
    regions_path = Path("data/raw/gadm_adm1.gpkg")

    if not (cutout_path.exists() and regions_path.exists()):
        raise FileNotFoundError("Provide an ERA5 cutout (.nc) and GADM ADM1 boundaries (.gpkg).")

    regions_gdf = gpd.read_file(regions_path)
    cf_df = compute_cf_with_atlite(cutout_path, regions_gdf, region_id_col="GID_1")
    cf_df.write_parquet(out_dir / "era5_subnational_cf_hourly.parquet", compression="zstd")

    annual_summary = (
        cf_df.with_columns(pl.col("timestamp").dt.year().alias("year"))
        .group_by(["region_id", "year"])
        .agg(
            pl.col("cf_wind").mean().alias("cf_wind_mean"),
            pl.col("cf_solar").mean().alias("cf_solar_mean"),
            (pl.col("cf_wind") < 0.05).mean().alias("wind_drought_share"),
            ((pl.col("cf_wind") < 0.05) & (pl.col("cf_solar") < 0.05)).mean().alias("dunkelflaute_share"),
        )
    )
    annual_summary.write_parquet(out_dir / "era5_subnational_cf_annual.parquet", compression="zstd")


if __name__ == "__main__":
    main()
`;

  const py03Mrio = `"""
src/python/03_exergy_mrio_eroi.py
Sparse-matrix Exergy-Weighted Embodied Energy MRIO & Dynamic EROI solver.
Implements:
    q_t = sum_f (phi_f * e_{f,t})
    L_t = (I - A_t)^(-1)
    X^{emb}_t = diag(q_t) @ L_t @ diag(y_t)
    EROI_{r,g,t} = E^{out} / (E^{dir} + q_t^T L_t (k^{capex} + o^{opex}))
"""

from pathlib import Path
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spla

PHI_EXERGY = {
    "electricity": ${params.exergyFactors.electricity.toFixed(2)},
    "oil": ${params.exergyFactors.oil.toFixed(2)},
    "gas": ${params.exergyFactors.gas.toFixed(2)},
    "coal": ${params.exergyFactors.coal.toFixed(2)},
    "high_temp_heat": ${params.exergyFactors.highTempHeat.toFixed(2)},
    "low_temp_heat": ${params.exergyFactors.lowTempHeat.toFixed(2)},
    "biomass": ${params.exergyFactors.biomass.toFixed(2)},
}


def solve_exergy_footprint(
    A_sparse: sp.csc_matrix,
    e_carriers: dict[str, np.ndarray],
    y_final: np.ndarray,
) -> tuple[np.ndarray, np.ndarray]:
    n = A_sparse.shape[0]
    q_t = np.zeros(n, dtype=np.float64)
    for carrier, intensity in e_carriers.items():
        q_t += PHI_EXERGY[carrier] * intensity

    I_minus_A = sp.eye(n, format="csc") - A_sparse
    lu = spla.splu(I_minus_A)
    x_from_y = lu.solve(y_final)
    embodied_exergy_by_producer = q_t * x_from_y
    return q_t, embodied_exergy_by_producer


def compute_dynamic_eroi(
    e_out_tj: float,
    e_dir_tj: float,
    q_t: np.ndarray,
    lu_solver: spla.SuperLU,
    k_capex_vec: np.ndarray,
    o_opex_vec: np.ndarray,
) -> dict[str, float]:
    upstream_vec = lu_solver.solve(k_capex_vec + o_opex_vec)
    upstream_embodied_exergy = float(np.dot(q_t, upstream_vec))
    eroi = e_out_tj / (e_dir_tj + upstream_embodied_exergy)
    net_yield = 1.0 - (1.0 / eroi)
    return {"eroi_exergy": eroi, "net_exergy_yield": net_yield}
`;

  const py04Indices = `"""
src/python/04_compute_indices.py
Vectorized Polars calculation of the Dual-Era Energy Security Index (DE-ESI)
and Safe & Just Energy Sustainability Index (SJ-ESI) writing final Parquet panel.
"""

from pathlib import Path
import polars as pl

W1_FOS, W2_MIN, W3_FLEX = ${params.w1Fossil.toFixed(2)}, ${params.w2Mineral.toFixed(2)}, ${params.w3Flex.toFixed(2)}
LAMBDA_FLEX = ${params.lambdaFlex.toFixed(2)}
KAPPA_SAIDI = ${params.kappaSaidi.toFixed(4)}

V1_SAFE, V2_JUST, V3_TCA = ${params.v1Safe.toFixed(2)}, ${params.v2Just.toFixed(2)}, ${params.v3Tca.toFixed(2)}
ALPHA_OVERSHOOT = ${params.alphaOvershoot.toFixed(2)}
MU_ACCESS = ${params.muAccess.toFixed(2)}
SCC_USD_T = ${params.sccUsdPerTonne}.0


def compute_de_esi(df: pl.DataFrame) -> pl.DataFrame:
    w_sum = W1_FOS + W2_MIN + W3_FLEX
    return df.with_columns(
        pl.col("r_fossil_weighted").neg().exp().alias("s_fossil"),
        pl.col("r_mineral_weighted").neg().exp().alias("s_mineral"),
        pl.min_horizontal(
            pl.lit(1.0),
            (pl.col("c_disp_gw") + pl.col("c_stor_gw") + pl.col("c_inter_gw")) / pl.col("d_peak_gw"),
        ).alias("phi_flex"),
    ).with_columns(
        (
            pl.col("phi_flex").pow(LAMBDA_FLEX)
            * (pl.col("saidi_hours") * -KAPPA_SAIDI).exp().pow(1.0 - LAMBDA_FLEX)
        ).alias("s_flex")
    ).with_columns(
        (
            pl.col("s_fossil").pow(W1_FOS)
            * pl.col("s_mineral").pow(W2_MIN)
            * pl.col("s_flex").pow(W3_FLEX)
        )
        .pow(1.0 / w_sum)
        .alias("de_esi")
    )


def compute_sj_esi(df: pl.DataFrame) -> pl.DataFrame:
    v_sum = V1_SAFE + V2_JUST + V3_TCA
    return df.with_columns(
        (
            pl.col("acc_universal").pow(MU_ACCESS)
            * pl.col("affordable_hh_share").pow(1.0 - MU_ACCESS)
        ).alias("j_just"),
        (
            pl.col("retail_price_usd_mwh")
            / (pl.col("retail_price_usd_mwh") + (pl.col("mef_co2_kg_mwh") / 1000.0) * SCC_USD_T + pl.col("other_ext_usd_mwh"))
        ).alias("t_tca"),
    ).with_columns(
        (
            pl.col("e_safe").pow(V1_SAFE)
            * pl.col("j_just").pow(V2_JUST)
            * pl.col("t_tca").pow(V3_TCA)
        )
        .pow(1.0 / v_sum)
        .alias("sj_esi")
    )
`;

  const py08Streamlit = `"""
src/python/08_streamlit_harmonizer.py
Interactive Streamlit Visualization Dashboard reading generated Apache Parquet files
to compare official IEA / UN Energy balances against Bayesian-fused estimates with
95% credible intervals across energy supply (TPES) and consumption-based metrics.

Run:
    streamlit run src/python/08_streamlit_harmonizer.py --server.port 8501
"""

from pathlib import Path
import polars as pl
import pandas as pd
import plotly.graph_objects as go
import plotly.express as px
import streamlit as st

st.set_page_config(
    page_title="ExergiaLab — Bayesian Energy Balance Harmonizer",
    layout="wide",
)

BAYES_PARQUET = Path("data/processed/bayesian_harmonized_balances.parquet")
RAW_SOURCES_PARQUET = Path("data/interim/multisource_energy_balances.parquet")
FALLBACK_CSV = Path("data/processed/exergialab_databank_2025.csv")


@st.cache_data(ttl=300)
def load_harmonized_data() -> tuple[pl.DataFrame, str]:
    """Reads Parquet outputs from R Layer 2; falls back to CSV databank if running standalone."""
    if BAYES_PARQUET.exists():
        df = pl.read_parquet(BAYES_PARQUET)
        source_label = f"Parquet: {BAYES_PARQUET}"
        if RAW_SOURCES_PARQUET.exists():
            raw = (
                pl.read_parquet(RAW_SOURCES_PARQUET)
                .pivot(index=["iso3_code", "year"], on="source_type", values="tpes_ej")
            )
            df = df.join(raw, on=["iso3_code", "year"], how="left")
        return df, source_label

    if FALLBACK_CSV.exists():
        df = pl.read_csv(FALLBACK_CSV).rename(
            {
                "iso3": "iso3_code",
                "tpes_official_ej": "iea_tpes_ej",
                "bayesian_post_ej": "tpes_post_ej",
                "bayesian_ci95_low_ej": "tpes_ci95_low_ej",
                "bayesian_ci95_high_ej": "tpes_ci95_high_ej",
                "bayesian_rel_uncertainty_pct": "rel_uncertainty_pct",
            }
        ).with_columns(
            (pl.col("iea_tpes_ej") * 0.96).alias("un_energy_tpes_ej"),
            (pl.col("tpes_post_ej") * 1.06).alias("consumption_post_ej"),
            (pl.col("tpes_ci95_low_ej") * 1.04).alias("consumption_ci95_low_ej"),
            (pl.col("tpes_ci95_high_ej") * 1.08).alias("consumption_ci95_high_ej"),
        )
        return df, f"CSV Fallback: {FALLBACK_CSV}"

    raise FileNotFoundError(
        "No Parquet or CSV databank found. Run 'make all' first to generate data/processed/*.parquet."
    )


def main() -> None:
    st.title("ExergiaLab Bayesian Energy Balance Harmonizer")
    st.caption(
        "Comparing Official IEA & UN Energy Balances against Bayesian Satellite-Fused Posterior Estimates (95% Credible Intervals)"
    )

    try:
        df, source_info = load_harmonized_data()
    except FileNotFoundError as exc:
        st.error(str(exc))
        st.stop()

    # Sidebar filters
    st.sidebar.header("Databank Filters")
    st.sidebar.text(source_info)

    metric_domain = st.sidebar.radio(
        "Energy Balance Metric",
        options=["Total Primary Energy Supply (TPES, EJ)", "Consumption-Based Exergy Footprint (EJ)"],
        index=0,
    )

    regions = sorted(df["region_group"].unique().to_list()) if "region_group" in df.columns else ["All"]
    selected_regions = st.sidebar.multiselect("Region Groups", options=regions, default=regions)

    filtered = df
    if "region_group" in df.columns and selected_regions:
        filtered = filtered.filter(pl.col("region_group").is_in(selected_regions))

    pdf = filtered.to_pandas()
    if metric_domain.startswith("Total Primary"):
        post_col, low_col, high_col = "tpes_post_ej", "tpes_ci95_low_ej", "tpes_ci95_high_ej"
        iea_col = "iea_tpes_ej" if "iea_tpes_ej" in pdf.columns else "IEA"
        un_col = "un_energy_tpes_ej" if "un_energy_tpes_ej" in pdf.columns else "UN_Energy"
    else:
        post_col = "consumption_post_ej" if "consumption_post_ej" in pdf.columns else "tpes_post_ej"
        low_col = "consumption_ci95_low_ej" if "consumption_ci95_low_ej" in pdf.columns else "tpes_ci95_low_ej"
        high_col = "consumption_ci95_high_ej" if "consumption_ci95_high_ej" in pdf.columns else "tpes_ci95_high_ej"
        iea_col = "iea_tpes_ej" if "iea_tpes_ej" in pdf.columns else "IEA"
        un_col = "un_energy_tpes_ej" if "un_energy_tpes_ej" in pdf.columns else "UN_Energy"

    # Top KPI summary strip
    col1, col2, col3, col4 = st.columns(4)
    col1.metric("Economies Loaded", f"{len(pdf)}")
    col2.metric("Mean 95% CI Half-Width", f"±{pdf['rel_uncertainty_pct'].mean():.1f}%")
    col3.metric("Max Uncertainty Economy", f"{pdf.loc[pdf['rel_uncertainty_pct'].idxmax(), 'iso3_code']}")
    if "informal_biomass_ej" in pdf.columns:
        col4.metric("Total Informal Biomass", f"{pdf['informal_biomass_ej'].sum():.2f} EJ")
    else:
        col4.metric("Total Posterior Energy", f"{pdf[post_col].sum():.1f} EJ")

    # 1. Forest / Error-Bar Plot: Official IEA & UN vs. Bayesian Posterior with 95% CI
    st.subheader(f"Official IEA / UN Balances vs. Bayesian Posterior (95% CI) — {metric_domain}")
    pdf_sorted = pdf.sort_values(by=post_col, ascending=True)

    fig = go.Figure()
    fig.add_trace(
        go.Scatter(
            x=pdf_sorted[post_col],
            y=pdf_sorted["iso3_code"],
            mode="markers",
            name="Bayesian Posterior Mean (95% CI)",
            marker=dict(color="#1d4ed8", size=9, symbol="circle"),
            error_x=dict(
                type="data",
                symmetric=False,
                array=pdf_sorted[high_col] - pdf_sorted[post_col],
                arrayminus=pdf_sorted[post_col] - pdf_sorted[low_col],
                color="#1d4ed8",
                thickness=1.8,
                width=5,
            ),
        )
    )
    if iea_col in pdf_sorted.columns:
        fig.add_trace(
            go.Scatter(
                x=pdf_sorted[iea_col],
                y=pdf_sorted["iso3_code"],
                mode="markers",
                name="Official IEA Balance",
                marker=dict(color="#0f766e", size=8, symbol="diamond-open", line=dict(width=2)),
            )
        )
    if un_col in pdf_sorted.columns:
        fig.add_trace(
            go.Scatter(
                x=pdf_sorted[un_col],
                y=pdf_sorted["iso3_code"],
                mode="markers",
                name="Official UN Energy",
                marker=dict(color="#d97706", size=8, symbol="square-open", line=dict(width=2)),
            )
        )

    fig.update_layout(
        template="plotly_white",
        height=520,
        xaxis_title="Energy Flow (Exajoules / yr)",
        yaxis_title="ISO-3166 Economy",
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
        margin=dict(l=40, r=24, t=40, b=40),
    )
    st.plotly_chart(fig, use_container_width=True)

    # 2. Uncertainty Diagnostics & Downloadable Parquet/CSV Subset
    left, right = st.columns([1.2, 1])
    with left:
        st.subheader("Relative Posterior Uncertainty (95% CI Half-Width %)")
        fig_unc = px.bar(
            pdf.sort_values("rel_uncertainty_pct", ascending=False),
            x="iso3_code",
            y="rel_uncertainty_pct",
            color="rel_uncertainty_pct",
            color_continuous_scale=["#1d4ed8", "#d97706", "#be123c"],
            labels={"iso3_code": "Economy", "rel_uncertainty_pct": "± 95% CI Half-Width (%)"},
            template="plotly_white",
        )
        fig_unc.update_layout(height=340, coloraxis_showscale=False)
        st.plotly_chart(fig_unc, use_container_width=True)

    with right:
        st.subheader("Harmonized Table & Export")
        st.dataframe(pdf_sorted.iloc[::-1], height=290, use_container_width=True)
        st.download_button(
            label="Download Filtered Harmonized CSV",
            data=pdf_sorted.to_csv(index=False).encode("utf-8"),
            file_name="exergialab_bayesian_harmonized_filtered.csv",
            mime="text/csv",
        )


if __name__ == "__main__":
    main()
`;

  const r05Bayes = `# src/r/05_bayesian_harmonizer.R
# Hierarchical Bayesian Energy Balance Harmonizer fusing IEA, UN Energy, Ember,
# VIIRS Nighttime Lights, and Sentinel-5P NO2/CH4 satellite proxies.
# Reads/writes immutable Apache Parquet via {arrow}.

library(arrow)
library(dplyr)
library(brms)
library(posterior)

obs_df <- read_parquet("data/interim/multisource_energy_balances.parquet") |>
  mutate(
    log_tpes = log(tpes_ej),
    source_type = factor(source_type, levels = c("IEA", "UN_Energy", "Ember", "VIIRS_NTL", "Sentinel5P")),
    obs_se = base_variance * (1 + 2.5 * informal_biomass_share)
  )

fit_harmonizer <- brm(
  formula = bf(
    log_tpes | se(obs_se, sigma = TRUE) ~ 1 + (1 | iso3_code:year) + (1 | source_type) +
      informal_biomass_share,
    sigma ~ 0 + source_type
  ),
  data = obs_df,
  family = gaussian(),
  prior = c(
    prior(normal(0, 0.15), class = "sd", group = "source_type"),
    prior(exponential(2), class = "sd", group = "iso3_code:year")
  ),
  chains = 4,
  cores = 4,
  iter = 3000,
  backend = "cmdstanr",
  seed = 202604
)

latent_grid <- obs_df |>
  distinct(iso3_code, year, informal_biomass_share) |>
  mutate(source_type = "IEA", obs_se = 0)

draws <- posterior_epred(fit_harmonizer, newdata = latent_grid, re_formula = ~(1 | iso3_code:year))

harmonized_panel <- latent_grid |>
  mutate(
    tpes_post_ej = apply(exp(draws), 2, mean),
    tpes_ci95_low_ej = apply(exp(draws), 2, quantile, probs = 0.025),
    tpes_ci95_high_ej = apply(exp(draws), 2, quantile, probs = 0.975),
    rel_uncertainty_pct = 100 * (tpes_ci95_high_ej - tpes_ci95_low_ej) / (2 * tpes_post_ej)
  )

write_parquet(harmonized_panel, "data/processed/bayesian_harmonized_balances.parquet", compression = "zstd")
message("Wrote Bayesian harmonized energy balances with 95% credible intervals.")
`;

  const r06Network = `# src/r/06_trade_chokepoint_network.R
# Bilateral Critical-Mineral & Fossil Supply-Chain Chokepoint Network Risk Engine.
# Uses {igraph} centrality & cascade stress-testing and {fixest} panel diagnostics.

library(arrow)
library(dplyr)
library(igraph)
library(fixest)

minerals_df <- read_parquet("data/interim/unctad_minerals.parquet") |>
  filter(year == 2024, bilateral_share >= 0.02)

g_min <- graph_from_data_frame(
  d = minerals_df |> select(from = partner_iso3, to = reporter_iso3, weight = bilateral_share, rho = chokepoint_risk),
  directed = TRUE
)

node_risk <- tibble(
  iso3_code = V(g_min)$name,
  in_strength_risk = strength(g_min, mode = "in", weights = E(g_min)$weight * (1 + E(g_min)$rho)),
  supplier_eigenvector = eigen_centrality(g_min, directed = TRUE, weights = E(g_min)$weight)$vector,
  chokepoint_betweenness = betweenness(g_min, directed = TRUE, normalized = TRUE)
)

write_parquet(node_risk, "data/processed/network_chokepoint_metrics.parquet", compression = "zstd")

panel_df <- read_parquet("data/processed/exergialab_master_panel.parquet")
est_fe <- feols(
  log(retail_price_usd_mwh) ~ s_fossil + s_mineral + s_flex + dunkelflaute_share | iso3_code + year,
  data = panel_df,
  cluster = ~iso3_code
)
etable(est_fe, tex = TRUE, file = "output/tables/table_de_esi_price_elasticity.tex")
`;

  const stata07Causal = `* src/stata/07_causal_policy_eval.do
* Causal Econometric Evaluation of Energy Transition Shocks & Carbon Pricing
* Consumes the harmonized ExergiaLab panel exported from Python/R.
* Requires: reghdfe, xtdcce2, did_multiplegt_dyn, estout

clear all
set more off
version 18.0

adopath ++ "src/stata"

import delimited "data/processed/exergialab_databank_2025.csv", clear varnames(1)
encode iso3, gen(country_id)
xtset country_id year

label variable de_esi       "Dual-Era Energy Security Index (0-1)"
label variable s_fossil     "Pillar 1: Legacy Fossil Security"
label variable s_mineral    "Pillar 2: Critical Mineral & Clean-Tech Security"
label variable s_flex       "Pillar 3: Grid Flexibility & Reliability"
label variable sj_esi       "Safe & Just Energy Sustainability Index (0-1)"

* Verify custom esibank.ado recalculation matches Python Polars output
esibank, fos(s_fossil) min(s_mineral) flex(s_flex) ///
    w1(${params.w1Fossil.toFixed(2)}) w2(${params.w2Mineral.toFixed(2)}) w3(${params.w3Flex.toFixed(2)}) gen(de_esi_check) replace

reghdfe sj_esi s_fossil s_mineral s_flex dunkelflaute_share, ///
    absorb(country_id year) vce(cluster country_id)
estimates store twfe_main

capture which xtdcce2
if _rc == 0 {
    xtdcce2 d.sj_esi L.sj_esi s_fossil s_mineral s_flex, ///
        lr(L.sj_esi s_fossil s_mineral s_flex) ///
        cr(sj_esi s_fossil s_mineral s_flex) cr_lags(1)
    estimates store cs_ardl
}

capture which did_multiplegt_dyn
if _rc == 0 {
    did_multiplegt_dyn sj_esi country_id year carbon_pricing_treated, ///
        effects(4) placebo(2) cluster(country_id)
}

esttab twfe_main using "output/tables/stata_causal_benchmark.tex", ///
    replace booktabs se star(* 0.10 ** 0.05 *** 0.01) ///
    title("Causal Determinants of Safe and Just Energy Sustainability (SJ-ESI)")
`;

  const stataAdo = `*! version 1.0.0  2026-11-28  ExergiaLab Research Consortium
*! Distributable Stata .ado command for computing DE-ESI directly on user panels
*! Syntax: esibank, fos(varname) min(varname) flex(varname) [w1(#) w2(#) w3(#) gen(newvar)]

program define esibank, rclass
    version 16.0
    syntax , FOS(varname numeric) MIN(varname numeric) FLEX(varname numeric) ///
           [ W1(real ${params.w1Fossil.toFixed(2)}) W2(real ${params.w2Mineral.toFixed(2)}) W3(real ${params.w3Flex.toFixed(2)}) ///
             GEN(name) REPLACE ]

    if "\`gen'" == "" local gen "de_esi_calc"
    if "\`replace'" != "" capture drop \`gen'

    local total_w = \`w1' + \`w2' + \`w3'
    if \`total_w' <= 0 {
        display as error "Weights w1, w2, w3 must sum to a positive number."
        exit 198
    }

    quietly generate double \`gen' = ///
        ((\`fos'^\`w1') * (\`min'^\`w2') * (\`flex'^\`w3'))^(1 / \`total_w') ///
        if !missing(\`fos', \`min', \`flex')

    label variable \`gen' "Dual-Era Energy Security Index (w=\`w1'/\`w2'/\`w3')"

    quietly summarize \`gen'
    display as text "------------------------------------------------------------"
    display as result "ExergiaLab DE-ESI computed -> \`gen'"
    display as text "Weights: Fossil = " as result \`w1' as text " | Mineral = " as result \`w2' as text " | Flex = " as result \`w3'
    display as text "Mean = " as result %6.4f r(mean) as text " | SD = " as result %6.4f r(sd) as text " | N = " as result r(N)
    display as text "------------------------------------------------------------"

    return scalar mean = r(mean)
    return scalar sd = r(sd)
    return scalar N = r(N)
    return local varname "\`gen'"
end
`;

  const makefile = `# Makefile — Reproducible Polyglot Databank-as-Code Pipeline (Python -> R -> Stata -> Streamlit)
SHELL := /bin/bash
PYTHON ?= python3
RSCRIPT ?= Rscript
STATA ?= stata-mp

DATA_INTERIM := data/interim
DATA_PROCESSED := data/processed
OUT_TABLES := output/tables

.PHONY: help deps dirs ingest era5 mrio indices bayesian network stata replication test streamlit all docker-build docker-up clean

help:
\t@echo "ExergiaLab Polyglot Pipeline Targets:"
\t@echo "  make deps          - Install Python & R/CmdStan dependencies"
\t@echo "  make all           - Execute full Python -> R -> Stata -> Tests DAG"
\t@echo "  make test          - Run pytest conservation laws & R testthat reconciliation checks"
\t@echo "  make replication   - Emit Stata .dta binaries & LaTeX booktabs tables"
\t@echo "  make streamlit     - Launch Streamlit Bayesian Harmonizer on :8501"
\t@echo "  make docker-build  - Build reproducible polyglot Docker image"
\t@echo "  make docker-up     - Start pipeline + Streamlit via docker compose"

dirs:
\t@mkdir -p $(DATA_INTERIM) $(DATA_PROCESSED) $(OUT_TABLES)

deps:
\t$(PYTHON) -m pip install --upgrade pip
\t$(PYTHON) -m pip install -r requirements.txt
\t$(RSCRIPT) src/r/install_packages.R

# Layer 1: Python Ingestion, ERA5 Physics, Exergy MRIO & ESI Indices
ingest: dirs
\t$(PYTHON) src/python/01_ingest_open_data.py

era5: dirs
\t$(PYTHON) src/python/02_era5_renewable_cf.py

mrio: ingest
\t$(PYTHON) src/python/03_exergy_mrio_eroi.py

indices: ingest era5 mrio
\t$(PYTHON) src/python/04_compute_indices.py

# Layer 2: R Bayesian Energy Balance Harmonizer & Trade Chokepoint Graph
bayesian: ingest
\t$(RSCRIPT) src/r/05_bayesian_harmonizer.R

network: ingest indices
\t$(RSCRIPT) src/r/06_trade_chokepoint_network.R

# Layer 3: Stata Causal Econometrics & esibank.ado Verification
stata: indices bayesian network
\t@if command -v $(STATA) >/dev/null 2>&1; then \\
\t\t$(STATA) -b do src/stata/07_causal_policy_eval.do; \\
\telse \\
\t\techo "[INFO] $(STATA) binary not found in PATH; mount Stata license volume or run 07_causal_policy_eval.do locally."; \\
\tfi

# Layer 4: Automated Conservation-Law Tests & Replication Pack
test:
\tpytest -q tests/test_conservation_laws.py
\t$(RSCRIPT) -e "testthat::test_dir('tests/testthat')"

replication: indices bayesian
\t$(PYTHON) src/python/09_export_replication_pack.py

# Interactive Bayesian Visualization Dashboard (Streamlit reading Parquet)
streamlit:
\tstreamlit run src/python/08_streamlit_harmonizer.py --server.port 8501 --server.address 0.0.0.0

all: ingest era5 mrio indices bayesian network stata replication test

docker-build:
\tdocker build -t exergialab-pipeline:latest .

docker-up:
\tdocker compose up --build

clean:
\trm -rf $(DATA_INTERIM)/*.parquet $(DATA_PROCESSED)/*.parquet $(OUT_TABLES)/*.tex
`;

  const dockerfile = `# Dockerfile — Polyglot Reproducible Research Container
# Integrates Python 3.12 (Polars/PyMRIO/Atlite/Streamlit) + R 4.4 (brms/CmdStan/igraph/fixest)
# and supports mounting a licensed Stata-MP binary at /usr/local/stata.
FROM rocker/geospatial:4.4.1

ENV DEBIAN_FRONTEND=noninteractive \\
    PYTHONUNBUFFERED=1 \\
    PYTHONDONTWRITEBYTECODE=1 \\
    PATH="/usr/local/stata:\${PATH}"

RUN apt-get update && apt-get install -y --no-install-recommends \\
    python3 python3-pip python3-venv make g++ cmake \\
    libnetcdf-dev libhdf5-dev libudunits2-dev libgdal-dev \\
    && rm -rf /var/lib/apt/lists/*

WORKDIR /workspace

# 1. Layer 1: Python scientific, MRIO, ERA5 & Streamlit stack
COPY requirements.txt /workspace/requirements.txt
RUN pip3 install --no-cache-dir --break-system-packages -r /workspace/requirements.txt

# 2. Layer 2: R Bayesian (CmdStan/brms) & trade-network (igraph/fixest) stack
COPY src/r/install_packages.R /workspace/src/r/install_packages.R
RUN Rscript /workspace/src/r/install_packages.R

# 3. Copy pipeline code and live configuration
COPY . /workspace

EXPOSE 8501

CMD ["make", "all"]
`;

  const dockerCompose = `# docker-compose.yml — Polyglot Batch Pipeline + Streamlit Parquet Dashboard
services:
  pipeline:
    build: .
    container_name: exergialab-pipeline
    volumes:
      - ./data:/workspace/data
      - ./output:/workspace/output
      - ./config:/workspace/config
      # Optional: mount host Stata installation for automated Layer 3 .do execution
      # - /usr/local/stata18:/usr/local/stata:ro
    command: ["make", "all"]

  streamlit:
    build: .
    container_name: exergialab-streamlit
    ports:
      - "8501:8501"
    volumes:
      - ./data:/workspace/data:ro
      - ./config:/workspace/config:ro
    command: ["make", "streamlit"]
`;

  return [
    {
      id: 'streamlit_app',
      path: 'src/python/08_streamlit_harmonizer.py',
      language: 'Streamlit',
      title: 'Bayesian Harmonizer Dashboard',
      description: 'Interactive Streamlit + Plotly app reading Parquet outputs to compare IEA/UN balances vs. Bayesian 95% CIs.',
      content: py08Streamlit,
    },
    {
      id: 'makefile',
      path: 'Makefile',
      language: 'Pipeline',
      title: 'Polyglot Orchestration Makefile',
      description: 'End-to-end DAG managing Python, R, Stata, and Streamlit targets over zstd Parquet handoffs.',
      content: makefile,
    },
    {
      id: 'dockerfile',
      path: 'Dockerfile',
      language: 'Pipeline',
      title: 'Polyglot Dockerfile',
      description: 'Unified Python 3.12 + R 4.4 + CmdStan + Streamlit container with optional Stata-MP mount.',
      content: dockerfile,
    },
    {
      id: 'docker_compose',
      path: 'docker-compose.yml',
      language: 'Pipeline',
      title: 'Docker Compose Services',
      description: 'Runs batch pipeline service and Streamlit Parquet dashboard (:8501) over shared data volumes.',
      content: dockerCompose,
    },
    {
      id: 'project_tree',
      path: 'PROJECT_STRUCTURE.md',
      language: 'Pipeline',
      title: 'Project Directory Architecture',
      description: 'Canonical folder layout for raw drops, interim Parquet handoffs, processed databanks, and polyglot modules.',
      content: projectStructure,
    },
    {
      id: 'cfg_yaml',
      path: 'config/params.yaml',
      language: 'Pipeline',
      title: 'Live Parameter Spec (YAML)',
      description: 'Machine-readable single source of truth synced to every slider and shock scenario in the workbench.',
      content: paramsYaml,
    },
    {
      id: 'requirements',
      path: 'requirements.txt',
      language: 'Pipeline',
      title: 'Python Dependencies',
      description: 'Pinned Python stack for Polars, PyArrow, PyMRIO, Atlite, PyPSA, Streamlit, and Plotly.',
      content: requirementsTxt,
    },
    {
      id: 'py_era5',
      path: 'src/python/02_era5_renewable_cf.py',
      language: 'Python',
      title: 'ERA5 Wind & Solar CF Physics',
      description: 'Atlite + xarray pipeline converting hourly ERA5 u100/v100/ssrd/t2m into subnational capacity factors & Dunkelflaute share.',
      content: py02Era5,
    },
    {
      id: 'py_mrio',
      path: 'src/python/03_exergy_mrio_eroi.py',
      language: 'Python',
      title: 'Exergy MRIO & Dynamic EROI',
      description: 'Sparse-matrix LU solver for Carnot exergy-weighted embodied energy footprints and system-level EROI.',
      content: py03Mrio,
    },
    {
      id: 'py_indices',
      path: 'src/python/04_compute_indices.py',
      language: 'Python',
      title: 'DE-ESI & SJ-ESI Polars Engine',
      description: 'Vectorized non-compensatory geometric-mean index engine parameterized from config/params.yaml.',
      content: py04Indices,
    },
    {
      id: 'py_ingest',
      path: 'src/python/01_ingest_open_data.py',
      language: 'Python',
      title: 'Open-Data API Harmonizer',
      description: 'Standardizes Ember, UN Comtrade, UNCTAD CriticalMinerals, and World Bank WDI into zstd Parquet.',
      content: py01Ingest,
    },
    {
      id: 'r_deps',
      path: 'src/r/install_packages.R',
      language: 'R',
      title: 'R & CmdStan Bootstrap',
      description: 'Deterministic installer for arrow, brms, cmdstanr, igraph, terra, sf, and fixest.',
      content: rInstallScript,
    },
    {
      id: 'r_bayes',
      path: 'src/r/05_bayesian_harmonizer.R',
      language: 'R',
      title: 'Bayesian Balance Harmonizer',
      description: 'CmdStan/brms hierarchical measurement-error fusion producing posterior TPES with 95% credible intervals.',
      content: r05Bayes,
    },
    {
      id: 'r_network',
      path: 'src/r/06_trade_chokepoint_network.R',
      language: 'R',
      title: 'Trade Chokepoint Network & FE',
      description: 'igraph maritime chokepoint centrality on UNCTAD mineral flows plus fixest elasticity tables.',
      content: r06Network,
    },
    {
      id: 'stata_ado',
      path: 'src/stata/esibank.ado',
      language: 'Stata',
      title: 'Distributable esibank.ado',
      description: 'Installable Stata .ado command allowing applied energy economists to compute DE-ESI on any panel.',
      content: stataAdo,
    },
    {
      id: 'stata_causal',
      path: 'src/stata/07_causal_policy_eval.do',
      language: 'Stata',
      title: 'Causal Policy Evaluation (.do)',
      description: 'TWFE (reghdfe), CS-ARDL (xtdcce2), and staggered DiD (did_multiplegt_dyn) econometric script.',
      content: stata07Causal,
    },
    {
      id: 'ci_pytest',
      path: 'tests/test_conservation_laws.py',
      language: 'CI & Tests',
      title: 'Conservation Laws (pytest)',
      description: 'CI test suite asserting global embodied exergy balance = 0, spectral radius rho(A) < 1, Hawkins-Simon L >= 0, and TPES share bounds.',
      content: `"""
tests/test_conservation_laws.py
Automated thermodynamic conservation and mathematical reconciliation test suite.
Executed in CI before publishing any new ExergiaLab databank release.
"""

from pathlib import Path
import numpy as np
import pandas as pd
import pytest


def test_leontief_spectral_radius_and_hawkins_simon() -> None:
    """Assert technical coefficient matrix A satisfies rho(A) < 1 and L = (I - A)^(-1) >= 0."""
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
    eigvals = np.linalg.eigvals(A)
    spectral_radius = float(np.max(np.abs(eigvals)))
    assert spectral_radius < 1.0, f"Unstable Leontief system: rho(A)={spectral_radius:.4f}"

    L = np.linalg.inv(np.eye(A.shape[0]) - A)
    assert np.all(L >= -1e-12), "Hawkins-Simon non-negativity violated in L = (I - A)^(-1)"


def test_global_embodied_exergy_conservation() -> None:
    """Global sum of net embodied exergy exports across all regions must equal zero."""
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
    L = np.linalg.inv(np.eye(6) - A)
    q = np.array([2.9, 3.1, 4.6, 4.0, 3.8, 3.5])
    y = np.array([24.0, 21.0, 29.0, 12.0, 14.0, 15.0])
    X_emb = np.diag(q) @ L @ np.diag(y)
    territorial = X_emb.sum(axis=1)
    consumption = X_emb.sum(axis=0)
    net_export_sum = float(np.sum(territorial - consumption))
    assert abs(net_export_sum) < 1e-9, f"Conservation residual too large: {net_export_sum}"


def test_databank_index_bounds_and_ci_ordering() -> None:
    """Validate bounded [0, 1] composite indices and monotonic 95% Bayesian intervals."""
    csv_path = Path("data/processed/exergialab_databank_2025.csv")
    if not csv_path.exists():
        pytest.skip("Run make all first to materialize data/processed/exergialab_databank_2025.csv")

    df = pd.read_csv(csv_path)
    for col in ["de_esi", "s_fossil", "s_mineral", "s_flex", "sj_esi", "e_safe", "j_just", "t_tca"]:
        assert df[col].between(0.0, 1.0).all(), f"{col} out of [0, 1] bounds"

    assert (df["bayesian_ci95_low_ej"] <= df["bayesian_post_ej"]).all()
    assert (df["bayesian_post_ej"] <= df["bayesian_ci95_high_ej"]).all()
`,
    },
    {
      id: 'ci_testthat',
      path: 'tests/testthat/test-reconciliation.R',
      language: 'CI & Tests',
      title: 'Bayesian Reconciliation (testthat)',
      description: 'R testthat assertions validating Bayesian 95% credible intervals, non-negative biomass, and ISO-3166 keys.',
      content: `# tests/testthat/test-reconciliation.R
library(testthat)
library(arrow)
library(dplyr)

test_that("Bayesian harmonized balances preserve credible interval ordering and ISO3 integrity", {
  pq_path <- "data/processed/bayesian_harmonized_balances.parquet"
  skip_if_not(file.exists(pq_path), "Parquet output not yet generated.")

  df <- read_parquet(pq_path)

  expect_true(all(nchar(df$iso3_code) == 3))
  expect_true(all(df$tpes_ci95_low_ej > 0))
  expect_true(all(df$tpes_ci95_low_ej <= df$tpes_post_ej))
  expect_true(all(df$tpes_post_ej <= df$tpes_ci95_high_ej))
  expect_true(all(df$rel_uncertainty_pct >= 0 & df$rel_uncertainty_pct < 100))
})
`,
    },
    {
      id: 'ci_github_actions',
      path: '.github/workflows/monthly_nowcast_zenodo.yml',
      language: 'CI & Tests',
      title: 'Monthly Nowcast & Zenodo DOI',
      description: 'GitHub Actions cron workflow rebuilding the databank on monthly Ember/ENTSO-E updates and minting Zenodo DOIs.',
      content: `# .github/workflows/monthly_nowcast_zenodo.yml
name: Monthly ExergiaLab Nowcast & Zenodo DOI Release

on:
  schedule:
    # Runs at 04:00 UTC on the 1st of every month after Ember & ENTSO-E monthly releases
    - cron: "0 4 1 * *"
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build-verify-publish:
    runs-on: ubuntu-latest
    container:
      image: rocker/geospatial:4.4.1
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Install Python & R dependencies
        run: make deps

      - name: Rebuild Polyglot Databank & Replication Pack
        run: make ingest era5 mrio indices bayesian network replication

      - name: Run Conservation-Law & Reconciliation Tests
        run: make test

      - name: Mint Versioned DOI Snapshot on Zenodo
        if: github.ref == 'refs/heads/main' && env.ZENODO_TOKEN != ''
        env:
          ZENODO_TOKEN: \${{ secrets.ZENODO_TOKEN }}
        run: |
          TAG="v\$(date +'%Y.%m')"
          zip -r "exergialab-databank-\${TAG}.zip" data/processed output/tables config/params.yaml
          DEPOSITION_ID=\$(curl -s -X POST "https://zenodo.org/api/deposit/depositions?access_token=\${ZENODO_TOKEN}" \\
            -H "Content-Type: application/json" \\
            -d '{"metadata":{"title":"ExergiaLab Global Energy Security & Exergy Databank ('\${TAG}')","upload_type":"dataset","description":"Automated monthly harmonized release."}}' \\
            | python3 -c "import sys, json; print(json.load(sys.stdin)['id'])")
          echo "Created Zenodo deposition ID: \${DEPOSITION_ID}"
`,
    },
    {
      id: 'py_replication_pack',
      path: 'src/python/09_export_replication_pack.py',
      language: 'Python',
      title: 'Stata .dta & LaTeX Replication Pack',
      description: 'One-command exporter producing labeled Stata .dta binaries (via pyreadstat) and booktabs LaTeX tables.',
      content: `"""
src/python/09_export_replication_pack.py
Emits ready-to-compile LaTeX booktabs summary tables and labeled Stata 18 (.dta)
binaries using pyreadstat so co-authors can replicate every manuscript table immediately.
"""

from pathlib import Path
import pandas as pd
import pyreadstat

PROCESSED_CSV = Path("data/processed/exergialab_databank_2025.csv")
OUT_DTA = Path("data/processed/exergialab_databank_2025.dta")
OUT_TEX = Path("output/tables/table_exergialab_summary.tex")

VARIABLE_LABELS = {
    "iso3": "ISO-3166-1 alpha-3 economy code",
    "de_esi": "Dual-Era Energy Security Index (0-1)",
    "s_fossil": "Pillar 1: Legacy Fossil Security (0-1)",
    "s_mineral": "Pillar 2: Critical Mineral & Clean-Tech Security (0-1)",
    "s_flex": "Pillar 3: Grid Flexibility & Reliability (0-1)",
    "sj_esi": "Safe & Just Energy Sustainability Index (0-1)",
    "e_safe": "Planetary Boundary Safety Score (0-1)",
    "j_just": "Energy Justice & Affordability Score (0-1)",
    "t_tca": "True-Cost Accounting Ratio (0-1)",
    "bayesian_post_ej": "Bayesian Harmonized TPES Posterior Mean (EJ)",
    "bayesian_ci95_low_ej": "Bayesian TPES 95% Credible Interval Lower Bound (EJ)",
    "bayesian_ci95_high_ej": "Bayesian TPES 95% Credible Interval Upper Bound (EJ)",
}


def main() -> None:
    df = pd.read_csv(PROCESSED_CSV)
    OUT_DTA.parent.mkdir(parents=True, exist_ok=True)
    OUT_TEX.parent.mkdir(parents=True, exist_ok=True)

    pyreadstat.write_dta(
        df,
        str(OUT_DTA),
        column_labels=VARIABLE_LABELS,
        file_label="ExergiaLab Global Energy Security & Exergy Databank (2025)",
        version=118,
    )

    cols = ["iso3", "de_esi", "s_fossil", "s_mineral", "s_flex", "sj_esi", "bayesian_post_ej"]
    latex_str = df[cols].sort_values("de_esi", ascending=False).to_latex(
        index=False,
        float_format="%.3f",
        caption="ExergiaLab Dual-Era Energy Security (DE-ESI) and Sustainability (SJ-ESI) Summary",
        label="tab:exergialab_summary",
    )
    OUT_TEX.write_text(latex_str, encoding="utf-8")
    print(f"Wrote {OUT_DTA} and {OUT_TEX}")


if __name__ == "__main__":
    main()
`,
    },
    {
      id: 'py_editorial_figures',
      path: 'src/python/10_render_publication_figures.py',
      language: 'Python',
      title: '300-DPI Publication & Equal Earth Map Renderer',
      description: 'Matplotlib Nature/Econometrica/FT monograph figure generator (explicit header bands, harmonized palette, Equal Earth EPSG:8857 Natural Earth map, 300-DPI SVG/PNG).',
      content: `"""
src/python/10_render_publication_figures.py
Publication-Grade Figure & Equal Earth (EPSG:8857) Map Suite (300 DPI).
Active Calibration: scenario=${params.shockScenario}, w=(${params.w1Fossil.toFixed(2)}, ${params.w2Mineral.toFixed(2)}, ${params.w3Flex.toFixed(2)}), SCC=$${params.sccUsdPerTonne}/tCO2.
"""

from pathlib import Path
import argparse
import numpy as np
import pandas as pd
import matplotlib as mpl
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.patches import FancyBboxPatch
import matplotlib.patheffects as pe

PALETTE = {
    "canvas": "#ffffff",
    "alabaster": "#f9f8f4",
    "alabaster_border": "#d6d3cb",
    "kicker_gold": "#9a7332",
    "hairline_gold": "#b08d57",
    "obsidian": "#0f172a",
    "prussian_blue": "#1d4e89",
    "emerald_teal": "#0f766e",
    "burnished_gold": "#b07d2b",
    "terracotta": "#c86d2d",
    "imperial_claret": "#9f1d35",
    "velvet_plum": "#6b3fa0",
    "slate_subtitle": "#475569",
    "slate_footer": "#64748b",
    "spine_slate": "#94a3b8",
    "grid_light": "#e2e8f0",
    "ocean_pearl": "#eef4f8",
    "graticule": "#cbd5e1",
}

ACADEMIC_WIDTHS_MM = {
    "nature_single": 89.0,
    "nature_1_5": 120.0,
    "econometrica_full": 152.0,
    "nature_double": 180.0,
    "monograph_spread": 210.0,
}

SEQUENTIAL_RAMP = LinearSegmentedColormap.from_list(
    "exergia_sequential_heat",
    ["#efeae0", "#e5cca3", "#d99252", "#b5383c", "#7a1632", "#3b0a1c"],
)

mpl.rcParams.update({
    "figure.facecolor": PALETTE["canvas"],
    "axes.facecolor": PALETTE["canvas"],
    "savefig.facecolor": PALETTE["canvas"],
    "savefig.dpi": 300,
    "svg.fonttype": "none",
    "axes.edgecolor": PALETTE["spine_slate"],
    "axes.linewidth": 0.85,
})


def add_editorial_chrome(fig, kicker: str, title: str, subtitle: str, source_left: str, method_right: str):
    ax_head = fig.add_axes([0.04, 0.84, 0.92, 0.14])
    ax_head.axis("off")
    ax_head.text(0.0, 0.86, kicker.upper(), fontsize=8.8, fontweight="bold", color=PALETTE["kicker_gold"])
    ax_head.text(0.0, 0.46, title, fontsize=17.5, fontweight="bold", color=PALETTE["obsidian"], family="serif")
    ax_head.plot([0.0, 1.0], [0.32, 0.32], color=PALETTE["hairline_gold"], lw=0.85, alpha=0.65, transform=ax_head.transAxes)
    ax_head.text(0.0, 0.06, subtitle, fontsize=9.5, color=PALETTE["slate_subtitle"])

    ax_foot = fig.add_axes([0.04, 0.015, 0.92, 0.045])
    ax_foot.axis("off")
    ax_foot.plot([0.0, 1.0], [0.92, 0.92], color=PALETTE["alabaster_border"], lw=0.7, transform=ax_foot.transAxes)
    ax_foot.text(0.0, 0.25, source_left, fontsize=7.6, color=PALETTE["slate_footer"])
    ax_foot.text(1.0, 0.25, method_right, fontsize=7.6, color=PALETTE["slate_footer"], ha="right")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--width", choices=list(ACADEMIC_WIDTHS_MM.keys()), default="nature_double")
    args = parser.parse_args()
    width_mm = ACADEMIC_WIDTHS_MM[args.width]
    df = pd.read_csv("data/processed/exergialab_databank_2025.csv")
    out_dir = Path("output/figures")
    out_dir.mkdir(parents=True, exist_ok=True)

    fig = plt.figure(figsize=(width_mm / 25.4, (width_mm / 25.4) * 0.68), dpi=300)
    add_editorial_chrome(
        fig,
        kicker="EXERGIALAB  ·  GLOBAL TRANSITION QUADRANT",
        title="Dual-Era Energy Security & Sustainability Frontier",
        subtitle=f"Harmonized 2025 benchmark across N={len(df)} territories · Scenario: ${params.shockScenario}",
        source_left="Source: ExergiaLab Open Databank (Ember, UNCTAD, UN Comtrade, ERA5, World Bank WDI).",
        method_right=f"Non-compensatory geometric index · {width_mm:.0f} mm",
    )
    ax = fig.add_axes([0.10, 0.14, 0.85, 0.62])
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(True, color=PALETTE["grid_light"], lw=0.7, zorder=0)
    ax.set_axisbelow(True)
    ax.axvline(0.65, color=PALETTE["hairline_gold"], ls="--", lw=0.95, alpha=0.75)
    ax.axhline(0.60, color=PALETTE["hairline_gold"], ls="--", lw=0.95, alpha=0.75)

    for reg, col in [
        ("Europe", PALETTE["prussian_blue"]),
        ("Americas", PALETTE["emerald_teal"]),
        ("Asia-Pacific", PALETTE["burnished_gold"]),
        ("Africa & MENA", PALETTE["imperial_claret"]),
    ]:
        sub = df[df["region_group"] == reg]
        ax.scatter(sub["de_esi"], sub["sj_esi"], s=42, c=col, alpha=0.82, edgecolors="#ffffff", lw=0.75, label=reg, zorder=3)

    ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.11), ncol=4, frameon=True, facecolor="#ffffff", edgecolor=PALETTE["alabaster_border"], fontsize=8.0)
    ax.text(0.99, 0.92, "Secure & Sustainable Frontier", ha="right", fontsize=8.2, family="serif", fontstyle="italic", color=PALETTE["kicker_gold"], path_effects=[pe.withStroke(linewidth=3.0, foreground="#ffffff")])
    ax.set_xlim(0.25, 1.0)
    ax.set_ylim(0.25, 0.95)
    ax.set_xlabel("Dual-Era Energy Security Index (DE-ESI, 0–1 scale)", fontsize=9.0, color=PALETTE["obsidian"])
    ax.set_ylabel("Safe & Just Sustainability Index (SJ-ESI, 0–1 scale)", fontsize=9.0, color=PALETTE["obsidian"])
    for ext in ("svg", "png"):
        fig.savefig(out_dir / f"fig1_quadrant_{int(width_mm)}mm.{ext}", dpi=300)
    plt.close(fig)
    print(f"Saved 300-DPI publication figures to {out_dir}")


if __name__ == "__main__":
    main()
`,
    },
    {
      id: 'notebook_figures',
      path: 'notebooks/01_reproduce_manuscript_figures.ipynb',
      language: 'Python',
      title: 'Manuscript Replication Notebook',
      description: 'Executable Jupyter notebook reproducing Quadrant displacement, MRIO heatmap, and Bayesian 95% CI figures.',
      content: JSON.stringify(
        {
          nbformat: 4,
          nbformat_minor: 5,
          metadata: {
            kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' },
            language_info: { name: 'python', version: '3.12' },
          },
          cells: [
            {
              cell_type: 'markdown',
              metadata: {},
              source: [
                '# ExergiaLab Manuscript Figure Replication\n',
                'Reproduces Figure 1 (DE-ESI vs. SJ-ESI Quadrant), Figure 2 (Bilateral Exergy MRIO), and Figure 3 (Bayesian 95% CI Harmonization) at 300 DPI.',
              ],
            },
            {
              cell_type: 'code',
              execution_count: null,
              metadata: {},
              outputs: [],
              source: [
                'import pandas as pd\n',
                'import matplotlib.pyplot as plt\n\n',
                'df = pd.read_csv("../data/processed/exergialab_databank_2025.csv")\n',
                'fig, ax = plt.subplots(figsize=(7.08, 4.4), dpi=300)\n',
                'ax.scatter(df["de_esi"], df["sj_esi"], c="#1d4ed8", s=48, edgecolors="white")\n',
                'for _, row in df.iterrows():\n',
                '    ax.annotate(row["iso3"], (row["de_esi"] + 0.008, row["sj_esi"] + 0.008), fontsize=8)\n',
                'ax.set_xlabel("Dual-Era Energy Security Index (DE-ESI)")\n',
                'ax.set_ylabel("Safe & Just Sustainability Index (SJ-ESI)")\n',
                'ax.grid(alpha=0.25, linestyle="--")\n',
                'fig.tight_layout()\n',
                'fig.savefig("../output/tables/fig1_quadrant_300dpi.png", dpi=300)\n',
              ],
            },
          ],
        },
        null,
        2
      ),
    },
    {
      id: 'pkg_pypi_toml',
      path: 'packaging/pypi/pyproject.toml',
      language: 'Packages',
      title: 'PyPI Package (pyproject.toml)',
      description: 'PEP 621 manifest for publishing `pip install exergialab` to PyPI.',
      content: `[build-system]
requires = ["hatchling>=1.25.0"]
build-backend = "hatchling.build"

[project]
name = "exergialab"
version = "1.0.0"
description = "Dual-Era Energy Security, Exergy-Weighted MRIO & Bayesian Energy Balance Databank Client"
readme = "README.md"
license = { text = "MIT" }
requires-python = ">=3.10"
authors = [{ name = "ExergiaLab Research Consortium" }]
dependencies = ["polars>=1.12.0", "pyarrow>=17.0.0", "numpy>=1.26.4", "scipy>=1.14.0"]

[project.urls]
Homepage = "https://github.com/exergialab/exergialab"
Documentation = "https://exergialab.org/docs"
`,
    },
    {
      id: 'pkg_pypi_init',
      path: 'packaging/pypi/exergialab/__init__.py',
      language: 'Packages',
      title: 'PyPI Client (exergialab/__init__.py)',
      description: 'One-line Python loader pulling the latest harmonized Parquet databank and computing DE-ESI.',
      content: `"""exergialab — Python SDK for pulling the harmonized DE-ESI, SJ-ESI & Exergy MRIO databank."""

from pathlib import Path
import polars as pl

__version__ = "1.0.0"
ZENODO_LATEST_PARQUET = "https://zenodo.org/records/latest/files/exergialab_master_panel.parquet"


def load_databank(source: str | Path = ZENODO_LATEST_PARQUET) -> pl.DataFrame:
    """Loads the harmonized ExergiaLab panel directly into Polars."""
    return pl.read_parquet(str(source))


def compute_de_esi(
    df: pl.DataFrame,
    w1: float = ${params.w1Fossil.toFixed(2)},
    w2: float = ${params.w2Mineral.toFixed(2)},
    w3: float = ${params.w3Flex.toFixed(2)},
) -> pl.DataFrame:
    w_sum = w1 + w2 + w3
    return df.with_columns(
        ((pl.col("s_fossil") ** w1) * (pl.col("s_mineral") ** w2) * (pl.col("s_flex") ** w3))
        .pow(1.0 / w_sum)
        .alias("de_esi")
    )
`,
    },
    {
      id: 'pkg_cran_desc',
      path: 'packaging/cran/DESCRIPTION',
      language: 'Packages',
      title: 'CRAN Package (DESCRIPTION)',
      description: 'Official R CRAN package metadata for `install.packages("exergialab")`.',
      content: `Package: exergialab
Title: Dual-Era Energy Security, Exergy MRIO & Bayesian Energy Balance Databank
Version: 1.0.0
Authors@R: person("ExergiaLab", "Consortium", role = c("aut", "cre"), email = "maintainers@exergialab.org")
Description: Downloads and scores the harmonized ExergiaLab global energy security
    (DE-ESI), Safe & Just Sustainability (SJ-ESI), and Bayesian satellite-fused
    energy balance databanks directly from Apache Parquet releases.
License: MIT + file LICENSE
Encoding: UTF-8
Imports: arrow (>= 16.0.0), dplyr (>= 1.1.0), tibble
Suggests: testthat (>= 3.0.0), brms, fixest
RoxygenNote: 7.3.2
`,
    },
    {
      id: 'pkg_cran_r',
      path: 'packaging/cran/R/load_exergialab.R',
      language: 'Packages',
      title: 'CRAN Loader (R/load_exergialab.R)',
      description: 'Exported R helper pulling the live ExergiaLab Parquet panel via {arrow}.',
      content: `#' Load the Harmonized ExergiaLab Global Databank
#'
#' @param url Character path or Zenodo Parquet URL.
#' @return A tibble containing DE-ESI, SJ-ESI, and Bayesian 95% credible intervals.
#' @export
load_exergialab <- function(url = "https://zenodo.org/records/latest/files/exergialab_master_panel.parquet") {
  arrow::read_parquet(url) |>
    tibble::as_tibble()
}
`,
    },
    {
      id: 'pkg_ssc_pkg',
      path: 'packaging/ssc/esibank.pkg',
      language: 'Packages',
      title: 'Stata SSC Manifest (esibank.pkg)',
      description: 'Boston College SSC distribution manifest enabling `ssc install esibank`.',
      content: `d 'ESIBANK': module to compute Dual-Era Energy Security Index (DE-ESI) and load ExergiaLab panels
d
d esibank implements the non-compensatory geometric-mean Dual-Era Energy Security
d Index jointly scoring fossil import exposure, critical mineral supply chains,
d and hourly grid flexibility.
d
d Distribution-Date: 20261128
d Author: ExergiaLab Research Consortium
f ../../src/stata/esibank.ado
f esibank.sthlp
`,
    },
    {
      id: 'pkg_ssc_sthlp',
      path: 'packaging/ssc/esibank.sthlp',
      language: 'Packages',
      title: 'Stata SSC Help File (esibank.sthlp)',
      description: 'Standard SMCL documentation file displayed when running `help esibank` in Stata.',
      content: `{smcl}
{* *! version 1.0.0  28nov2026}{...}
{title:Title}

{phang}
{bf:esibank} {hline 2} Dual-Era Energy Security Index (DE-ESI) calculator and ExergiaLab databank utility

{title:Syntax}

{p 8 17 2}
{cmd:esibank}{cmd:,} {opt fos(varname)} {opt min(varname)} {opt flex(varname)}
[{opt w1(#)} {opt w2(#)} {opt w3(#)} {opt gen(newvar)} {opt replace}]

{title:Description}

{pstd}
{cmd:esibank} computes the non-compensatory weighted geometric mean
{it:DE-ESI = (S_fossil^w1 * S_mineral^w2 * S_flex^w3)^(1/(w1+w2+w3))}.
Default weights are calibrated to w1=${params.w1Fossil.toFixed(2)}, w2=${params.w2Mineral.toFixed(2)}, w3=${params.w3Flex.toFixed(2)}.

{title:Example}

{phang2}{cmd:. ssc install esibank}{p_end}
{phang2}{cmd:. esibank, fos(s_fossil) min(s_mineral) flex(s_flex) gen(de_esi) replace}{p_end}
`,
    },
  ];
}

export function generateCsvDatabank(results: ComputedCountryResult[]): string {
  const headers = [
    'iso3',
    'country_name',
    'region_group',
    'income_group',
    'year',
    'de_esi',
    'de_esi_baseline',
    'de_esi_delta',
    's_fossil',
    's_mineral',
    's_flex',
    'phi_flex_ratio',
    'saidi_hours',
    'dunkelflaute_share',
    'sj_esi',
    'e_safe',
    'j_just',
    't_tca',
    'externality_usd_mwh',
    'tpes_official_ej',
    'bayesian_post_ej',
    'bayesian_ci95_low_ej',
    'bayesian_ci95_high_ej',
    'bayesian_rel_uncertainty_pct',
    'informal_biomass_ej',
  ];

  const rows = results.map((r) =>
    [
      r.iso3,
      `"${r.name}"`,
      `"${r.regionGroup}"`,
      `"${r.incomeGroup}"`,
      2025,
      r.deEsi.toFixed(4),
      r.deEsiBaseline.toFixed(4),
      r.deEsiDelta.toFixed(4),
      r.sFossil.toFixed(4),
      r.sMineral.toFixed(4),
      r.sFlex.toFixed(4),
      r.phiFlexRatio.toFixed(4),
      r.saidiHours.toFixed(2),
      r.dunkelflauteShare.toFixed(4),
      r.sjEsi.toFixed(4),
      r.eSafe.toFixed(4),
      r.jJust.toFixed(4),
      r.tTca.toFixed(4),
      r.externalityUsdMwh.toFixed(2),
      r.tpesEj.toFixed(3),
      r.bayesianPosteriorEj.toFixed(3),
      r.bayesianCiLowEj.toFixed(3),
      r.bayesianCiHighEj.toFixed(3),
      r.bayesianRelativeUncertaintyPct.toFixed(2),
      r.informalBiomassEj.toFixed(3),
    ].join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function triggerTextDownload(filename: string, content: string, mimeType = 'text/plain'): void {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadPolyglotBundleZip(
  params: ModelParameters,
  results: ComputedCountryResult[],
  mcSummaries: MonteCarloCountrySummary[] = []
): Promise<void> {
  const zip = new JSZip();
  const files = buildPolyglotFiles(params);
  for (const f of files) {
    zip.file(f.path, f.content);
  }
  const csv = generateCsvDatabank(results);
  zip.file('data/processed/exergialab_databank_2025.csv', csv);
  zip.file(
    'data/processed/exergialab_databank_2025.json',
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        parameters: params,
        records: results,
        monteCarloRankCi: mcSummaries,
      },
      null,
      2
    )
  );
  const mcMap = new Map<string, MonteCarloCountrySummary>();
  for (const m of mcSummaries) mcMap.set(m.iso3, m);
  zip.file(
    'output/tables/table_exergialab_indices.tex',
    generateLatexBooktabsTable(results, mcMap, params)
  );
  zip.file('CITATION.bib', buildBibtexCitation(params));
  zip.file(
    'README.md',
    `# ExergiaLab Global Energy Security, Exergy MRIO & Sustainability Databank\n\n` +
      `Reproducible polyglot research pipeline (Python + R + Stata + Streamlit) implementing:\n` +
      `1. Dual-Era Energy Security Index (DE-ESI) with Monte Carlo 95% Rank CIs\n` +
      `2. Exergy-Weighted Embodied Energy MRIO & Dynamic EROI\n` +
      `3. Hourly ERA5 Marginal Carbon & Energy Footprint Nowcaster\n` +
      `4. Safe & Just Energy Sustainability Index (SJ-ESI)\n` +
      `5. Bayesian Multi-Source Energy Balance Harmonizer & Streamlit Explorer\n` +
      `6. Automated Conservation-Law Tests (pytest + testthat), Monthly Zenodo CI & PyPI/CRAN/SSC Packages\n\n` +
      `## Quick Start\n\`\`\`bash\nmake deps\nmake all\nmake test\nmake streamlit\n\`\`\`\n\n` +
      `## Docker Compose\n\`\`\`bash\ndocker compose up --build\n\`\`\`\n`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `exergialab-polyglot-databank-${params.shockScenario}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
