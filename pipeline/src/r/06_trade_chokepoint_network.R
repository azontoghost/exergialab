# src/r/06_trade_chokepoint_network.R
# Directed Trade-Chokepoint Network Centrality (igraph), Sovereign-Tier TWFE,
# 2022 Energy-Shock Event Study, and Sun & Abraham (2021) Staggered Carbon-Pricing DiD.

lib_local <- "C:/Users/asuma/.gemini/antigravity/scratch/exergialab/pipeline/.r_lib"
if (dir.exists(lib_local)) {
  .libPaths(c(lib_local, .libPaths()))
}

suppressPackageStartupMessages({
  library(arrow)
  library(dplyr)
  library(tidyr)
  library(igraph)
  library(fixest)
})

base_dir <- if (file.exists("data/processed/exergialab_master_panel.parquet")) "." else "C:/Users/asuma/.gemini/antigravity/scratch/exergialab/pipeline"
interim_dir <- file.path(base_dir, "data", "interim")
processed_dir <- file.path(base_dir, "data", "processed")
tables_dir <- file.path(base_dir, "output", "tables")
dir.create(tables_dir, recursive = TRUE, showWarnings = FALSE)

trade <- read_parquet(file.path(interim_dir, "bilateral_trade_chokepoints.parquet")) |>
  as_tibble()
panel <- read_parquet(file.path(processed_dir, "exergialab_master_panel.parquet")) |>
  as_tibble()

compute_layer_centrality <- function(df_cat, prefix) {
  edges <- df_cat |>
    group_by(exporter_iso3, importer_iso3) |>
    summarise(
      weight = sum(trade_value_musd, na.rm = TRUE),
      risk_wt = sum(trade_value_musd * combined_risk, na.rm = TRUE),
      .groups = "drop"
    ) |>
    filter(weight > 0, exporter_iso3 != importer_iso3)

  g <- graph_from_data_frame(edges, directed = TRUE)
  pr <- page_rank(g, directed = TRUE, weights = E(g)$weight)$vector
  betw <- betweenness(g, directed = TRUE, weights = 1.0 / pmax(E(g)$weight, 1.0), normalized = TRUE)
  indeg_w <- strength(g, mode = "in", weights = E(g)$weight)
  outdeg_w <- strength(g, mode = "out", weights = E(g)$weight)

  tibble(
    iso3_code = names(pr),
    !!paste0(prefix, "_pagerank") := as.numeric(pr),
    !!paste0(prefix, "_betweenness") := as.numeric(betw[names(pr)]),
    !!paste0(prefix, "_import_musd") := as.numeric(indeg_w[names(pr)]),
    !!paste0(prefix, "_export_musd") := as.numeric(outdeg_w[names(pr)])
  )
}

fos_net <- compute_layer_centrality(filter(trade, category == "fossil"), "fossil")
min_net <- compute_layer_centrality(filter(trade, category == "mineral"), "mineral")

cp_summary <- trade |>
  group_by(chokepoint, category) |>
  summarise(
    corridor_count = n(),
    total_flow_musd = sum(trade_value_musd, na.rm = TRUE),
    mean_chokepoint_risk = mean(chokepoint_risk, na.rm = TRUE),
    mean_combined_risk = mean(combined_risk, na.rm = TRUE),
    .groups = "drop"
  ) |>
  arrange(desc(total_flow_musd))

write.csv(cp_summary, file.path(processed_dir, "chokepoint_summary.csv"), row.names = FALSE)

net_full <- full_join(fos_net, min_net, by = "iso3_code") |>
  mutate(across(where(is.numeric), ~ replace_na(.x, 0.0)))

write_parquet(net_full, file.path(processed_dir, "trade_chokepoint_network.parquet"), compression = "zstd")

reg_df <- panel |>
  mutate(
    log_gdp_pc = log(pmax(wb_gdp_pc_ppp_2021, 500)),
    log_tpes = log(pmax(bayesian_post_ej, 1e-4)),
    carbon_int_scaled = coalesce(carbon_intensity_elec, 400) / 1000.0,
    cohort_sunab = ifelse(carbon_pricing_cohort == 0L, 10000L, as.integer(carbon_pricing_cohort))
  ) |>
  filter(!is.na(de_esi), !is.na(sj_esi), !is.na(ren_share), !is.na(fossil_idr), !is.na(log_gdp_pc))

# 1. Full-sample TWFE
m1_de <- feols(de_esi ~ ren_share + fossil_idr + vre_share + log_gdp_pc | iso3_code + year,
               data = reg_df, cluster = ~iso3_code)
m2_sj <- feols(sj_esi ~ de_esi + ren_share + clean_access_score + carbon_int_scaled + log_gdp_pc | iso3_code + year,
               data = reg_df, cluster = ~iso3_code)

