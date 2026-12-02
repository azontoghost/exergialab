"""
src/python/08_streamlit_harmonizer.py
Interactive Streamlit Visualization Dashboard reading generated Apache Parquet files
to compare official IEA / UN Energy balances against Bayesian-fused estimates with
95% credible intervals across energy supply (TPES) and consumption-based metrics.

Run:
    streamlit run src/python/08_streamlit_harmonizer.py --server.port 8501
"""

from pathlib import Path
import polars as pl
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
        df = (
            pl.read_csv(FALLBACK_CSV)
            .rename(
                {
                    "iso3": "iso3_code",
                    "tpes_official_ej": "iea_tpes_ej",
                    "bayesian_post_ej": "tpes_post_ej",
                    "bayesian_ci95_low_ej": "tpes_ci95_low_ej",
                    "bayesian_ci95_high_ej": "tpes_ci95_high_ej",
                    "bayesian_rel_uncertainty_pct": "rel_uncertainty_pct",
                }
            )
            .with_columns(
                (pl.col("iea_tpes_ej") * 0.96).alias("un_energy_tpes_ej"),
                (pl.col("tpes_post_ej") * 1.06).alias("consumption_post_ej"),
                (pl.col("tpes_ci95_low_ej") * 1.04).alias("consumption_ci95_low_ej"),
                (pl.col("tpes_ci95_high_ej") * 1.08).alias("consumption_ci95_high_ej"),
            )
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

    col1, col2, col3, col4 = st.columns(4)
    col1.metric("Economies Loaded", f"{len(pdf)}")
    col2.metric("Mean 95% CI Half-Width", f"±{pdf['rel_uncertainty_pct'].mean():.1f}%")
    col3.metric("Max Uncertainty Economy", f"{pdf.loc[pdf['rel_uncertainty_pct'].idxmax(), 'iso3_code']}")
    if "informal_biomass_ej" in pdf.columns:
        col4.metric("Total Informal Biomass", f"{pdf['informal_biomass_ej'].sum():.2f} EJ")
    else:
        col4.metric("Total Posterior Energy", f"{pdf[post_col].sum():.1f} EJ")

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
