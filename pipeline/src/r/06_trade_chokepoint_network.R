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
  library(jsonlite)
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

solar_lcoe_map <- c(
  "2000" = 0.460, "2001" = 0.455, "2002" = 0.450, "2003" = 0.445, "2004" = 0.440,
  "2005" = 0.435, "2006" = 0.430, "2007" = 0.426, "2008" = 0.422, "2009" = 0.419,
  "2010" = 0.417, "2011" = 0.346, "2012" = 0.258, "2013" = 0.205, "2014" = 0.175,
  "2015" = 0.135, "2016" = 0.116, "2017" = 0.093, "2018" = 0.079, "2019" = 0.068,
  "2020" = 0.057, "2021" = 0.048, "2022" = 0.049, "2023" = 0.044, "2024" = 0.043
)
wind_lcoe_map <- c(
  "2000" = 0.145, "2001" = 0.140, "2002" = 0.136, "2003" = 0.131, "2004" = 0.127,
  "2005" = 0.123, "2006" = 0.119, "2007" = 0.116, "2008" = 0.113, "2009" = 0.110,
  "2010" = 0.107, "2011" = 0.103, "2012" = 0.095, "2013" = 0.089, "2014" = 0.082,
  "2015" = 0.072, "2016" = 0.067, "2017" = 0.061, "2018" = 0.056, "2019" = 0.048,
  "2020" = 0.041, "2021" = 0.036, "2022" = 0.033, "2023" = 0.033, "2024" = 0.032
)

reg_df <- panel |>
  mutate(
    log_gdp_pc = log(pmax(wb_gdp_pc_ppp_2021, 500)),
    log_tpes = log(pmax(bayesian_post_ej, 1e-4)),
    carbon_int_scaled = coalesce(carbon_intensity_elec, 400) / 1000.0,
    cohort_sunab = ifelse(carbon_pricing_cohort == 0L, 10000L, as.integer(carbon_pricing_cohort)),
    post2022 = as.integer(year >= 2022L),
    shock_x_idr = post2022 * fossil_idr,
    g_solar_cost_drop = log(0.460 / unname(solar_lcoe_map[as.character(year)])),
    g_wind_cost_drop = log(0.145 / unname(wind_lcoe_map[as.character(year)])),
    bartik_solar_iv = coalesce(cf_solar_mean, 0.15) * g_solar_cost_drop,
    bartik_wind_iv = coalesce(cf_wind_mean, 0.10) * g_wind_cost_drop,
    bartik_comb_iv = bartik_solar_iv + bartik_wind_iv
  ) |>
  arrange(iso3_code, year) |>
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

# 5. Pesaran (2004) Cross-Sectional Dependence (CD) Test & Driscoll-Kraay SEs
pesaran_cd_test <- function(mod, df_src) {
  r_vec <- residuals(mod)
  idx <- obs(mod)
  sub <- df_src[idx, c("iso3_code", "year"), drop = FALSE]
  sub$resid <- as.numeric(r_vec)
  wide <- tidyr::pivot_wider(sub, names_from = iso3_code, values_from = resid) |>
    arrange(year) |>
    select(-year)
  mat <- as.matrix(wide)
  keep_cols <- apply(mat, 2, function(col) sum(!is.na(col)) >= 5 && sd(col, na.rm = TRUE) > 1e-12)
  mat <- mat[, keep_cols, drop = FALSE]
  cmat <- suppressWarnings(cor(mat, use = "pairwise.complete.obs"))
  n_pairs <- 0L
  sum_rho <- 0.0
  sum_abs <- 0.0
  cd_num <- 0.0
  nc <- ncol(cmat)
  for (i in seq_len(nc - 1L)) {
    for (j in (i + 1L):nc) {
      rij <- cmat[i, j]
      if (!is.na(rij)) {
        tij <- sum(!is.na(mat[, i]) & !is.na(mat[, j]))
        if (tij >= 5L) {
          n_pairs <- n_pairs + 1L
          sum_rho <- sum_rho + rij
          sum_abs <- sum_abs + abs(rij)
          cd_num <- cd_num + sqrt(tij) * rij
        }
      }
    }
  }
  cd_stat <- sqrt(2.0 / max(n_pairs, 1L)) * cd_num
  p_val <- 2.0 * pnorm(-abs(cd_stat))
  list(
    cd_stat = as.numeric(cd_stat),
    p_value = as.numeric(p_val),
    mean_rho = as.numeric(sum_rho / max(n_pairs, 1L)),
    mean_abs_rho = as.numeric(sum_abs / max(n_pairs, 1L)),
    n_units = nc,
    n_pairs = n_pairs
  )
}