# 2. Sovereign-Tier (>=1M pop & >=80% directly observed) Sensitivity TWFE
sov_df <- filter(reg_df, is_sovereign_tier == 1L)
m3_de_sov <- feols(de_esi ~ ren_share + fossil_idr + vre_share + log_gdp_pc | iso3_code + year,
                   data = sov_df, cluster = ~iso3_code)
m4_sj_sov <- feols(sj_esi ~ de_esi + ren_share + clean_access_score + carbon_int_scaled + log_gdp_pc | iso3_code + year,
                   data = sov_df, cluster = ~iso3_code)

extract_tidy <- function(mod, model_name) {
  ct <- coeftable(mod)
  tibble(
    model = model_name,
    term = rownames(ct),
    estimate = ct[, "Estimate"],
    std_error = ct[, "Std. Error"],
    t_stat = ct[, "t value"],
    p_value = ct[, "Pr(>|t|)"],
    n_obs = nobs(mod),
    r2_within = as.numeric(r2(mod, "wr2"))
  )
}

res_tbl <- bind_rows(
  extract_tidy(m1_de, "TWFE_DE_ESI_Full"),
  extract_tidy(m2_sj, "TWFE_SJ_ESI_Full"),
  extract_tidy(m3_de_sov, "TWFE_DE_ESI_SovereignTier"),
  extract_tidy(m4_sj_sov, "TWFE_SJ_ESI_SovereignTier")
)
write.csv(res_tbl, file.path(tables_dir, "fixest_panel_results.csv"), row.names = FALSE)

# 3. 2022 Energy-Shock Event Study (2018-2024, ref = 2021)
es_df <- filter(reg_df, year >= 2018)
es_mod <- feols(de_esi ~ i(year, high_fossil_idr, ref = 2021) + ren_share + log_gdp_pc | iso3_code + year,
                data = es_df, cluster = ~iso3_code)
es_ct <- coeftable(es_mod)
es_rows <- rownames(es_ct)
yr_idx <- grepl("^year::", es_rows)
es_tbl <- tibble(
  year = as.integer(sub("^year::([0-9]+):.*$", "\\1", es_rows[yr_idx])),
  estimate = es_ct[yr_idx, "Estimate"],
  std_error = es_ct[yr_idx, "Std. Error"],
  ci95_low = estimate - 1.96 * std_error,
  ci95_high = estimate + 1.96 * std_error,
  p_value = es_ct[yr_idx, "Pr(>|t|)"]
) |>
  bind_rows(tibble(year = 2021L, estimate = 0.0, std_error = 0.0, ci95_low = 0.0, ci95_high = 0.0, p_value = 1.0)) |>
  arrange(year)
write.csv(es_tbl, file.path(tables_dir, "event_study_2022_shock.csv"), row.names = FALSE)

# 4. Sun & Abraham (2021) Staggered Carbon-Pricing DiD on True-Cost Efficiency (t_tca)
sun_mod <- feols(t_tca ~ sunab(cohort_sunab, year) + log_gdp_pc | iso3_code + year,
                 data = reg_df, cluster = ~iso3_code)
sun_ct <- coeftable(sun_mod)
sun_rows <- rownames(sun_ct)
rel_idx <- grepl("^year::", sun_rows)
sun_tbl <- tibble(
  rel_year = as.integer(sub("^year::", "", sun_rows[rel_idx])),
  estimate = sun_ct[rel_idx, "Estimate"],
  std_error = sun_ct[rel_idx, "Std. Error"],
  ci95_low = estimate - 1.96 * std_error,
  ci95_high = estimate + 1.96 * std_error,
  p_value = sun_ct[rel_idx, "Pr(>|t|)"]
) |>
  bind_rows(tibble(rel_year = -1L, estimate = 0.0, std_error = 0.0, ci95_low = 0.0, ci95_high = 0.0, p_value = 1.0)) |>
  filter(rel_year >= -5L, rel_year <= 10L) |>
  arrange(rel_year)

# Aggregate overall ATT across post-treatment periods
att_sum <- summary(sun_mod, agg = "ATT")
att_ct <- coeftable(att_sum)
sun_tbl$overall_att <- as.numeric(att_ct["ATT", "Estimate"])
sun_tbl$overall_att_se <- as.numeric(att_ct["ATT", "Std. Error"])
sun_tbl$overall_att_p <- as.numeric(att_ct["ATT", "Pr(>|t|)"])
write.csv(sun_tbl, file.path(tables_dir, "sunab_carbon_pricing.csv"), row.names = FALSE)

cat(sprintf("[R-Network] Wrote TWFE (%d rows), 2022 Event Study (%d years), and Sun-Abraham ATT=%.4f (SE=%.4f).\n",
            nrow(res_tbl), nrow(es_tbl), sun_tbl$overall_att[1], sun_tbl$overall_att_se[1]))
