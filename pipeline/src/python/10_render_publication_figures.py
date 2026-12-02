"""
src/python/10_render_publication_figures.py
Publication-Grade 6-Figure Suite (SVG & PNG, silent 300 DPI rasterization) for ExergiaLab.

Writes to output/figures/:
    fig1_quadrant_<width>mm.{svg,png}
    fig2_exergy_eroi_<width>mm.{svg,png}
    fig3_bayesian_harmonization_<width>mm.{svg,png}
    fig4_era5_dunkelflaute_<width>mm.{svg,png}
    fig5_causal_event_study_<width>mm.{svg,png}
    fig6_sda_leakage_<width>mm.{svg,png}
"""

from __future__ import annotations

import argparse
from pathlib import Path

import matplotlib as mpl
import matplotlib.patheffects as pe
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[2]
INTERIM_DIR = BASE_DIR / "data" / "interim"
PROCESSED_DIR = BASE_DIR / "data" / "processed"
OUT_TABLES = BASE_DIR / "output" / "tables"
OUT_DIR = BASE_DIR / "output" / "figures"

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
    "slate_subtitle": "#475569",
    "slate_footer": "#64748b",
    "spine_slate": "#94a3b8",
    "grid_light": "#e2e8f0",
}

REGION_COLORS = {
    "Europe": PALETTE["prussian_blue"],
    "Americas": PALETTE["emerald_teal"],
    "Asia-Pacific": PALETTE["burnished_gold"],
    "Africa & MENA": PALETTE["imperial_claret"],
}

ACADEMIC_WIDTHS_MM = {
    "nature_single": 89.0,
    "nature_1_5": 120.0,
    "econometrica_full": 152.0,
    "nature_double": 180.0,
    "monograph_spread": 210.0,
}

mpl.rcParams.update(
    {
        "figure.facecolor": PALETTE["canvas"],
        "axes.facecolor": PALETTE["canvas"],
        "savefig.facecolor": PALETTE["canvas"],
        "savefig.dpi": 300,
        "svg.fonttype": "none",
        "axes.edgecolor": PALETTE["spine_slate"],
        "axes.linewidth": 0.85,
        "font.family": "sans-serif",
    }
)


def mm_to_in(mm: float) -> float:
    return mm / 25.4


def add_figure_chrome(fig, kicker: str, title: str, subtitle: str, source_left: str, method_right: str) -> None:
    ax_head = fig.add_axes([0.05, 0.84, 0.90, 0.14])
    ax_head.set_xlim(0.0, 1.0)
    ax_head.set_ylim(0.0, 1.0)
    ax_head.axis("off")
    ax_head.text(0.0, 0.84, kicker.upper(), fontsize=7.6, fontweight="bold", color=PALETTE["kicker_gold"], transform=ax_head.transAxes)
    ax_head.text(0.0, 0.44, title, fontsize=10.4, fontweight="bold", color=PALETTE["obsidian"], family="serif", transform=ax_head.transAxes)
    ax_head.plot([0.0, 1.0], [0.27, 0.27], color=PALETTE["hairline_gold"], lw=0.85, alpha=0.65, transform=ax_head.transAxes)
    ax_head.text(0.0, 0.04, subtitle, fontsize=7.4, color=PALETTE["slate_subtitle"], transform=ax_head.transAxes)

    ax_foot = fig.add_axes([0.05, 0.01, 0.90, 0.045])
    ax_foot.set_xlim(0.0, 1.0)
    ax_foot.set_ylim(0.0, 1.0)
    ax_foot.axis("off")
    ax_foot.plot([0.0, 1.0], [0.88, 0.88], color=PALETTE["alabaster_border"], lw=0.7, transform=ax_foot.transAxes)
    ax_foot.text(0.0, 0.22, source_left, fontsize=6.4, color=PALETTE["slate_footer"], transform=ax_foot.transAxes)
    ax_foot.text(1.0, 0.22, method_right, fontsize=6.4, color=PALETTE["slate_footer"], ha="right", transform=ax_foot.transAxes)


def save_both(fig, stem: str) -> None:
    for ext in ("svg", "png"):
        fig.savefig(OUT_DIR / f"{stem}.{ext}", dpi=300)
    plt.close(fig)


