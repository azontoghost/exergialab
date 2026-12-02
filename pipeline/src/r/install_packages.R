# src/r/install_packages.R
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

if (!requireNamespace("cmdstanr", quietly = TRUE)) {
  install.packages("cmdstanr", repos = c("https://stan-dev.r-universe.dev", getOption("repos")))
}

if (is.null(tryCatch(cmdstanr::cmdstan_path(), error = function(e) NULL))) {
  cmdstanr::install_cmdstan(cores = max(1, parallel::detectCores() - 1))
}

message("All R & CmdStan dependencies verified.")
