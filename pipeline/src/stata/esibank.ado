*! version 1.0.0  2026-12-02  Samuel Asumadu Sarkodie (ORCID: 0000-0001-5035-5983)
*! Dual-Era Energy Security Index (DE-ESI) & Safe & Just Sustainability Index (SJ-ESI)

program define esibank, rclass
    version 14.0
    syntax [if] [in] , ///
        [ FOS(varname numeric) MIN(varname numeric) FLEX(varname numeric) ///
          SAFE(varname numeric) JUST(varname numeric) TCA(varname numeric) ///
          W1(real 1.0) W2(real 1.0) W3(real 1.0) ///
          V1(real 1.0) V2(real 1.0) V3(real 1.0) ///
          GEN(name) REPLACE INDEX(string) ]

    marksample touse

    if "`index'" == "" {
        local index "de"
    }
    local index = lower("`index'")

    if "`index'" == "de" {
        if "`fos'" == "" | "`min'" == "" | "`flex'" == "" {
            di as error "For DE-ESI (default), fos(), min(), and flex() are required."
            exit 198
        }
        local p1 "`fos'"
        local p2 "`min'"
        local p3 "`flex'"
        local a1 = `w1'
        local a2 = `w2'
        local a3 = `w3'
        local default_name "de_esi"
        local idx_label "Dual-Era Energy Security Index (DE-ESI)"
    }
    else if "`index'" == "sj" {
        if "`safe'" == "" | "`just'" == "" | "`tca'" == "" {
            di as error "For SJ-ESI (index(sj)), safe(), just(), and tca() are required."
            exit 198
        }
        local p1 "`safe'"
        local p2 "`just'"
        local p3 "`tca'"
        local a1 = `v1'
        local a2 = `v2'
        local a3 = `v3'
        local default_name "sj_esi"
        local idx_label "Safe & Just Energy Sustainability Index (SJ-ESI)"
    }
    else {
        di as error "index() must be 'de' or 'sj'."
        exit 198
    }

    if `a1' <= 0 | `a2' <= 0 | `a3' <= 0 {
        di as error "All pillar weights must be strictly positive."
        exit 198
    }

    foreach v in `p1' `p2' `p3' {
        quietly summarize `v' if `touse'
        if r(N) == 0 {
            di as error "No valid observations in `v'."
            exit 2000
        }
        if r(min) < 0 | r(max) > 1 {
            di as error "Pillar `v' must lie within [0, 1]."
            exit 198
        }
    }

    if "`gen'" == "" {
        local gen "`default_name'"
    }

    if "`replace'" != "" {
        capture drop `gen'
    }
    else {
        confirm new variable `gen'
    }

    local wsum = `a1' + `a2' + `a3'
    quietly generate double `gen' = ///
        ((`p1'^`a1') * (`p2'^`a2') * (`p3'^`a3'))^(1.0 / `wsum') ///
        if `touse' & !missing(`p1', `p2', `p3')
    label variable `gen' "`idx_label'"

    quietly summarize `gen' if `touse'
    di as text _n "{hline 62}"
    di as result " ExergiaLab :: `idx_label'"
    di as text "{hline 62}"
    di as text " Output variable : " as result "`gen'"
    di as text " Observations    : " as result r(N)
    di as text " Weights         : " as result "(`a1', `a2', `a3')"
    di as text " Mean / SD       : " as result %6.4f r(mean) " / " %6.4f r(sd)
    di as text " Min / Max       : " as result %6.4f r(min) " / " %6.4f r(max)
    di as text "{hline 62}"

    return scalar N    = r(N)
    return scalar mean = r(mean)
    return scalar sd   = r(sd)
    return scalar min  = r(min)
    return scalar max  = r(max)
    return scalar w1   = `a1'
    return scalar w2   = `a2'
    return scalar w3   = `a3'
end