def render_fig1_quadrant(df: pd.DataFrame, width_mm: float) -> None:
    fig_w = mm_to_in(width_mm)
    fig_h = fig_w * 0.68
    fig = plt.figure(figsize=(fig_w, fig_h), dpi=300)
    n_sov = int(df["is_sovereign_tier"].sum()) if "is_sovereign_tier" in df.columns else len(df)
    add_figure_chrome(
        fig,
        kicker="EXERGIALAB · GLOBAL TRANSITION QUADRANT",
        title="Dual-Era Energy Security & Safe-Just Sustainability Frontier",
        subtitle=f"Sovereign tier highlighted (N={n_sov}, >=1M pop) over {len(df)} ISO-3 territories · Size = Bayesian TPES",
        source_left="Source: ExergiaLab Databank (OWID/EI, Ember, GCP, WB WDI/WGI, Comtrade, ERA5).",
        method_right=f"Non-compensatory geometric mean · {width_mm:.0f} mm",
    )

    ax = fig.add_axes([0.11, 0.17, 0.84, 0.58])
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(True, color=PALETTE["grid_light"], lw=0.65, zorder=0)
    ax.set_axisbelow(True)

    med_de = float(df["de_esi"].median())
    med_sj = float(df["sj_esi"].median())
    ax.axvline(med_de, color=PALETTE["hairline_gold"], ls="--", lw=0.9, alpha=0.75, zorder=1)
    ax.axhline(med_sj, color=PALETTE["hairline_gold"], ls="--", lw=0.9, alpha=0.75, zorder=1)

    for reg, col in REGION_COLORS.items():
        sub = df[df["region_group"] == reg]
        if sub.empty:
            continue
        is_sov = sub["is_sovereign_tier"] == 1 if "is_sovereign_tier" in sub.columns else pd.Series(True, index=sub.index)
        non_sov = sub[~is_sov]
        sov = sub[is_sov]
        if not non_sov.empty:
            ax.scatter(non_sov["de_esi"], non_sov["sj_esi"], s=18, c=col, alpha=0.28, edgecolors="none", zorder=2)
        if not sov.empty:
            sizes = 24.0 + 18.0 * np.sqrt(np.clip(sov["bayesian_post_ej"].fillna(0.1), 0.01, 200.0))
            ax.scatter(sov["de_esi"], sov["sj_esi"], s=sizes, c=col, alpha=0.84, edgecolors="#ffffff", lw=0.65, label=reg, zorder=3)

    landmarks = {"NOR", "DEU", "USA", "CHN", "IND", "JPN", "GBR", "FRA", "BRA", "ZAF", "NGA", "AUS", "KEN", "SAU"}
    for _, r in df[df["iso3_code"].isin(landmarks)].iterrows():
        ax.annotate(
            r["iso3_code"],
            (r["de_esi"], r["sj_esi"]),
            xytext=(4, 3),
            textcoords="offset points",
            fontsize=6.8,
            fontweight="bold",
            color=PALETTE["obsidian"],
            path_effects=[pe.withStroke(linewidth=2.2, foreground="#ffffff")],
            zorder=4,
        )

    ax.legend(loc="upper center", bbox_to_anchor=(0.5, 1.11), ncol=4, frameon=True, facecolor="#ffffff", edgecolor=PALETTE["alabaster_border"], fontsize=7.4)
    ax.set_xlim(max(0.15, df["de_esi"].min() - 0.04), min(1.0, df["de_esi"].max() + 0.04))
    ax.set_ylim(max(0.15, df["sj_esi"].min() - 0.04), min(1.0, df["sj_esi"].max() + 0.04))
    ax.set_xlabel("Dual-Era Energy Security Index (DE-ESI, 0-1 scale)", fontsize=8.5, color=PALETTE["obsidian"])
    ax.set_ylabel("Safe & Just Sustainability Index (SJ-ESI, 0-1 scale)", fontsize=8.5, color=PALETTE["obsidian"])
    ax.tick_params(labelsize=7.5)
    save_both(fig, f"fig1_quadrant_{int(width_mm)}mm")


