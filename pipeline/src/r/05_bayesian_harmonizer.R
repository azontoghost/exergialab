# src/r/05_bayesian_harmonizer.R
# 4-Chain Hierarchical Bayesian Multi-Source Energy Balance Assimilation (5 Channels)
# Assimilates OWID/EI, World Bank/IEA, Ember electricity-implied, GCP CO2-biomass,
# and Satellite VIIRS/Gas-Flaring priors via sparse arrowhead Matrix::Cholesky.

lib_local <- "C:/Users/asuma/.gemini/antigravity/scratch/exergialab/pipeline/.r_lib"
if (dir.exists(lib_local)) {
  .libPaths(c(lib_local, .libPaths()))
}

suppressPackageStartupMessages({
  library(arrow)
  library(dplyr)
  library(tidyr)
  library(tibble)
  library(jsonlite)
  library(Matrix)
})

base_dir <- if (file.exists("data/interim/indices_panel_raw.parquet")) "." else "C:/Users/asuma/.gemini/antigravity/scratch/exergialab/pipeline"
interim_dir <- file.path(base_dir, "data", "interim")
processed_dir <- file.path(base_dir, "data", "processed")
dir.create(processed_dir, recursive = TRUE, showWarnings = FALSE)

cat("[R-Bayes] Reading indices_panel_raw.parquet...\n")
panel <- read_parquet(file.path(interim_dir, "indices_panel_raw.parquet")) |>
  as_tibble() |>
  arrange(iso3_code, year)

# Construct 5 empirical TPES channels (in EJ)
df_obs <- panel |>
  mutate(
    tpes_ch1_owid = ifelse(!is.na(tpes_owid_ej) & tpes_owid_ej > 1e-4, tpes_owid_ej, NA_real_),
    tpes_ch2_wb = ifelse(!is.na(tpes_wb_ej) & tpes_wb_ej > 1e-4, tpes_wb_ej, NA_real_),
    elec_ej = ifelse(!is.na(electricity_generation) & electricity_generation > 0, electricity_generation * 0.0036, NA_real_),
    elec_to_tpes = ifelse(!is.na(elec_ej) & !is.na(tpes_ch1_owid), pmin(pmax(elec_ej / tpes_ch1_owid, 0.12), 0.75), NA_real_)
  ) |>
  group_by(iso3_code) |>
  mutate(
    iso_elec_ratio = ifelse(all(is.na(elec_to_tpes)), 0.34, median(elec_to_tpes, na.rm = TRUE)),
    tpes_ch3_ember = ifelse(!is.na(elec_ej), elec_ej / iso_elec_ratio, NA_real_),
    clean_cook_frac = pmin(pmax(ifelse(is.na(wb_clean_cooking_pct), 75, wb_clean_cooking_pct) / 100, 0.02), 1.0),
    co2_mt = ifelse(!is.na(co2) & co2 > 0.05, co2, NA_real_),
    fossil_ej_from_co2 = co2_mt / 62.0,
    informal_bio_mult = 1.0 + 0.65 * (1.0 - clean_cook_frac),
    tpes_ch4_structural = ifelse(!is.na(fossil_ej_from_co2), fossil_ej_from_co2 * informal_bio_mult, NA_real_),
    tpes_ch5_satellite = ifelse(!is.na(tpes_satellite_prior_ej) & tpes_satellite_prior_ej > 1e-4, tpes_satellite_prior_ej, NA_real_)
  ) |>
  ungroup() |>
  mutate(
    n_sources_observed = (!is.na(tpes_ch1_owid)) + (!is.na(tpes_ch2_wb)) +
      (!is.na(tpes_ch3_ember)) + (!is.na(tpes_ch4_structural)) + (!is.na(tpes_ch5_satellite))
  )

valid_idx <- which(df_obs$n_sources_observed >= 1L)
N_valid <- length(valid_idx)
cat(sprintf("[R-Bayes] Assimilating %d country-year observations across 5 channels...\n", N_valid))

