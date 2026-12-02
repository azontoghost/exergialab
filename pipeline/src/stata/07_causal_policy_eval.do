* src/stata/07_causal_policy_eval.do
* Cross-language verification of esibank.ado, Two-Way Fixed Effects,
* Sovereign-Tier Robustness, 2022 Energy-Shock Event Study, and Carbon-Pricing DiD.
* Author: Samuel Asumadu Sarkodie (ORCID: 0000-0001-5035-5983)

clear all
set more off
version 17.0

adopath ++ "src/stata"
capture mkdir "output/tables"

use "data/processed/exergialab_master_panel.dta", clear

* 1. Cross-language verification: esibank.ado vs Python engine
esibank, fos(s_fossil) min(s_mineral) flex(s_flex) w1(1.0) w2(1.0) w3(1.0) gen(de_esi_stata) replace
generate double diff_de = abs(de_esi - de_esi_stata)
quietly summarize diff_de
display as text "Max |Python DE-ESI - Stata esibank| = " as result %12.9f r(max)
assert r(max) < 1e-5

esibank, index(sj) safe(e_safe) just(j_just) tca(t_tca) v1(1.0) v2(1.0) v3(1.0) gen(sj_esi_stata) replace
generate double diff_sj = abs(sj_esi - sj_esi_stata)
quietly summarize diff_sj
display as text "Max |Python SJ-ESI - Stata esibank| = " as result %12.9f r(max)
assert r(max) < 1e-5

* 2. Panel setup & shock indicators
xtset country_id year
generate byte post2022 = (year >= 2022)
generate double shock_x_idr = post2022 * fossil_idr
label variable shock_x_idr "Post-2022 Shock x Fossil IDR"
label variable ren_share "Renewable Share (0-1)"
label variable fossil_idr "Fossil Import Dependency (0-1)"
label variable clean_access_score "Clean Energy Access (0-1)"
label variable carbon_pricing_active "Carbon Pricing Active (DiD)"

* 3. Baseline & Dynamic Models (Full 217-Economy Panel)
eststo clear
eststo m1_de: xtreg de_esi ren_share fossil_idr vre_share log_gdp_pc i.year, fe vce(cluster country_id)
eststo m2_sj: xtreg sj_esi de_esi ren_share clean_access_score carbon_int log_gdp_pc i.year, fe vce(cluster country_id)
eststo m3_dyn: xtreg de_esi L.de_esi D.ren_share fossil_idr shock_x_idr log_gdp_pc i.year, fe vce(cluster country_id)

esttab m1_de m2_sj m3_dyn using "output/tables/stata_causal_results.tex", ///
    replace booktabs se star(* 0.10 ** 0.05 *** 0.01) ///
    keep(ren_share D.ren_share fossil_idr shock_x_idr vre_share de_esi clean_access_score carbon_int log_gdp_pc L.de_esi) ///
    stats(N r2_w N_g, labels("Observations" "Within R-sq" "Economies")) ///
    title("ExergiaLab Panel Econometrics: Dual-Era Energy Security and Sustainability (2000-2024)")

esttab m1_de m2_sj m3_dyn using "output/tables/stata_causal_results.txt", ///
    replace se star(* 0.10 ** 0.05 *** 0.01) ///
    keep(ren_share D.ren_share fossil_idr shock_x_idr vre_share de_esi clean_access_score carbon_int log_gdp_pc L.de_esi) ///
    stats(N r2_w N_g, labels("Observations" "Within R-sq" "Economies"))

* 4. Referee Robustness & Quasi-Experimental Models
eststo clear
eststo m4_de_sov: xtreg de_esi ren_share fossil_idr vre_share log_gdp_pc i.year if is_sovereign_tier == 1, fe vce(cluster country_id)
eststo m5_sj_sov: xtreg sj_esi de_esi ren_share clean_access_score carbon_int log_gdp_pc i.year if is_sovereign_tier == 1, fe vce(cluster country_id)
eststo m6_cp_did: xtreg t_tca carbon_pricing_active log_gdp_pc i.year, fe vce(cluster country_id)
eststo m7_es2022: xtreg de_esi ib2021.year#c.high_fossil_idr ren_share log_gdp_pc i.year if year >= 2018, fe vce(cluster country_id)

esttab m4_de_sov m5_sj_sov m6_cp_did m7_es2022 using "output/tables/stata_robustness_results.tex", ///
    replace booktabs se star(* 0.10 ** 0.05 *** 0.01) ///
    keep(ren_share fossil_idr vre_share de_esi clean_access_score carbon_int carbon_pricing_active log_gdp_pc 2018.year#c.high_fossil_idr 2019.year#c.high_fossil_idr 2020.year#c.high_fossil_idr 2022.year#c.high_fossil_idr 2023.year#c.high_fossil_idr 2024.year#c.high_fossil_idr) ///
    stats(N r2_w N_g, labels("Observations" "Within R-sq" "Economies")) ///
    title("ExergiaLab Sovereign-Tier Robustness, Carbon Pricing DiD, and 2022 Shock Event Study")

esttab m4_de_sov m5_sj_sov m6_cp_did m7_es2022 using "output/tables/stata_robustness_results.txt", ///
    replace se star(* 0.10 ** 0.05 *** 0.01) ///
    keep(ren_share fossil_idr vre_share de_esi clean_access_score carbon_int carbon_pricing_active log_gdp_pc 2018.year#c.high_fossil_idr 2019.year#c.high_fossil_idr 2020.year#c.high_fossil_idr 2022.year#c.high_fossil_idr 2023.year#c.high_fossil_idr 2024.year#c.high_fossil_idr) ///
    stats(N r2_w N_g, labels("Observations" "Within R-sq" "Economies"))

display as result "Stata 17 causal econometrics, sovereign-tier robustness, DiD, and esibank.ado parity checks PASSED."