def render_fig2_exergy_eroi(mrio_reg: pd.DataFrame, eroi_df: pd.DataFrame, width_mm: float) -> None:
    fig_w = mm_to_in(width_mm)
    fig_h = fig_w * 0.64
    fig = plt.figure(figsize=(fig_w, fig_h), dpi=300)
    add_figure_chrome(
        fig,
        kicker="EXERGIALAB · 41-REGION EXERGY MRIO & DYNAMIC EROI",
        title="Net Embodied Exergy Balance & Literature-Benchmarked System EROI",
        subtitle="Panel A: Largest net exporters & importers (EJ) · Panel B: Dynamic EROI vs. Brockway/Hall meta-ranges",
        source_left="Source: 41-Region Sparse-LU Exergy MRIO (residual < 1e-12) & Brockway et al. (2019).",
        method_right=f"Carnot-weighted Leontief inverse · {width_mm:.0f} mm",
    )

    ax1 = fig.add_axes([0.10, 0.17, 0.36, 0.58])
    ax2 = fig.add_axes([0.59, 0.17, 0.36, 0.58])

    reg_sub = mrio_reg[mrio_reg["region_iso3"] != "ROW"].copy()
    top_exp = reg_sub.nlargest(6, "net_exergy_exports_ej")
    top_imp = reg_sub.nsmallest(6, "net_exergy_exports_ej")
    reg_show = pd.concat([top_imp, top_exp]).drop_duplicates("region_iso3").sort_values("net_exergy_exports_ej")
    cols_a = [PALETTE["imperial_claret"] if v < 0 else PALETTE["emerald_teal"] for v in reg_show["net_exergy_exports_ej"]]
    ax1.barh(reg_show["region_iso3"], reg_show["net_exergy_exports_ej"], color=cols_a, height=0.65, zorder=3)
    ax1.axvline(0.0, color=PALETTE["obsidian"], lw=0.8, zorder=4)
    ax1.spines["top"].set_visible(False)
    ax1.spines["right"].set_visible(False)
    ax1.grid(axis="x", color=PALETTE["grid_light"], lw=0.6, zorder=0)
    ax1.set_title("A. Net Embodied Exergy Exports (EJ)", fontsize=8.4, fontweight="bold", color=PALETTE["obsidian"], loc="left")
    ax1.set_xlabel("Territorial minus Consumption Exergy (EJ)", fontsize=7.6)
    ax1.tick_params(labelsize=7.0)

    tech_order = eroi_df.groupby("technology", as_index=False)["eroi_dynamic"].median().sort_values("eroi_dynamic")
    ordered_techs = tech_order["technology"].tolist()
    pretty_labels = [t.replace("_", " ") for t in ordered_techs]
    med_buf, med_pou, lit_lo, lit_hi = [], [], [], []
    for t in ordered_techs:
        sub_t = eroi_df[eroi_df["technology"] == t]
        med_buf.append(sub_t["eroi_dynamic"].median())
        med_pou.append(sub_t["eroi_point_of_use"].median())
        lit_lo.append(sub_t["lit_eroi_low"].iloc[0])
        lit_hi.append(sub_t["lit_eroi_high"].iloc[0])

    y_pos = np.arange(len(ordered_techs))
    ax2.hlines(y_pos, lit_lo, lit_hi, color=PALETTE["alabaster_border"], lw=6.0, alpha=0.85, zorder=1, label="Literature range")
    ax2.scatter(med_pou, y_pos, color=PALETTE["burnished_gold"], marker="D", s=28, zorder=3, label="Point-of-use EROI")
    ax2.scatter(med_buf, y_pos, color=PALETTE["prussian_blue"], s=42, zorder=4, label="Grid-buffered (4h)")
    ax2.axvline(10.0, color=PALETTE["hairline_gold"], ls="--", lw=0.85, label="EROI = 10 threshold")
    ax2.set_yticks(y_pos)
    ax2.set_yticklabels(pretty_labels, fontsize=6.9)
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)
    ax2.grid(axis="x", color=PALETTE["grid_light"], lw=0.6, zorder=0)
    ax2.set_title("B. Dynamic System EROI vs. Literature", fontsize=8.4, fontweight="bold", color=PALETTE["obsidian"], loc="left")
    ax2.set_xlabel("Dynamic EROI (Exergy Out / Direct + Embodied In)", fontsize=7.6)
    ax2.legend(loc="lower right", fontsize=6.2, frameon=True, facecolor="#ffffff", edgecolor=PALETTE["alabaster_border"])
    ax2.tick_params(labelsize=7.0)

    save_both(fig, f"fig2_exergy_eroi_{int(width_mm)}mm")