Y_raw <- cbind(
  log(df_obs$tpes_ch1_owid[valid_idx]),
  log(df_obs$tpes_ch2_wb[valid_idx]),
  log(df_obs$tpes_ch3_ember[valid_idx]),
  log(df_obs$tpes_ch4_structural[valid_idx]),
  log(df_obs$tpes_ch5_satellite[valid_idx])
)
row_med <- apply(Y_raw, 1L, median, na.rm = TRUE)
Y_mat <- Y_raw
K <- 5L
for (k in seq_len(K)) {
  ok <- !is.na(Y_mat[, k])
  diff_k <- Y_mat[ok, k] - row_med[ok]
  Y_mat[ok, k] <- row_med[ok] + pmin(pmax(diff_k, -2.5), 2.5)
}
M_mat <- !is.na(Y_mat)
Y_clean <- ifelse(M_mat, Y_mat, 0.0)

iso_vec <- df_obs$iso3_code[valid_idx]
yr_vec <- df_obs$year[valid_idx]
y_row_mean <- rowSums(Y_clean) / rowSums(M_mat)

country_means <- tapply(y_row_mean, iso_vec, mean)
mu_c_vec <- as.numeric(country_means[iso_vec])

same_iso <- which(iso_vec[-N_valid] == iso_vec[-1L])
n_rw_edges <- length(same_iso)
gaps <- pmax(1.0, as.numeric(yr_vec[same_iso + 1L] - yr_vec[same_iso]))
w_edge <- 1.0 / sqrt(gaps)
D_all <- sparseMatrix(
  i = c(seq_len(n_rw_edges), seq_len(n_rw_edges)),
  j = c(same_iso, same_iso + 1L),
  x = c(-w_edge, w_edge),
  dims = c(n_rw_edges, N_valid)
)
Q_rw_global <- forceSymmetric(crossprod(D_all))

obs_pairs <- which(M_mat, arr.ind = TRUE)
n_total_obs <- nrow(obs_pairs)
obs_row <- obs_pairs[, 1L]
obs_ch <- obs_pairs[, 2L]
y_obs_vec <- Y_mat[obs_pairs]

# Columns 1..N_valid are theta_i; columns N_valid+1..N_valid+4 are delta_2..delta_5
non_ref <- which(obs_ch > 1L)
n_delta <- K - 1L
X_obs <- sparseMatrix(
  i = c(seq_len(n_total_obs), non_ref),
  j = c(obs_row, N_valid + obs_ch[non_ref] - 1L),
  x = rep(1.0, n_total_obs + length(non_ref)),
  dims = c(n_total_obs, N_valid + n_delta)
)
Xt_obs <- t(X_obs)
Q_rw_pad <- bdiag(Q_rw_global, Diagonal(n_delta, x = 0.0))

compute_rhat <- function(chains_mat) {
  n <- nrow(chains_mat) %/% 2L
  split_mat <- cbind(chains_mat[1:n, , drop = FALSE], chains_mat[(n + 1L):(2L * n), , drop = FALSE])
  chain_means <- colMeans(split_mat)
  B <- n * var(chain_means)
  W <- mean(apply(split_mat, 2L, var))
  if (is.na(W) || W < 1e-12) return(1.0)
  var_hat <- ((n - 1.0) / n) * W + (1.0 / n) * B
  sqrt(var_hat / W)
}

