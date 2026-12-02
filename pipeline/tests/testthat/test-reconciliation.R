# tests/testthat/test-reconciliation.R
lib_local <- "C:/Users/asuma/.gemini/antigravity/scratch/exergialab/pipeline/.r_lib"
if (dir.exists(lib_local)) {
  .libPaths(c(lib_local, .libPaths()))
}

library(testthat)
library(arrow)
library(dplyr)
library(jsonlite)

base_dir <- if (file.exists("data/processed/bayesian_harmonized_balances.parquet")) "." else "C:/Users/asuma/.gemini/antigravity/scratch/exergialab/pipeline"

test_that("5-channel Bayesian harmonized balances preserve CI ordering, R-hat, and ISO3 integrity", {
  pq_path <- file.path(base_dir, "data/processed/bayesian_harmonized_balances.parquet")
  diag_path <- file.path(base_dir, "data/processed/bayesian_diagnostics.json")
  expect_true(file.exists(pq_path))
  expect_true(file.exists(diag_path))

  df <- read_parquet(pq_path)
  diag <- fromJSON(diag_path)

  expect_equal(diag$n_channels, 5L)
  expect_true("tpes_ch5_satellite" %in% names(df))
  expect_gte(length(unique(df$iso3_code)), 200L)
  expect_true(all(nchar(df$iso3_code) == 3L))
  expect_true(all(df$tpes_ci95_low_ej > 0))
  expect_true(all(df$tpes_ci95_low_ej <= df$tpes_post_ej))
  expect_true(all(df$tpes_post_ej <= df$tpes_ci95_high_ej))
  expect_true(all(df$rel_uncertainty_pct >= 0 & df$rel_uncertainty_pct < 100))
  expect_lt(diag$max_rhat, 1.05)
})

test_that("Trade chokepoint network and quasi-experimental causal tables are valid", {
  net <- read_parquet(file.path(base_dir, "data/processed/trade_chokepoint_network.parquet"))
  es <- read.csv(file.path(base_dir, "output/tables/event_study_2022_shock.csv"))
  sun <- read.csv(file.path(base_dir, "output/tables/sunab_carbon_pricing.csv"))

  expect_gte(nrow(net), 15L)
  expect_true(all(net$fossil_pagerank >= 0))
  expect_true(all(net$mineral_pagerank >= 0))
  expect_equal(nrow(es), 7L)
  expect_gt(sun$overall_att[1], 0.0)
  expect_lt(sun$overall_att_p[1], 0.01)

  adv_path <- file.path(base_dir, "output/tables/advanced_econometrics_summary.json")
  expect_true(file.exists(adv_path))
  adv <- fromJSON(adv_path)
  expect_gt(adv$bartik_iv$vre_full_dk$first_stage_f, 10.0)
  expect_lt(adv$bartik_iv$vre_full_dk$estimate, 0.0)
  expect_lt(adv$bartik_iv$vre_full_dk$p_dk, 1e-4)
})
