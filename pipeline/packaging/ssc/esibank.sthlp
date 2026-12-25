{smcl}
{* *! version 1.0.0  02dec2026  Samuel Asumadu Sarkodie}{...}
{title:Title}

{phang}
{bf:esibank} {hline 2} Dual-Era Energy Security Index (DE-ESI) and Safe & Just Energy Sustainability Index (SJ-ESI) calculator

{title:Syntax}

{p 8 17 2}
{cmd:esibank} {ifin}{cmd:,}
{opt fos(varname)} {opt min(varname)} {opt flex(varname)}
[{opt w1(#)} {opt w2(#)} {opt w3(#)} {opt gen(newvar)} {opt replace}]

{p 8 17 2}
{cmd:esibank} {ifin}{cmd:,}
{opt index(sj)} {opt safe(varname)} {opt just(varname)} {opt tca(varname)}
[{opt v1(#)} {opt v2(#)} {opt v3(#)} {opt gen(newvar)} {opt replace}]

{title:Description}

{pstd}
{cmd:esibank} computes non-compensatory weighted geometric composite indices
bounded in [0, 1] for the ExergiaLab global energy databank.

{title:Author}

{pstd}
Samuel Asumadu Sarkodie (Corresponding Author), El99Link Research and Technologies LTD, Kumasi, Ghana.{break}
Email: asumadusarkodiesamuel@yahoo.com{break}
ORCID: https://orcid.org/0000-0001-5035-5983

{title:Examples}

{phang2}{cmd:. esibank, fos(s_fossil) min(s_mineral) flex(s_flex) gen(de_esi_chk) replace}{p_end}
{phang2}{cmd:. esibank, index(sj) safe(e_safe) just(j_just) tca(t_tca) gen(sj_esi_chk) replace}{p_end}