run_gibbs_chain <- function(chain_id, n_iter = 1200L, n_warmup = 400L, seed_base = 20261202L) {
  set.seed(seed_base + chain_id * 101L)
  n_keep <- n_iter - n_warmup

  tau <- c(40.0, 28.0, 16.0, 12.0, 8.0) * exp(rnorm(K, 0, 0.15))
  tau_rw <- 35.0
  tau_0 <- 0.50
  tau_delta <- 16.0
  prior_mean_u <- c(mu_c_vec, rep(0.0, n_delta))
  prior_diag_0 <- c(rep(tau_0, N_valid), rep(tau_delta, n_delta))

  a0_tau <- c(25.0, 25.0, 15.0, 15.0, 15.0)
  b0_tau <- c(0.15, 0.30, 0.60, 0.90, 1.20)
  n_obs_k <- as.integer(tabulate(obs_ch, nbins = K))

  theta_draws <- matrix(0.0, nrow = n_keep, ncol = N_valid)
  delta_draws <- matrix(0.0, nrow = n_keep, ncol = K)
  tau_draws <- matrix(0.0, nrow = n_keep, ncol = K)

  Q_init <- forceSymmetric(Xt_obs %*% X_obs + tau_rw * Q_rw_pad + Diagonal(x = prior_diag_0))
  ch_template <- Cholesky(Q_init, perm = FALSE, LDL = FALSE)

  u <- prior_mean_u
  for (it in seq_len(n_iter)) {
    w_obs <- tau[obs_ch]
    XtW <- Xt_obs %*% Diagonal(x = w_obs)
    Q_post <- forceSymmetric(XtW %*% X_obs + tau_rw * Q_rw_pad + Diagonal(x = prior_diag_0))
    b_post <- as.numeric(XtW %*% y_obs_vec) + prior_diag_0 * prior_mean_u

    ch <- update(ch_template, Q_post)
    mean_u <- as.numeric(solve(ch, b_post))
    z <- rnorm(N_valid + n_delta)
    u <- mean_u + as.numeric(solve(ch, z, system = "Lt"))

    theta <- u[seq_len(N_valid)]
    delta <- c(0.0, u[(N_valid + 1L):(N_valid + n_delta)])

    fitted <- as.numeric(X_obs %*% u)
    resid2 <- (y_obs_vec - fitted)^2
    for (k in seq_len(K)) {
      sse_k <- sum(resid2[obs_ch == k])
      tau[k] <- rgamma(1L, shape = a0_tau[k] + 0.5 * n_obs_k[k], rate = b0_tau[k] + 0.5 * sse_k)
    }

    diffs <- as.numeric(D_all %*% theta)
    tau_rw <- rgamma(1L, shape = 10.0 + 0.5 * n_rw_edges, rate = 0.25 + 0.5 * sum(diffs^2))

    if (it > n_warmup) {
      k_idx <- it - n_warmup
      theta_draws[k_idx, ] <- theta
      delta_draws[k_idx, ] <- delta
      tau_draws[k_idx, ] <- tau
    }
  }

  list(theta = theta_draws, delta = delta_draws, tau = tau_draws)
}

cat("[R-Bayes] Running 4 MCMC chains (1,200 iterations, 400 warmup each; 5-channel sparse GMRF)...\n")
t0 <- proc.time()[["elapsed"]]
chains <- lapply(1:4, run_gibbs_chain)
cat(sprintf("[R-Bayes] 4 chains finished in %.2f s.\n", proc.time()[["elapsed"]] - t0))

theta_all <- do.call(rbind, lapply(chains, `[[`, "theta"))
exp_theta_all <- exp(theta_all)

post_mean_ej <- colMeans(exp_theta_all)
post_sd_ej <- apply(exp_theta_all, 2L, sd)
ci_mat <- apply(exp_theta_all, 2L, quantile, probs = c(0.025, 0.50, 0.975), names = FALSE)
ci_low_ej <- ci_mat[1L, ]
post_med_ej <- ci_mat[2L, ]
ci_high_ej <- ci_mat[3L, ]
rel_unc_pct <- pmin(99.9, pmax(0.0, 100.0 * (ci_high_ej - ci_low_ej) / pmax(2.0 * post_mean_ej, 1e-6)))

rhat_deltas <- sapply(2:K, function(k) compute_rhat(sapply(chains, function(ch) ch$delta[, k])))
rhat_taus <- sapply(1:K, function(k) compute_rhat(sapply(chains, function(ch) ch$tau[, k])))
sample_cols <- unique(round(seq(1, N_valid, length.out = min(200L, N_valid))))
rhat_thetas <- sapply(sample_cols, function(j) compute_rhat(sapply(chains, function(ch) ch$theta[, j])))
max_rhat <- max(c(rhat_deltas, rhat_taus, rhat_thetas), na.rm = TRUE)
cat(sprintf("[R-Bayes] Convergence check: max split R-hat = %.4f (delta max=%.4f, tau max=%.4f, theta max=%.4f)\n",
            max_rhat, max(rhat_deltas), max(rhat_taus), max(rhat_thetas)))
stopifnot(max_rhat < 1.05)

