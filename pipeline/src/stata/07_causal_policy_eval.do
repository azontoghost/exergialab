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

* 5. Advanced Econometrics: Blundell-Bond System-GMM, CS-ARDL (ardlflex), & Bartik 2SLS IV
generate double d_ren = D.ren_share
quietly tabulate year, generate(_yd)

* 5a. Blundell-Bond System-GMM (resolves Nickell dynamic-panel bias in Column 3)
eststo clear
eststo m8_sysgmm: xtdpdsys de_esi d_ren fossil_idr shock_x_idr log_gdp_pc _yd3-_yd25, lags(1) maxldep(3) twostep vce(robust)
local gmm_n = e(N)
local gmm_ng = e(N_g)
local gmm_lag_b = _b[L.de_esi]
local gmm_lag_se = _se[L.de_esi]
local gmm_dren_b = _b[d_ren]
local gmm_dren_se = _se[d_ren]
local gmm_shock_b = _b[shock_x_idr]
local gmm_shock_se = _se[shock_x_idr]
estat abond
return list
local ar1_z = .
local ar1_p = .
local ar2_z = .
local ar2_p = .
capture local ar1_z = r(arm1)
capture local ar1_p = 2 * normal(-abs(`ar1_z'))
capture local ar2_z = r(arm2)
capture local ar2_p = 2 * normal(-abs(`ar2_z'))
capture confirm matrix r(arm)
if _rc == 0 {
    matrix _ab = r(arm)
    capture local ar1_z = _ab[1,2]
    capture local ar1_p = _ab[1,3]
    capture local ar2_z = _ab[2,2]
    capture local ar2_p = _ab[2,3]
}

* 5b. Cross-Sectionally Augmented ARDL (CS-ARDL DFE via ardlflex)
eststo m9_csardl: ardlflex de_esi ren_share fossil_idr vre_share log_gdp_pc, lags(1) dfe csa vce(cluster)
ereturn list
local csa_n = e(N)
local csa_ng = e(N_g)
local csa_phi = e(phi)
local csa_phi_se = e(phi_se)
local csa_hl = e(halflife)
local csa_bf = e(bounds_F)
matrix _th = e(theta)
matrix _th_se = e(theta_se)
local csa_lr_ren_b = _th[1, 1]
local csa_lr_ren_se = _th_se[1, 1]
local csa_lr_vre_b = _th[1, 3]
local csa_lr_vre_se = _th_se[1, 3]

* 5c. Panel Fixed-Effects 2SLS Bartik Shift-Share IV (Full & Sovereign Tier)
eststo m10_iv_full: xtivreg de_esi fossil_idr log_gdp_pc i.year (vre_share = bartik_solar_iv bartik_wind_iv), fe vce(cluster country_id)
local iv_full_b = _b[vre_share]
local iv_full_se = _se[vre_share]
local iv_full_n = e(N)
local iv_full_ng = e(N_g)

eststo m11_iv_sov: xtivreg de_esi fossil_idr log_gdp_pc i.year (vre_share = bartik_solar_iv bartik_wind_iv) if is_sovereign_tier == 1, fe vce(cluster country_id)
local iv_sov_b = _b[vre_share]
local iv_sov_se = _se[vre_share]
local iv_sov_n = e(N)
local iv_sov_ng = e(N_g)

esttab m8_sysgmm m10_iv_full m11_iv_sov using "output/tables/stata_advanced_results.tex", ///
    replace booktabs se star(* 0.10 ** 0.05 *** 0.01) ///
    keep(L.de_esi d_ren fossil_idr shock_x_idr vre_share log_gdp_pc) ///
    stats(N N_g, labels("Observations" "Economies")) ///
    title("ExergiaLab Dynamic System-GMM and Bartik Shift-Share 2SLS Robustness (Stata 17)")

esttab m8_sysgmm m10_iv_full m11_iv_sov using "output/tables/stata_advanced_results.txt", ///
    replace se star(* 0.10 ** 0.05 *** 0.01) ///
    keep(L.de_esi d_ren fossil_idr shock_x_idr vre_share log_gdp_pc) ///
    stats(N N_g, labels("Observations" "Economies"))

file open fh using "output/tables/stata_advanced_summary.csv", write replace
file write fh "model,metric,value" _n
file write fh "sysgmm,n_obs,`gmm_n'" _n
file write fh "sysgmm,n_g,`gmm_ng'" _n
file write fh "sysgmm,lag_de_esi_b,`gmm_lag_b'" _n
file write fh "sysgmm,lag_de_esi_se,`gmm_lag_se'" _n
file write fh "sysgmm,d_ren_b,`gmm_dren_b'" _n
file write fh "sysgmm,d_ren_se,`gmm_dren_se'" _n
file write fh "sysgmm,shock_x_idr_b,`gmm_shock_b'" _n
file write fh "sysgmm,shock_x_idr_se,`gmm_shock_se'" _n
file write fh "sysgmm,ar1_z,`ar1_z'" _n
file write fh "sysgmm,ar1_p,`ar1_p'" _n
file write fh "sysgmm,ar2_z,`ar2_z'" _n
file write fh "sysgmm,ar2_p,`ar2_p'" _n
file write fh "csardl_ardlflex,n_obs,`csa_n'" _n
file write fh "csardl_ardlflex,n_g,`csa_ng'" _n
file write fh "csardl_ardlflex,phi,`csa_phi'" _n
file write fh "csardl_ardlflex,phi_se,`csa_phi_se'" _n
file write fh "csardl_ardlflex,halflife,`csa_hl'" _n
file write fh "csardl_ardlflex,bounds_f,`csa_bf'" _n
file write fh "csardl_ardlflex,lr_ren_b,`csa_lr_ren_b'" _n
file write fh "csardl_ardlflex,lr_ren_se,`csa_lr_ren_se'" _n
file write fh "csardl_ardlflex,lr_vre_b,`csa_lr_vre_b'" _n
file write fh "csardl_ardlflex,lr_vre_se,`csa_lr_vre_se'" _n
file write fh "xtivreg_full,n_obs,`iv_full_n'" _n
file write fh "xtivreg_full,n_g,`iv_full_ng'" _n
file write fh "xtivreg_full,vre_b,`iv_full_b'" _n
file write fh "xtivreg_full,vre_se,`iv_full_se'" _n
file write fh "xtivreg_sov,n_obs,`iv_sov_n'" _n
file write fh "xtivreg_sov,n_g,`iv_sov_ng'" _n
file write fh "xtivreg_sov,vre_b,`iv_sov_b'" _n
file write fh "xtivreg_sov,vre_se,`iv_sov_se'" _n
file close fh

display as result "Stata 17 causal econometrics, System-GMM, CS-ARDL (ardlflex), Bartik 2SLS IV, and esibank.ado parity checks PASSED."