cd_de <- pesaran_cd_test(m1_de, reg_df)
cd_sj <- pesaran_cd_test(m2_sj, reg_df)
cd_de_sov <- pesaran_cd_test(m3_de_sov, sov_df)

# Driscoll-Kraay (1998) SEs for Full, Dynamic, and Sovereign-Tier Models
m1_de_dk <- feols(de_esi ~ ren_share + fossil_idr + vre_share + log_gdp_pc | iso3_code + year,
                  data = reg_df, panel.id = ~iso3_code + year, vcov = "DK")
m2_sj_dk <- feols(sj_esi ~ de_esi + ren_share + clean_access_score + carbon_int_scaled + log_gdp_pc | iso3_code + year,
                  data = reg_df, panel.id = ~iso3_code + year, vcov = "DK")
m3_dyn_dk <- feols(de_esi ~ l(de_esi, 1) + d(ren_share, 1) + fossil_idr + shock_x_idr + log_gdp_pc | iso3_code + year,
                   data = reg_df, panel.id = ~iso3_code + year, vcov = "DK")
m4_de_sov_dk <- feols(de_esi ~ ren_share + fossil_idr + vre_share + log_gdp_pc | iso3_code + year,
                      data = sov_df, panel.id = ~iso3_code + year, vcov = "DK")
m5_sj_sov_dk <- feols(sj_esi ~ de_esi + ren_share + clean_access_score + carbon_int_scaled + log_gdp_pc | iso3_code + year,
                      data = sov_df, panel.id = ~iso3_code + year, vcov = "DK")

# 6. Bartik Shift-Share 2SLS Instrumental Variables (ERA5 potential x Global PV/Wind LCOE drop)
era5_df <- filter(reg_df, era5_direct_match == 1L)

iv_vre_full_dk <- feols(de_esi ~ fossil_idr + log_gdp_pc | iso3_code + year | vre_share ~ bartik_solar_iv + bartik_wind_iv,
                        data = reg_df, panel.id = ~iso3_code + year, vcov = "DK")
iv_vre_sov_dk <- feols(de_esi ~ fossil_idr + log_gdp_pc | iso3_code + year | vre_share ~ bartik_solar_iv + bartik_wind_iv,
                       data = sov_df, panel.id = ~iso3_code + year, vcov = "DK")
iv_vre_era5_dk <- feols(de_esi ~ fossil_idr + log_gdp_pc | iso3_code + year | vre_share ~ bartik_solar_iv + bartik_wind_iv,
                        data = era5_df, panel.id = ~iso3_code + year, vcov = "DK")
iv_vre_full_cl <- feols(de_esi ~ fossil_idr + log_gdp_pc | iso3_code + year | vre_share ~ bartik_solar_iv + bartik_wind_iv,
                        data = reg_df, cluster = ~iso3_code)
iv_ren_full_dk <- feols(de_esi ~ fossil_idr + log_gdp_pc | iso3_code + year | ren_share ~ bartik_solar_iv + bartik_wind_iv,
                        data = reg_df, panel.id = ~iso3_code + year, vcov = "DK")

get_iv_f <- function(mod) {
  fs <- tryCatch(fitstat(mod, "ivf1", simplify = TRUE), error = function(e) NULL)
  if (!is.null(fs) && !is.na(fs$stat)) return(as.numeric(fs$stat))
  fw <- tryCatch(fitstat(mod, "ivwald1", simplify = TRUE), error = function(e) NULL)
  if (!is.null(fw) && !is.na(fw$stat)) return(as.numeric(fw$stat))
  NA_real_
}

adv_tbl <- bind_rows(
  extract_tidy(m1_de_dk, "DK_DE_ESI_Full"),
  extract_tidy(m2_sj_dk, "DK_SJ_ESI_Full"),
  extract_tidy(m3_dyn_dk, "DK_Dynamic_DE_ESI"),
  extract_tidy(m4_de_sov_dk, "DK_DE_ESI_Sovereign"),
  extract_tidy(m5_sj_sov_dk, "DK_SJ_ESI_Sovereign"),
  extract_tidy(iv_vre_full_dk, "Bartik_2SLS_VRE_Full_DK"),
  extract_tidy(iv_vre_sov_dk, "Bartik_2SLS_VRE_Sovereign_DK"),
  extract_tidy(iv_vre_era5_dk, "Bartik_2SLS_VRE_ERA5_DK"),
  extract_tidy(iv_vre_full_cl, "Bartik_2SLS_VRE_Full_Cluster"),
  extract_tidy(iv_ren_full_dk, "Bartik_2SLS_REN_Full_DK")
)
write.csv(adv_tbl, file.path(tables_dir, "advanced_econometrics_r.csv"), row.names = FALSE)

