# Makefile — Reproducible Polyglot Databank-as-Code Pipeline (Python -> R -> Stata -> Streamlit)
SHELL := /bin/bash
PYTHON ?= python3
RSCRIPT ?= Rscript
STATA ?= stata-mp

DATA_INTERIM := data/interim
DATA_PROCESSED := data/processed
OUT_TABLES := output/tables

.PHONY: help deps dirs ingest era5 mrio indices bayesian network stata replication test streamlit all docker-build docker-up clean

help:
	@echo "ExergiaLab Polyglot Pipeline Targets:"
	@echo "  make deps          - Install Python & R/CmdStan dependencies"
	@echo "  make all           - Execute full Python -> R -> Stata -> Tests DAG"
	@echo "  make test          - Run pytest conservation laws & R testthat reconciliation checks"
	@echo "  make replication   - Emit Stata .dta binaries & LaTeX booktabs tables"
	@echo "  make streamlit     - Launch Streamlit Bayesian Harmonizer on :8501"
	@echo "  make docker-build  - Build reproducible polyglot Docker image"
	@echo "  make docker-up     - Start pipeline + Streamlit via docker compose"

dirs:
	@mkdir -p $(DATA_INTERIM) $(DATA_PROCESSED) $(OUT_TABLES)

deps:
	$(PYTHON) -m pip install --upgrade pip
	$(PYTHON) -m pip install -r requirements.txt
	$(RSCRIPT) src/r/install_packages.R

# Layer 1: Python Ingestion, ERA5 Physics, Exergy MRIO & ESI Indices
ingest: dirs
	$(PYTHON) src/python/01_ingest_open_data.py

era5: dirs
	$(PYTHON) src/python/02_era5_renewable_cf.py

mrio: ingest
	$(PYTHON) src/python/03_exergy_mrio_eroi.py

indices: ingest era5 mrio
	$(PYTHON) src/python/04_compute_indices.py

# Layer 2: R Bayesian Energy Balance Harmonizer & Trade Chokepoint Graph
bayesian: ingest
	$(RSCRIPT) src/r/05_bayesian_harmonizer.R

network: ingest indices
	$(RSCRIPT) src/r/06_trade_chokepoint_network.R

# Layer 3: Stata Causal Econometrics & esibank.ado Verification
stata: indices bayesian network
	@if command -v $(STATA) >/dev/null 2>&1; then \
		$(STATA) -b do src/stata/07_causal_policy_eval.do; \
	else \
		echo "[INFO] $(STATA) binary not found in PATH; mount Stata license volume or run 07_causal_policy_eval.do locally."; \
	fi

# Layer 4: Automated Conservation-Law Tests, 300-DPI Publication Figures & Replication Pack
test:
	pytest -q tests/test_conservation_laws.py
	$(RSCRIPT) -e "testthat::test_dir('tests/testthat')"

figures: indices
	@mkdir -p output/figures
	$(PYTHON) src/python/10_render_publication_figures.py --width nature_double

replication: indices bayesian
	$(PYTHON) src/python/09_export_replication_pack.py

# Interactive Bayesian Visualization Dashboard (Streamlit reading Parquet)
streamlit:
	streamlit run src/python/08_streamlit_harmonizer.py --server.port 8501 --server.address 0.0.0.0

all: ingest era5 mrio indices bayesian network stata figures replication test

docker-build:
	docker build -t exergialab-pipeline:latest .

docker-up:
	docker compose up --build

clean:
	rm -rf $(DATA_INTERIM)/*.parquet $(DATA_PROCESSED)/*.parquet $(OUT_TABLES)/*.tex
