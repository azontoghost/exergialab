import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Search } from 'lucide-react';
import { MASTER_DATASET_CROSSWALK } from '../data/globalEnergyDataset';
import { computeBayesianHarmonizer } from '../engine/mathEngine';
import { useChartTheme } from '../hooks/useChartTheme';
import type {
  ComputedCountryResult,
  CountryEnergyProfile,
  DatasetCrosswalkItem,
} from '../types/energy';
import { InfoTooltip } from './InfoTooltip';
import { MathFormula } from './MathFormula';

interface HarmonizerLabProps {
  countries: CountryEnergyProfile[];
  results: ComputedCountryResult[];
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
}

type CrosswalkFilter = 'All' | DatasetCrosswalkItem['pillar'];

const CROSSWALK_FILTERS: CrosswalkFilter[] = [
  'All',
  'Exergy MRIO & EROI',
  'DE-ESI Security',
  'SJ-ESI Sustainability',
  'Bayesian Harmonizer',
];

export function HarmonizerLab({
  countries,
  results,
  selectedIso,
  onSelectIso,
}: HarmonizerLabProps) {
  const chartTheme = useChartTheme();
  const [pillarFilter, setPillarFilter] = useState<CrosswalkFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [territoryFilter, setTerritoryFilter] = useState('');
  const [showBayesEq, setShowBayesEq] = useState(false);

  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries]
  );

  const selectedCountry = useMemo(
    () => countries.find((c) => c.iso3 === selectedIso) ?? countries[0],
    [countries, selectedIso]
  );

  const selectedBayes = useMemo(
    () => computeBayesianHarmonizer(selectedCountry),
    [selectedCountry]
  );

  // Compare official and satellite sources for selected economy
  const sourceComparisonData = useMemo(() => {
    const b = selectedCountry.balanceSources;
    return [
      { source: 'IEA Balance', valueEj: b.ieaTpesEj, type: 'Official' },
      { source: 'UN Energy', valueEj: b.unEnergyTpesEj, type: 'Official' },
      { source: 'Ember Implied', valueEj: b.emberImpliedEj, type: 'Hybrid' },
      { source: 'VIIRS NTL', valueEj: b.viirsSatelliteEj, type: 'Satellite' },
      { source: 'Sentinel-5P', valueEj: b.sentinelFlaringAdjEj, type: 'Satellite' },
      { source: 'Bayesian Post.', valueEj: Number(selectedBayes.posteriorMeanEj.toFixed(2)), type: 'Posterior' },
    ];
  }, [selectedCountry, selectedBayes]);

  const uncertaintyRanked = useMemo(() => {
    const q = territoryFilter.trim().toLowerCase();
    return [...results]
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.iso3.toLowerCase().includes(q))
      .sort((a, b) => b.bayesianRelativeUncertaintyPct - a.bayesianRelativeUncertaintyPct);
  }, [results, territoryFilter]);

  const filteredCrosswalk = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MASTER_DATASET_CROSSWALK.filter((row) =>
      pillarFilter === 'All' ? true : row.pillar === pillarFilter
    ).filter(
      (row) =>
        !q ||
        row.variable.toLowerCase().includes(q) ||
        row.description.toLowerCase().includes(q) ||
        row.primaryDatasets.toLowerCase().includes(q)
    );
  }, [pillarFilter, searchQuery]);

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Hierarchical Bayesian Measurement-Error Assimilation · Satellite Proxies (VIIRS NTL, Sentinel-5P) · ISO-3166 Crosswalk
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            Bayesian Multi-Source Energy Balance Harmonizer &amp; Open-Data Crosswalk
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="harmonizer-iso" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Inspect Territory ({countries.length}):
          </label>
          <select
            id="harmonizer-iso"
            value={selectedIso}
            onChange={(e) => onSelectIso(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 font-medium focus:outline-none focus:border-blue-600 max-w-[240px]"
          >
            {sortedCountries.map((c) => (
              <option key={c.iso3} value={c.iso3}>
                {c.name} ({c.iso3})
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-expanded={showBayesEq}
            aria-controls="bayes-equations-panel"
            onClick={() => setShowBayesEq((s) => !s)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showBayesEq ? 'Hide Bayesian Equations' : 'Inspect Bayesian Equations'}
          </button>
        </div>
      </div>

      {showBayesEq && (
        <section
          id="bayes-equations-panel"
          aria-label="Bayesian measurement-error assimilation equations"
          className="bg-slate-900 text-slate-100 rounded-lg p-5 text-xs space-y-3 border border-slate-800"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="text-slate-200 font-semibold">
              Hierarchical Bayesian Measurement-Error Assimilation — {selectedCountry.name} ({selectedCountry.iso3})
            </div>
            <div className="text-[11px] text-slate-400">
              5-channel conjugate precision weighting · DerSimonian–Laird between-source dispersion
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-sky-400">
                Precision-Weighted Posterior Mean
              </div>
              <MathFormula
                display
                tex={`y_{i,k} \\sim \\mathcal{N}\\!\\left(\\theta_i,\\,\\sigma_{i,k}^{2}\\right), \\qquad \\tau_{i,k} = \\sigma_{i,k}^{-2}`}
              />
              <MathFormula
                display
                tex={`\\hat{\\mu}^{\\mathrm{post}}_{i} = \\frac{\\sum_{k=1}^{5} \\tau_{i,k}\\,y_{i,k}}{\\sum_{k=1}^{5} \\tau_{i,k}} = ${selectedBayes.posteriorMeanEj.toFixed(2)}\\;\\mathrm{EJ}`}
              />
            </div>
            <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                95% Posterior Credible Interval &amp; Relative Uncertainty
              </div>
              <MathFormula
                display
                tex={`\\sigma^{\\mathrm{post}}_{i} = \\sqrt{\\left(\\sum_{k=1}^{5}\\tau_{i,k}\\right)^{-1} + 0.28\\,\\hat{s}_{\\mathrm{between}}^{2}} = ${selectedBayes.posteriorSdEj.toFixed(3)}\\;\\mathrm{EJ}`}
              />
              <MathFormula
                display
                tex={`\\mathrm{CI}_{95\\%} = \\hat{\\mu}^{\\mathrm{post}}_{i} \\pm 1.96\\,\\sigma^{\\mathrm{post}}_{i} = \\left[${selectedBayes.ciLowEj.toFixed(2)},\\,${selectedBayes.ciHighEj.toFixed(2)}\\right]\\;\\mathrm{EJ}\\;\\;(\\pm ${selectedBayes.relativeUncertaintyPct.toFixed(1)}\\%)`}
              />
            </div>
          </div>
        </section>
      )}

      {/* Top Grid: Selected Country Multi-Source Assimilation + Global 95% Credible Interval Uncertainty */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6">
        {/* Multi-Source Assimilation Chart */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-950 flex items-center gap-1.5">
                <span>
                  Source Reconciliation — {selectedCountry.name} ({selectedCountry.iso3})
                </span>
                <InfoTooltip termKey="bayesianCi" />
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Fusing official national balances with VIIRS nighttime lights &amp; Sentinel-5P flaring/NO₂ proxies.
              </p>
            </div>
            <div className="text-right font-mono tabular-nums text-xs">
              <div className="font-semibold text-blue-800">
                Posterior: {selectedBayes.posteriorMeanEj.toFixed(2)} EJ
              </div>
              <div className="text-slate-500">
                95% CI [{selectedBayes.ciLowEj.toFixed(2)}, {selectedBayes.ciHighEj.toFixed(2)}]
              </div>
            </div>
          </div>

          <div className="h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceComparisonData} margin={{ top: 10, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} vertical={false} />
                <XAxis
                  dataKey="source"
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                  domain={['auto', 'auto']}
                  unit=" EJ"
                />
                <Tooltip
                  formatter={(val) => [`${Number(val ?? 0).toFixed(2)} EJ`, 'TPES Estimate']}
                  contentStyle={chartTheme.tooltipStyle}
                  labelStyle={chartTheme.tooltipLabelStyle}
                />
                <Bar dataKey="valueEj" radius={[3, 3, 0, 0]}>
                  {sourceComparisonData.map((entry) => (
                    <Cell
                      key={entry.source}
                      fill={
                        entry.type === 'Posterior'
                          ? '#1d4ed8'
                          : entry.type === 'Satellite'
                            ? '#0f766e'
                            : '#94a3b8'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
            <div>
              <div className="text-slate-500">95% CI Half-Width</div>
              <div className="font-mono tabular-nums font-semibold text-slate-950 mt-0.5">
                ±{selectedBayes.relativeUncertaintyPct.toFixed(1)}%
              </div>
            </div>
            <div>
              <div className="text-slate-500">Informal Biomass Share</div>
              <div className="font-mono tabular-nums font-semibold text-amber-700 mt-0.5">
                {(selectedCountry.balanceSources.informalBiomassShare * 100).toFixed(1)}% ({selectedBayes.informalBiomassEj.toFixed(2)} EJ)
              </div>
            </div>
            <div>
              <div className="text-slate-500">Cross-Source Spread</div>
              <div className="font-mono tabular-nums font-semibold text-slate-950 mt-0.5">
                {selectedBayes.sourceDiscrepancyPct.toFixed(1)}%
              </div>
            </div>
          </div>
        </section>

        {/* Global Credible Interval Uncertainty Table */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">
                Global Posterior Credible Intervals ({uncertaintyRanked.length} territories)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ranked by 95% credible interval half-width. Click any row to inspect source divergence.
              </p>
            </div>
            <div className="relative w-full sm:w-44 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                type="search"
                aria-label="Filter territories by name or ISO3"
                value={territoryFilter}
                onChange={(e) => setTerritoryFilter(e.target.value)}
                placeholder="Filter territory..."
                className="w-full pl-8 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="overflow-y-auto max-h-[310px] divide-y divide-slate-100 text-xs">
            {uncertaintyRanked.map((r) => {
              const isSelected = r.iso3 === selectedIso;
              const barWidthPct = Math.min(100, r.bayesianRelativeUncertaintyPct * 3.4);
              return (
                <button
                  key={r.iso3}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectIso(r.iso3)}
                  className={`w-full py-2.5 px-2.5 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-[115px]">
                    <div className="font-medium text-slate-950">{r.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {r.bayesianPosteriorEj.toFixed(2)} EJ [{r.bayesianCiLowEj.toFixed(1)}–{r.bayesianCiHighEj.toFixed(1)}]
                    </div>
                  </div>
                  <div className="flex-1 max-w-[150px]">
                    <div className="h-2 bg-slate-100 rounded-xs overflow-hidden">
                      <div
                        className={`h-full ${
                          r.bayesianRelativeUncertaintyPct > 12
                            ? 'bg-rose-600'
                            : r.bayesianRelativeUncertaintyPct > 5
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                        style={{ width: `${barWidthPct}%` }}
                      />
                    </div>
                  </div>
                  <div className="font-mono tabular-nums text-right w-16 font-semibold text-slate-900">
                    ±{r.bayesianRelativeUncertaintyPct.toFixed(1)}%
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Master Variable-to-Dataset Open-Access Crosswalk */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-950">
              Master Open-Access Variable-to-Dataset Crosswalk
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Harmonized on ISO-3166-1 alpha-3, constant 2021 USD (PPP/MER), TJ/GWh, and tCO₂e across 2000–2024 core + 2025–2026 nowcast layers.
            </p>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search open-access dataset crosswalk by variable or dataset"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dataset or symbol..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-500 focus:outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>
        </div>

        <div
          role="group"
          aria-label="Filter crosswalk by research pillar"
          className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-1"
        >
          {CROSSWALK_FILTERS.map((pf) => (
            <button
              key={pf}
              type="button"
              aria-pressed={pillarFilter === pf}
              onClick={() => setPillarFilter(pf)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pillarFilter === pf
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {pf}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Variable</th>
                <th className="py-2.5 px-4 font-semibold">Description</th>
                <th className="py-2.5 px-4 font-semibold">Primary Open Dataset(s)</th>
                <th className="py-2.5 px-4 font-semibold">Spatial Key &amp; Granularity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCrosswalk.map((row) => (
                <tr key={row.variable} className="hover:bg-slate-50 align-top">
                  <td className="py-3 px-4 text-blue-800 font-medium whitespace-nowrap">
                    {row.variableTex ? (
                      <MathFormula tex={row.variableTex} />
                    ) : (
                      <span className="font-mono">{row.variable}</span>
                    )}
                    <div className="text-[11px] font-sans text-slate-500 font-normal mt-0.5">
                      {row.pillar}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-800 max-w-xs">{row.description}</td>
                  <td className="py-3 px-4 text-slate-900 font-medium max-w-sm">
                    {row.primaryDatasets}
                    <div className="text-[11px] text-slate-600 font-normal mt-0.5">
                      {row.licenseNote}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                    <div>{row.spatialKey}</div>
                    <div className="text-slate-500 mt-0.5">{row.granularity}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