def render_fig3_bayesian(bayes_df: pd.DataFrame, width_mm: float) -> None:
    fig_w = mm_to_in(width_mm)
    fig_h = fig_w * 0.62
    fig = plt.figure(figsize=(fig_w, fig_h), dpi=300)
    add_figure_chrome(
        fig,
        kicker="EXERGIALAB · 5-CHANNEL BAYESIAN ENERGY BALANCE HARMONIZER",
        title="Posterior Primary Energy Balances & 95% Credible Intervals (2023/2024)",
        subtitle="5-channel GMRF assimilation: OWID/EI, WB/IEA, Ember-implied, GCP CO2-biomass & Satellite VIIRS/Flaring",
        source_left="Source: ExergiaLab 5-Channel R Bayesian Harmonizer (max split R-hat < 1.02).",
        method_right=f"4 MCMC chains · 95% Credible Intervals · {width_mm:.0f} mm",
    )

    latest = bayes_df.sort_values("year").groupby("iso3_code", as_index=False).tail(1)
    focus_isos = ["USA", "IND", "DEU", "JPN", "BRA", "GBR", "ZAF", "NGA", "KEN", "IDN", "VNM", "ETH"]
    sub = latest[latest["iso3_code"].isin(focus_isos)].sort_values("tpes_post_ej", ascending=True).reset_index(drop=True)

    ax = fig.add_axes([0.11, 0.17, 0.84, 0.58])
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(axis="x", color=PALETTE["grid_light"], lw=0.65, zorder=0)

    y_pos = np.arange(len(sub))
    xerr_low = np.maximum(0.0, sub["tpes_post_ej"] - sub["tpes_ci95_low_ej"])
    xerr_high = np.maximum(0.0, sub["tpes_ci95_high_ej"] - sub["tpes_post_ej"])

    ax.errorbar(
        sub["tpes_post_ej"], y_pos, xerr=[xerr_low, xerr_high],
        fmt="o", color=PALETTE["obsidian"], ecolor=PALETTE["prussian_blue"],
        elinewidth=1.8, capsize=3.0, markersize=5.0, label="Bayesian Posterior ± 95% CI", zorder=4,
    )
    ax.scatter(sub["tpes_ch1_owid"], y_pos + 0.17, marker="s", s=22, color=PALETTE["emerald_teal"], label="OWID / EI", zorder=3)
    ax.scatter(sub["tpes_ch3_ember"], y_pos - 0.17, marker="^", s=24, color=PALETTE["burnished_gold"], label="Ember Implied", zorder=3)
    ax.scatter(sub["tpes_ch4_structural"], y_pos + 0.06, marker="D", s=20, color=PALETTE["imperial_claret"], alpha=0.85, label="CO2 + Biomass", zorder=3)
    ax.scatter(sub["tpes_ch5_satellite"], y_pos - 0.06, marker="*", s=34, color=PALETTE["terracotta"], alpha=0.9, label="Satellite VIIRS/Flaring", zorder=3)

    ax.set_xscale("log")
    ax.set_yticks(y_pos)
    ax.set_yticklabels(sub["iso3_code"], fontsize=7.5, fontweight="bold")
    ax.set_xlabel("Total Primary Energy Supply (Exajoules, log scale)", fontsize=8.3, color=PALETTE["obsidian"])
    ax.legend(loc="lower right", ncol=2, fontsize=6.5, frameon=True, facecolor="#ffffff", edgecolor=PALETTE["alabaster_border"])
    ax.tick_params(labelsize=7.3)
    save_both(fig, f"fig3_bayesian_harmonization_{int(width_mm)}mm")


