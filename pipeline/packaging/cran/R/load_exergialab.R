#' Load the Harmonized ExergiaLab Global Databank
#'
#' @param source Character path or Parquet URL.
#' @return A tibble containing DE-ESI, SJ-ESI, and Bayesian 95% credible intervals.
#' @export
load_exergialab <- function(source = "data/processed/exergialab_master_panel.parquet") {
  arrow::read_parquet(source) |>
    tibble::as_tibble()
}
