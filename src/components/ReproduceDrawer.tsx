import { useState } from 'react';
import { Check, Copy, Terminal, X } from 'lucide-react';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import type { ModelParameters } from '../types/energy';

interface ReproduceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedIso: string;
  params: ModelParameters;
}

export function ReproduceDrawer({
  isOpen,
  onClose,
  selectedIso,
  params,
}: ReproduceDrawerProps) {
  const [lang, setLang] = useState<'python' | 'r' | 'stata'>('python');
  const [copied, setCopied] = useState(false);
  const dialogRef = useAccessibleModal(isOpen, onClose);

  if (!isOpen) return null;

  const snippets: Record<'python' | 'r' | 'stata', string> = {
    python: `# Reproduce ExergiaLab indices & Exergy MRIO in Python
import exergialab
import polars as pl

df = exergialab.load_databank("pipeline/data/processed/exergialab_master_panel.parquet")
df_scored = exergialab.compute_de_esi(
    df,
    w1=${params.w1Fossil.toFixed(2)},
    w2=${params.w2Mineral.toFixed(2)},
    w3=${params.w3Flex.toFixed(2)},
)

focus = (
    df_scored
    .filter((pl.col("iso3_code") == "${selectedIso}") & (pl.col("year") >= 2018))
    .select(["iso3_code", "year", "de_esi", "sj_esi", "bayesian_post_ej", "bayesian_ci95_low_ej", "bayesian_ci95_high_ej"])
)
print(focus)`,
    r: `# Reproduce 5-Channel Bayesian Harmonized Panel & Staggered DiD in R
library(exergialab)
library(dplyr)
library(fixest)

panel <- load_exergialab("pipeline/data/processed/exergialab_master_panel.parquet") |>
  mutate(
    log_gdp_pc = log(pmax(wb_gdp_pc_ppp_2021, 500)),
    cohort_sunab = ifelse(carbon_pricing_cohort == 0L, 10000L, carbon_pricing_cohort)
  )

# Sovereign-tier robustness (>=1M pop & >=80% observed inputs)
twfe_sov <- feols(
  de_esi ~ ren_share + fossil_idr + vre_share + log_gdp_pc | iso3_code + year,
  data = filter(panel, is_sovereign_tier == 1L),
  cluster = ~iso3_code
)
summary(twfe_sov)

# Inspect ${selectedIso} trajectory
panel |> filter(iso3_code == "${selectedIso}", year >= 2020) |>
  select(iso3_code, year, de_esi, sj_esi, bayesian_post_ej)`,
    stata: `* Reproduce DE-ESI, SJ-ESI & Causal Robustness in Stata 17
adopath ++ "pipeline/src/stata"
use "pipeline/data/processed/exergialab_master_panel.dta", clear

esibank, fos(s_fossil) min(s_mineral) flex(s_flex) ///
    w1(${params.w1Fossil.toFixed(2)}) w2(${params.w2Mineral.toFixed(2)}) w3(${params.w3Flex.toFixed(2)}) ///
    gen(de_esi_repro) replace

list iso3_code year de_esi_repro sj_esi bayesian_post_ej if iso3_code == "${selectedIso}" & year >= 2020

xtset country_id year
xtreg de_esi_repro ren_share fossil_idr vre_share log_gdp_pc i.year ///
    if is_sovereign_tier == 1, fe vce(cluster country_id)`,
  };

  const activeCode = snippets[lang];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reproduce-drawer-title"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-xl h-full shadow-2xl border-l border-slate-200 flex flex-col outline-none"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                Polyglot Reproducibility Drawer
              </div>
              <h2 id="reproduce-drawer-title" className="text-sm font-bold text-slate-950">
                Reproduce Analysis ({selectedIso}) in Python · R · Stata
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Reproduce Drawer"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 pt-4 flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Reproducibility code language"
            className="inline-flex rounded-md border border-slate-200 p-0.5 bg-slate-50"
          >
            {(['python', 'r', 'stata'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={lang === tab}
                onClick={() => setLang(tab)}
                className={`px-3 py-1 text-xs font-semibold rounded transition-colors cursor-pointer ${
                  lang === tab
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'python' ? 'Python' : tab === 'r' ? 'R (fixest)' : 'Stata (esibank)'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-700 hover:bg-blue-800 text-white cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Code'}</span>
          </button>
        </div>

        <div className="p-6 flex-1 overflow-auto">
          <pre className="p-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {activeCode}
          </pre>
          <div className="mt-4 text-xs text-slate-600 space-y-1">
            <p>
              <strong>Pipeline DAG:</strong> Run <code>make all</code> inside{' '}
              <code>pipeline/</code> to rebuild all Parquet, Stata <code>.dta</code>, and LaTeX outputs deterministically.
            </p>
            <p>
              <strong>Automated Verification:</strong> <code>pytest tests/test_conservation_laws.py</code> and{' '}
              <code>testthat::test_dir(&apos;tests/testthat&apos;)</code>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