def render_fig4_hourly_distortion(era5_df: pd.DataFrame, load_shocks: pd.DataFrame, width_mm: float) -> None:
    fig_w = mm_to_in(width_mm)
    fig_h = fig_w * 0.63
    fig = plt.figure(figsize=(fig_w, fig_h), dpi=300)
    add_figure_chrome(
        fig,
        kicker="EXERGIALAB · COPERNICUS ERA5 HOURLY MERIT-ORDER DISPATCH (2024)",
        title="Hourly Renewable Physics & 24/7 AI Data-Center Footprint Distortion",
        subtitle="Panel A: Wind vs. solar CF & Dunkelflaute (36 zones) · Panel B: Hourly MEF vs. annual-average error",
        source_left="Source: Copernicus ERA5 (316,224 hourly obs) & Ember fuel stack merit-order dispatch.",
        method_right=f"Merit-order dispatch · {width_mm:.0f} mm",
    )

    ax1 = fig.add_axes([0.10, 0.17, 0.37, 0.58])
    ax1.spines["top"].set_visible(False)
    ax1.spines["right"].set_visible(False)
    ax1.grid(True, color=PALETTE["grid_light"], lw=0.6, zorder=0)
    sc = ax1.scatter(
        era5_df["cf_solar_mean"] * 100.0,
        era5_df["cf_wind_mean"] * 100.0,
        c=era5_df["dunkelflaute_share"] * 100.0,
        cmap="YlOrRd",
        s=36,
        edgecolors=PALETTE["obsidian"],
        linewidths=0.5,
        zorder=3,
    )
    for _, r in era5_df[era5_df["iso3_code"].isin(["DNK", "GBR", "USA", "DEU", "CHL", "SAU", "IND", "MYS", "NOR", "CHN"])].iterrows():
        ax1.annotate(
            r["iso3_code"],
            (r["cf_solar_mean"] * 100.0, r["cf_wind_mean"] * 100.0),
            xytext=(3.0, 2.0),
            textcoords="offset points",
            fontsize=6.0,
            path_effects=[pe.withStroke(linewidth=1.8, foreground="#ffffff")],
            zorder=4,
        )
    ax1.set_title("A. ERA5 CF & Dunkelflaute (%)", fontsize=8.3, fontweight="bold", color=PALETTE["obsidian"], loc="left")
    ax1.set_xlabel("Mean Solar PV CF (%)", fontsize=7.5)
    ax1.set_ylabel("Mean 100m Wind CF (%)", fontsize=7.5)
    ax1.tick_params(labelsize=7.0)

    ax2 = fig.add_axes([0.57, 0.17, 0.38, 0.58])
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)
    ax2.grid(axis="x", color=PALETTE["grid_light"], lw=0.6, zorder=0)
    ai = load_shocks[load_shocks["load_archetype"] == "AI_DataCenter_24x7"].set_index("iso3_code")
    h2 = load_shocks[load_shocks["load_archetype"] == "Green_H2_Flexible"].set_index("iso3_code")
    focus = ["NOR", "FRA", "BRA", "GBR", "ESP", "DEU", "USA", "CHN", "IND", "AUS", "JPN", "ZAF"]
    focus = [c for c in focus if c in ai.index]
    y_p = np.arange(len(focus))
    ax2.barh(y_p - 0.18, [ai.loc[c, "distortion_pct"] for c in focus], height=0.34, color=PALETTE["imperial_claret"], label="24/7 AI Data Center", zorder=3)
    ax2.barh(y_p + 0.18, [h2.loc[c, "distortion_pct"] for c in focus], height=0.34, color=PALETTE["emerald_teal"], label="Flexible Green H2", zorder=3)
    ax2.axvline(0.0, color=PALETTE["obsidian"], lw=0.8)
    ax2.set_yticks(y_p)
    ax2.set_yticklabels(focus, fontsize=7.0, fontweight="bold")
    ax2.set_title("B. Hourly MEF vs. Annual-Avg Error (%)", fontsize=8.3, fontweight="bold", color=PALETTE["obsidian"], loc="left")
    ax2.set_xlabel("(Hourly MEF - Annual EF) / Annual EF (%)", fontsize=7.5)
    ax2.legend(loc="lower right", fontsize=6.4, frameon=True, facecolor="#ffffff", edgecolor=PALETTE["alabaster_border"])
    ax2.tick_params(labelsize=7.0)

    save_both(fig, f"fig4_era5_dunkelflaute_{int(width_mm)}mm")


