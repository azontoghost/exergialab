# ExergiaLab: Dual-Era Energy Security, Exergy MRIO & Sustainability Workbench

<a href="https://doi.org/10.5281/zenodo.24768655"><img src="public/badges/zenodo-doi.svg" alt="DOI: 10.5281/zenodo.24768655" width="216" height="20" /></a>

**Author:** Samuel Asumadu Sarkodie (Corresponding Author)  
**Affiliation:** Independent Researcher  
**Email:** asumadusarkodiesamuel@yahoo.com  
**ORCID:** https://orcid.org/0000-0001-5035-5983  
**Zenodo DOI:** https://doi.org/10.5281/zenodo.24768655  
**Live Interactive Workbench:** https://azontoghost.github.io/exergialab/  

---

## Overview

**ExergiaLab** is a polyglot (**Python + R + Stata**) research framework and interactive web workbench for computing, harmonizing, and testing four next-generation energy systems models over immutable **Apache Parquet** handoffs:

1. **Dual-Era Energy Security Index (DE-ESI):** Jointly scores legacy fossil import concentration & chokepoint risk ($S^{\text{fos}}$), clean-tech & critical mineral supply-chain vulnerability ($S^{\text{min}}$), and hourly grid flexibility & outage reliability ($S^{\text{flex}}$) via a non-compensatory geometric mean.
2. **Exergy-Weighted Embodied Energy MRIO & Dynamic System EROI:** Solves a sparse Leontief inverse ($\mathbf{L}_t = (\mathbf{I} - \mathbf{A}_t)^{-1}$) weighted by thermodynamic Carnot exergy quality factors ($\phi_f$) and evaluates net exergy yield ($\eta^{\text{net}} = 1 - \text{EROI}^{-1}$) across generation technologies including storage and grid reinforcement capex.
3. **Hourly ERA5 Marginal Footprint & Dunkelflaute Engine:** Converts Copernicus ERA5 100 m wind (`u100`, `v100`) and surface shortwave radiation (`ssrd`, `t2m`) into hourly renewable capacity factors and renewable drought (`dunkelflaute_share`) indicators.
4. **Safe & Just Energy Sustainability Index (SJ-ESI) & Bayesian Balance Harmonizer:** Combines planetary boundary compliance ($E^{\text{safe}}$), clean energy access & 10% affordability ($J^{\text{just}}$), and true-cost externality efficiency ($T^{\text{tca}}$), alongside a 4-chain hierarchical Bayesian energy balance harmonizer emitting 95% credible intervals.

---

## Repository Structure

```text
exergialab/
├── src/                        # Interactive React + TypeScript workbench
├── pipeline/
│   ├── config/params.yaml      # Central model, thermodynamic & MCMC parameters
│   ├── src/
│   │   ├── python/             # 01-04 ingestion/ERA5/MRIO/indices, 08-10 dashboard/export/figures
│   │   ├── r/                  # 05 Bayesian harmonizer & 06 igraph/fixest network model
│   │   └── stata/              # esibank.ado command & 07 causal panel econometrics
│   ├── packaging/              # PyPI, CRAN, and Stata SSC distributions
│   └── tests/                  # pytest conservation laws & R testthat reconciliation
└── package.json                # Web workbench scripts
```

---

## Quick Reproduction

### Polyglot Databank Pipeline
From `pipeline/`:
1. `python src/python/01_ingest_open_data.py` — Ingest OWID/Energy Institute/Ember, Global Carbon Project, World Bank WDI/WGI, and UN Comtrade/UNCTAD bilateral trade data.
2. `python src/python/02_era5_renewable_cf.py` — Fetch hourly Copernicus ERA5 weather reanalysis and compute wind/solar capacity factors & Dunkelflaute shares.
3. `python src/python/03_exergy_mrio_eroi.py` — Solve sparse Exergy MRIO and Dynamic System EROI.
4. `python src/python/04_compute_indices.py` — Compute DE-ESI and SJ-ESI across 2000–2024.
5. `Rscript src/r/05_bayesian_harmonizer.R` — Run 4-chain hierarchical Bayesian energy balance assimilation and emit 95% credible intervals.
6. `Rscript src/r/06_trade_chokepoint_network.R` — Compute directed trade-chokepoint `igraph` centrality and `fixest` panel models.
7. `python src/python/09_export_replication_pack.py` — Export labeled Stata `.dta` panel and LaTeX tables.
8. `StataMP-64.exe /e do src/stata/07_causal_policy_eval.do` — Verify `esibank.ado` cross-language parity and estimate panel fixed-effects/dynamic shock models.
9. `pytest tests/test_conservation_laws.py` and `Rscript -e "testthat::test_dir('tests/testthat')"` — Verify all thermodynamic conservation laws and Bayesian reconciliation invariants.

### Interactive Web Workbench
```bash
npm install
npm run dev
```

---

## Citation

> Sarkodie, S. A. (2026). *ExergiaLab: Polyglot Global Energy Security, Carnot Exergy MRIO, Hourly ERA5 Dispatch, and Safe-Just Sustainability Framework (v1.1.2-code)* (Version v1.1.2-code) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.24768655

```bibtex
@software{sarkodie_2026_exergialab,
  author       = {Sarkodie, Samuel Asumadu},
  title        = {{ExergiaLab: Polyglot Global Energy Security, Carnot Exergy MRIO, Hourly ERA5 Dispatch, and Safe-Just Sustainability Framework (v1.1.2-code)}},
  year         = 2026,
  publisher    = {Zenodo},
  version      = {v1.1.2-code},
  doi          = {10.5281/zenodo.24768655},
  url          = {https://doi.org/10.5281/zenodo.24768655}
}
```