df_obs$tpes_post_ej <- NA_real_
df_obs$tpes_med_ej <- NA_real_
df_obs$tpes_ci95_low_ej <- NA_real_
df_obs$tpes_ci95_high_ej <- NA_real_
df_obs$tpes_post_sd_ej <- NA_real_
df_obs$rel_uncertainty_pct <- NA_real_

df_obs$tpes_post_ej[valid_idx] <- round(post_mean_ej, 6)
df_obs$tpes_med_ej[valid_idx] <- round(post_med_ej, 6)
df_obs$tpes_ci95_low_ej[valid_idx] <- round(ci_low_ej, 6)
df_obs$tpes_ci95_high_ej[valid_idx] <- round(ci_high_ej, 6)
df_obs$tpes_post_sd_ej[valid_idx] <- round(post_sd_ej, 6)
df_obs$rel_uncertainty_pct[valid_idx] <- round(rel_unc_pct, 4)

bayes_df <- df_obs |>
  filter(!is.na(tpes_post_ej)) |>
  mutate(
    bayesian_post_ej = tpes_post_ej,
    bayesian_ci95_low_ej = tpes_ci95_low_ej,
    bayesian_ci95_high_ej = tpes_ci95_high_ej,
    informal_biomass_gap_ej = round(pmax(0.0, tpes_post_ej - coalesce(tpes_ch1_owid, tpes_post_ej)), 6)
  )

stopifnot(all(bayes_df$tpes_ci95_low_ej > 0))
stopifnot(all(bayes_df$tpes_ci95_low_ej <= bayes_df$tpes_post_ej))
stopifnot(all(bayes_df$tpes_post_ej <= bayes_df$tpes_ci95_high_ej))

bayes_slim <- bayes_df |>
  select(
    iso3_code, country_name, region_group, year, n_sources_observed,
    tpes_ch1_owid, tpes_ch2_wb, tpes_ch3_ember, tpes_ch4_structural, tpes_ch5_satellite,
    tpes_post_ej, tpes_med_ej, tpes_ci95_low_ej, tpes_ci95_high_ej,
    tpes_post_sd_ej, rel_uncertainty_pct, informal_biomass_gap_ej
  )

write_parquet(bayes_slim, file.path(processed_dir, "bayesian_harmonized_balances.parquet"), compression = "zstd")

master_panel <- bayes_df |>
  mutate(iso3 = iso3_code)

write_parquet(master_panel, file.path(processed_dir, "exergialab_master_panel.parquet"), compression = "zstd")

latest_cs <- master_panel |>
  group_by(iso3_code) |>
  slice_max(order_by = year, n = 1, with_ties = FALSE) |>
  ungroup() |>
  arrange(desc(de_esi))

write.csv(latest_cs, file.path(processed_dir, "exergialab_databank_2024.csv"), row.names = FALSE)
write.csv(latest_cs, file.path(processed_dir, "exergialab_databank_2025.csv"), row.names = FALSE)

delta_means <- colMeans(do.call(rbind, lapply(chains, `[[`, "delta")))
sigma_means <- colMeans(1.0 / sqrt(do.call(rbind, lapply(chains, `[[`, "tau"))))
diag_out <- list(
  n_country_years = N_valid,
  n_economies = length(unique(bayes_df$iso3_code)),
  n_channels = K,
  chains = 4L,
  draws_per_chain = 1200L,
  warmup = 400L,
  max_rhat = round(max_rhat, 5),
  source_names = c("OWID_EI", "WB_IEA", "Ember_Implied", "GCP_CO2_Biomass", "Satellite_VIIRS_Flaring"),
  source_bias_delta = round(delta_means, 5),
  source_sigma_log = round(sigma_means, 5),
  mean_rel_uncertainty_pct = round(mean(bayes_df$rel_uncertainty_pct), 3)
)
write_json(diag_out, file.path(processed_dir, "bayesian_diagnostics.json"), auto_unbox = TRUE, pretty = TRUE)

cat(sprintf("[R-Bayes] Saved %d harmonized balances across 5 channels (%d economies) -> %s\n",
            nrow(master_panel), diag_out$n_economies, processed_dir))