def render_fig5_causal(es_df: pd.DataFrame, sun_df: pd.DataFrame, width_mm: float) -> None:
    fig_w = mm_to_in(width_mm)
    fig_h = fig_w * 0.60
    fig = plt.figure(figsize=(fig_w, fig_h), dpi=300)
    att = float(sun_df["overall_att"].iloc[0])
    se = float(sun_df["overall_att_se"].iloc[0])
    add_figure_chrome(
        fig,
        kicker="EXERGIALAB · QUASI-EXPERIMENTAL CAUSAL IDENTIFICATION",
        title="2022 Energy-Shock Event Study & Staggered Carbon-Pricing ATT",
        subtitle=f"Panel A: High vs. low fossil-IDR DE-ESI dynamics (ref=2021) · Panel B: Sun & Abraham ATT = +{att:.3f} (SE={se:.3f})",
        source_left="Source: ExergiaLab 217-economy panel (2000-2024), clustered SEs in R fixest.",
        method_right=f"Event study & sunab DiD · {width_mm:.0f} mm",
    )

    ax1 = fig.add_axes([0.11, 0.17, 0.36, 0.58])
    ax1.spines["top"].set_visible(False)
    ax1.spines["right"].set_visible(False)
    ax1.grid(True, color=PALETTE["grid_light"], lw=0.6, zorder=0)
    ax1.axhline(0.0, color=PALETTE["obsidian"], lw=0.8)
    ax1.axvline(2021.5, color=PALETTE["hairline_gold"], ls="--", lw=0.9)
    yerr1 = [es_df["estimate"] - es_df["ci95_low"], es_df["ci95_high"] - es_df["estimate"]]
    ax1.errorbar(es_df["year"], es_df["estimate"], yerr=yerr1, fmt="o-", color=PALETTE["imperial_claret"], capsize=3, lw=1.6, ms=4.5, zorder=3)
    ax1.set_title("A. 2022 Shock Event Study (DE-ESI)", fontsize=8.3, fontweight="bold", color=PALETTE["obsidian"], loc="left")
    ax1.set_xlabel("Calendar Year (ref = 2021)", fontsize=7.5)
    ax1.set_ylabel("Coefficient ± 95% CI", fontsize=7.5)
    ax1.tick_params(labelsize=7.0)

    ax2 = fig.add_axes([0.59, 0.17, 0.36, 0.58])
    ax2.spines["top"].set_visible(False)
    ax2.spines["right"].set_visible(False)
    ax2.grid(True, color=PALETTE["grid_light"], lw=0.6, zorder=0)
    ax2.axhline(0.0, color=PALETTE["obsidian"], lw=0.8)
    ax2.axvline(-0.5, color=PALETTE["hairline_gold"], ls="--", lw=0.9)
    yerr2 = [sun_df["estimate"] - sun_df["ci95_low"], sun_df["ci95_high"] - sun_df["estimate"]]
    ax2.errorbar(sun_df["rel_year"], sun_df["estimate"], yerr=yerr2, fmt="s-", color=PALETTE["emerald_teal"], capsize=2.8, lw=1.6, ms=4.0, zorder=3)
    ax2.set_title("B. Carbon Pricing DiD (True-Cost Eff.)", fontsize=8.3, fontweight="bold", color=PALETTE["obsidian"], loc="left")
    ax2.set_xlabel("Years Relative to Carbon Pricing Adoption", fontsize=7.5)
    ax2.tick_params(labelsize=7.0)

    save_both(fig, f"fig5_causal_event_study_{int(width_mm)}mm")