adv_summary <- list(
  pesaran_cd = list(
    de_esi_full = cd_de,
    sj_esi_full = cd_sj,
    de_esi_sovereign = cd_de_sov
  ),
  driscoll_kraay = list(
    m1_ren_est = unname(coef(m1_de_dk)["ren_share"]),
    m1_ren_se_dk = unname(se(m1_de_dk)["ren_share"]),
    m1_vre_est = unname(coef(m1_de_dk)["vre_share"]),
    m1_vre_se_dk = unname(se(m1_de_dk)["vre_share"]),
    m3_lag_de_est = unname(coef(m3_dyn_dk)["l(de_esi, 1)"]),
    m3_lag_de_se_dk = unname(se(m3_dyn_dk)["l(de_esi, 1)"]),
    m3_dren_est = unname(coef(m3_dyn_dk)["d(ren_share, 1)"]),
    m3_dren_se_dk = unname(se(m3_dyn_dk)["d(ren_share, 1)"]),
    m4_vre_sov_est = unname(coef(m4_de_sov_dk)["vre_share"]),
    m4_vre_sov_se_dk = unname(se(m4_de_sov_dk)["vre_share"])
  ),
  bartik_iv = list(
    vre_full_dk = list(
      estimate = unname(coef(iv_vre_full_dk)["fit_vre_share"]),
      se_dk = unname(se(iv_vre_full_dk)["fit_vre_share"]),
      p_dk = unname(pvalue(iv_vre_full_dk)["fit_vre_share"]),
      first_stage_f = get_iv_f(iv_vre_full_dk),
      n_obs = nobs(iv_vre_full_dk)
    ),
    vre_sov_dk = list(
      estimate = unname(coef(iv_vre_sov_dk)["fit_vre_share"]),
      se_dk = unname(se(iv_vre_sov_dk)["fit_vre_share"]),
      p_dk = unname(pvalue(iv_vre_sov_dk)["fit_vre_share"]),
      first_stage_f = get_iv_f(iv_vre_sov_dk),
      n_obs = nobs(iv_vre_sov_dk)
    ),
    vre_era5_dk = list(
      estimate = unname(coef(iv_vre_era5_dk)["fit_vre_share"]),
      se_dk = unname(se(iv_vre_era5_dk)["fit_vre_share"]),
      p_dk = unname(pvalue(iv_vre_era5_dk)["fit_vre_share"]),
      first_stage_f = get_iv_f(iv_vre_era5_dk),
      n_obs = nobs(iv_vre_era5_dk)
    ),
    vre_full_cluster = list(
      estimate = unname(coef(iv_vre_full_cl)["fit_vre_share"]),
      se_cl = unname(se(iv_vre_full_cl)["fit_vre_share"]),
      p_cl = unname(pvalue(iv_vre_full_cl)["fit_vre_share"]),
      first_stage_f = get_iv_f(iv_vre_full_cl),
      n_obs = nobs(iv_vre_full_cl)
    ),
    ren_full_dk = list(
      estimate = unname(coef(iv_ren_full_dk)["fit_ren_share"]),
      se_dk = unname(se(iv_ren_full_dk)["fit_ren_share"]),
      p_dk = unname(pvalue(iv_ren_full_dk)["fit_ren_share"]),
      first_stage_f = get_iv_f(iv_ren_full_dk),
      n_obs = nobs(iv_ren_full_dk)
    )
  )
)
write_json(adv_summary, file.path(tables_dir, "advanced_econometrics_summary.json"), auto_unbox = TRUE, pretty = TRUE)

cat(sprintf("[R-Network] Wrote TWFE (%d rows), 2022 Event Study (%d years), and Sun-Abraham ATT=%.4f (SE=%.4f).\n",
            nrow(res_tbl), nrow(es_tbl), sun_tbl$overall_att[1], sun_tbl$overall_att_se[1]))
cat(sprintf("[R-AdvEcon] Pesaran CD(DE-ESI)=%.2f (p=%.2e); Bartik VRE 2SLS=%.4f (SE_DK=%.4f, F1=%.2f); ERA5 2SLS=%.4f (F1=%.2f).\n",
            cd_de$cd_stat, cd_de$p_value,
            adv_summary$bartik_iv$vre_full_dk$estimate, adv_summary$bartik_iv$vre_full_dk$se_dk, adv_summary$bartik_iv$vre_full_dk$first_stage_f,
            adv_summary$bartik_iv$vre_era5_dk$estimate, adv_summary$bartik_iv$vre_era5_dk$first_stage_f))
