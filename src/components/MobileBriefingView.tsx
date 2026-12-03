import { FileText, GitCompare, LayoutGrid, Share2 } from 'lucide-react';
import type { ComputedCountryResult, CountryEnergyProfile } from '../types/energy';

interface MobileBriefingViewProps {
  countries: CountryEnergyProfile[];
  results: ComputedCountryResult[];
  selectedCountry: CountryEnergyProfile;
  selectedResult: ComputedCountryResult;
  onSelectIso: (iso3: string) => void;
  onOpenScorecard: () => void;
  onOpenH2H: () => void;
  onOpenPolicyBrief: () => void;
  onSwitchToFullWorkbench: () => void;
}

/**
 * Streamlined single-column "Country Briefing" mode optimized for phones and
 * rapid press/policymaker consumption without dense multi-column tables.
 */
export function MobileBriefingView({
  countries,
  results,
  selectedCountry,
  selectedResult,
  onSelectIso,
  onOpenScorecard,
  onOpenH2H,
  onOpenPolicyBrief,
  onSwitchToFullWorkbench,
}: MobileBriefingViewProps) {
  const sortedByDe = [...results].sort((a, b) => b.deEsi - a.deEsi);
  const deRank = sortedByDe.findIndex((r) => r.iso3 === selectedResult.iso3) + 1;
  const sortedBySj = [...results].sort((a, b) => b.sjEsi - a.sjEsi);
  const sjRank = sortedBySj.findIndex((r) => r.iso3 === selectedResult.iso3) + 1;

  const pillars = [
    { label: 'Fossil Supply Security', val: selectedResult.sFossil, color: '#1d4ed8' },
    { label: 'Critical Mineral Security', val: selectedResult.sMineral, color: '#b45309' },
    { label: 'Grid Flexibility & SAIDI', val: selectedResult.sFlex, color: '#0f766e' },
    { label: 'Planetary Boundary Safe', val: selectedResult.eSafe, color: '#15803d' },
    { label: 'Energy Justice & Access', val: selectedResult.jJust, color: '#4338ca' },
    { label: 'True-Cost Efficiency', val: selectedResult.tTca, color: '#be123c' },
  ];
  const weakestPillar = [...pillars].sort((a, b) => a.val - b.val)[0];
  const topMineral = [...selectedCountry.mineralSupply].sort(
    (a, b) => b.idr * b.pipelineShare - a.idr * a.pipelineShare
  )[0];

  return (
    <div className="max-w-xl mx-auto px-4 py-5 space-y-4">
      {/* Header + Switch to Full Workbench */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
            Country Briefing Mode
          </div>
          <h1 className="text-xl font-bold text-slate-950 font-[var(--font-serif)]">
            {selectedResult.name} ({selectedResult.iso3})
          </h1>
        </div>
        <button
          type="button"
          onClick={onSwitchToFullWorkbench}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md whitespace-nowrap cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Full Workbench</span>
        </button>
      </div>

      {/* Quick Territory Picker */}
      <div>
        <label htmlFor="briefing-country-select" className="sr-only">
          Select economy for mobile briefing
        </label>
        <select
          id="briefing-country-select"
          value={selectedResult.iso3}
          onChange={(e) => onSelectIso(e.target.value)}
          className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg font-medium text-slate-950"
        >
          {[...countries]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => (
              <option key={c.iso3} value={c.iso3}>
                {c.name} ({c.iso3}) — {c.regionGroup}
              </option>
            ))}
        </select>
      </div>

      {/* Primary KPI Pair */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-slate-500">DE-ESI Security</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
            {selectedResult.deEsi.toFixed(3)}
          </div>
          <div className="text-xs font-mono text-slate-600 mt-0.5">
            Rank #{deRank} / {results.length}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-slate-500">SJ-ESI Sustainability</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {selectedResult.sjEsi.toFixed(3)}
          </div>
          <div className="text-xs font-mono text-slate-600 mt-0.5">
            Rank #{sjRank} / {results.length}
          </div>
        </div>
      </div>

      {/* Primary Vulnerability Diagnosis */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Primary Vulnerability Diagnosis
        </div>
        <p className="text-xs text-slate-700 leading-relaxed">
          Weakest structural pillar is{' '}
          <strong className="text-slate-950">{weakestPillar.label}</strong> (
          <span className="font-mono">{weakestPillar.val.toFixed(3)}</span>).{' '}
          {selectedResult.fossilMineralGap >= 0
            ? 'Clean-tech critical mineral concentration poses a sharper bottleneck than legacy fossil fuel imports.'
            : 'Legacy oil and gas import dependence outweighs critical mineral supply-chain exposure.'}
        </p>
        {topMineral && (
          <div className="text-xs bg-slate-50 border border-slate-200 rounded p-2.5 font-mono text-slate-700">
            Top mineral risk: <strong className="capitalize">{topMineral.mineral.replace('_', ' ')}</strong> · IDR{' '}
            {(topMineral.idr * 100).toFixed(0)}% ·{' '}
            {topMineral.partners[0]?.chokepointName ?? 'Global Corridor'}
          </div>
        )}
      </div>

      {/* 6-Pillar Compact Bars */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            6-Pillar Structural Profile
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Bayesian TPES {selectedResult.bayesianPosteriorEj.toFixed(2)} EJ (±
            {selectedResult.bayesianRelativeUncertaintyPct.toFixed(1)}%)
          </span>
        </div>
        <div className="space-y-2">
          {pillars.map((p) => (
            <div key={p.label} className="space-y-0.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700">{p.label}</span>
                <span className="font-mono font-semibold text-slate-950">{p.val.toFixed(3)}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.round(p.val * 100)}%`, backgroundColor: p.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Rapid Share & Policy Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onOpenScorecard}
          className="flex flex-col items-center justify-center gap-1 py-3 px-2 bg-blue-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
        >
          <Share2 className="w-4 h-4" aria-hidden="true" />
          <span>Share Card</span>
        </button>
        <button
          type="button"
          onClick={onOpenH2H}
          className="flex flex-col items-center justify-center gap-1 py-3 px-2 bg-white border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
        >
          <GitCompare className="w-4 h-4" aria-hidden="true" />
          <span>Compare</span>
        </button>
        <button
          type="button"
          onClick={onOpenPolicyBrief}
          className="flex flex-col items-center justify-center gap-1 py-3 px-2 bg-white border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold cursor-pointer"
        >
          <FileText className="w-4 h-4" aria-hidden="true" />
          <span>Brief / Slides</span>
        </button>
      </div>
    </div>
  );
}