def render_fig6_sda(sda_df: pd.DataFrame, width_mm: float) -> None:
    fig_w = mm_to_in(width_mm)
    fig_h = fig_w * 0.60
    fig = plt.figure(figsize=(fig_w, fig_h), dpi=300)
    add_figure_chrome(
        fig,
        kicker="EXERGIALAB · STRUCTURAL DECOMPOSITION ANALYSIS (2005–2024)",
        title="Drivers of Consumption-Based Embodied Exergy Change Across Major Economies",
        subtitle="Exact Dietzenbacher-Los polar decomposition (EJ): Intensity, Trade-Structure & Final-Demand effects",
        source_left="Source: ExergiaLab 41-Region Sparse-LU Exergy MRIO (exact SDA residual < 1e-12).",
        method_right=f"Polar SDA (2005-2024) · {width_mm:.0f} mm",
    )

    sub = sda_df[sda_df["region_iso3"] != "ROW"].copy()
    sub["abs_tot"] = sub["delta_total_ej"].abs()
    sub = sub.nlargest(12, "abs_tot").sort_values("delta_total_ej")

    ax = fig.add_axes([0.11, 0.17, 0.84, 0.58])
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.grid(axis="x", color=PALETTE["grid_light"], lw=0.6, zorder=0)

    y_p = np.arange(len(sub))
    h = 0.24
    ax.barh(y_p - h, sub["delta_intensity_ej"], height=h, color=PALETTE["emerald_teal"], label="Exergy Intensity Effect", zorder=3)
    ax.barh(y_p, sub["delta_structure_ej"], height=h, color=PALETTE["burnished_gold"], label="Trade Structure Effect", zorder=3)
    ax.barh(y_p + h, sub["delta_demand_ej"], height=h, color=PALETTE["prussian_blue"], label="Final Demand Effect", zorder=3)
    ax.scatter(sub["delta_total_ej"], y_p, color=PALETTE["obsidian"], marker="D", s=26, label="Net Total Change (2005-2024)", zorder=4)
    ax.axvline(0.0, color=PALETTE["obsidian"], lw=0.8)

    ax.set_yticks(y_p)
    ax.set_yticklabels(sub["region_iso3"], fontsize=7.4, fontweight="bold")
    ax.set_xlabel("Change in Consumption-Based Embodied Exergy (EJ)", fontsize=8.2)
    ax.legend(loc="lower right", fontsize=6.8, frameon=True, facecolor="#ffffff", edgecolor=PALETTE["alabaster_border"])
    ax.tick_params(labelsize=7.2)
    save_both(fig, f"fig6_sda_leakage_{int(width_mm)}mm")


def main() -> None:
    parser = argparse.ArgumentParser(description="Render 6 publication figures for ExergiaLab.")
    parser.add_argument("--width", choices=list(ACADEMIC_WIDTHS_MM.keys()), default="nature_double")
    args = parser.parse_args()

    width_mm = ACADEMIC_WIDTHS_MM[args.width]
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    df_cs = pd.read_csv(PROCESSED_DIR / "exergialab_databank_2024.csv")
    mrio_reg = pd.read_parquet(PROCESSED_DIR / "exergy_mrio_regional_summary.parquet")
    eroi_df = pd.read_parquet(PROCESSED_DIR / "dynamic_eroi_by_tech.parquet")
    bayes_df = pd.read_parquet(PROCESSED_DIR / "bayesian_harmonized_balances.parquet")
    era5_df = pd.read_parquet(INTERIM_DIR / "era5_subnational_cf_annual.parquet")
    load_shocks = pd.read_parquet(PROCESSED_DIR / "load_shock_counterfactuals.parquet")
    es_df = pd.read_csv(OUT_TABLES / "event_study_2022_shock.csv")
    sun_df = pd.read_csv(OUT_TABLES / "sunab_carbon_pricing.csv")
    sda_df = pd.read_parquet(PROCESSED_DIR / "exergy_sda_decomposition.parquet")

    render_fig1_quadrant(df_cs, width_mm)
    render_fig2_exergy_eroi(mrio_reg, eroi_df, width_mm)
    render_fig3_bayesian(bayes_df, width_mm)
    render_fig4_hourly_distortion(era5_df, load_shocks, width_mm)
    render_fig5_causal(es_df, sun_df, width_mm)
    render_fig6_sda(sda_df, width_mm)
    print(f"Rendered 6 publication figures (SVG & PNG, {width_mm:.0f} mm) -> {OUT_DIR}")


if __name__ == "__main__":
    main()
