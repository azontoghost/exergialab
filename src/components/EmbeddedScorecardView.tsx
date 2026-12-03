import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { DEFAULT_MODEL_PARAMETERS, GLOBAL_COUNTRIES, SHOCK_SCENARIOS } from '../data/globalEnergyDataset';
import { computeAllCountries } from '../engine/mathEngine';
import type { ModelParameters, ShockScenarioId } from '../types/energy';

interface EmbeddedScorecardViewProps {
  initialIso: string;
  initialParams: ModelParameters;
}

/**
 * Lightweight, responsive standalone widget served at `/embed/scorecard/:iso`
 * for journalists, think tanks, and Substack/blog embeds. Includes a live
 * scenario toggle and automatic Zenodo DOI attribution back to ExergiaLab.
 */
export function EmbeddedScorecardView({
  initialIso,
  initialParams,
}: EmbeddedScorecardViewProps) {
  const [scenario, setScenario] = useState<ShockScenarioId>(initialParams.shockScenario);

  const activeParams = useMemo<ModelParameters>(
    () => ({ ...DEFAULT_MODEL_PARAMETERS, ...initialParams, shockScenario: scenario }),
    [initialParams, scenario]
  );

  const allResults = useMemo(
    () => computeAllCountries(GLOBAL_COUNTRIES, activeParams),
    [activeParams]
  );

  const result = useMemo(
    () => allResults.find((r) => r.iso3 === initialIso) ?? allResults[0],
    [allResults, initialIso]
  );

  const deRank = useMemo(() => {
    const sorted = [...allResults].sort((a, b) => b.deEsi - a.deEsi);
    return sorted.findIndex((r) => r.iso3 === result.iso3) + 1;
  }, [allResults, result.iso3]);

  const sjRank = useMemo(() => {
    const sorted = [...allResults].sort((a, b) => b.sjEsi - a.sjEsi);
    return sorted.findIndex((r) => r.iso3 === result.iso3) + 1;
  }, [allResults, result.iso3]);

  const fullUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/country/${encodeURIComponent(result.iso3)}?s=${encodeURIComponent(scenario)}`
      : '/';

  const pillars = [
    { label: 'Fossil Security', val: result.sFossil, color: '#1d4e89' },
    { label: 'Mineral Security', val: result.sMineral, color: '#b07d2b' },
    { label: 'Grid Flexibility', val: result.sFlex, color: '#0f766e' },
    { label: 'Planetary Safe', val: result.eSafe, color: '#15803d' },
    { label: 'Energy Justice', val: result.jJust, color: '#4338ca' },
    { label: 'True-Cost Eff.', val: result.tTca, color: '#9f1d35' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-3 flex items-center justify-center">
      <article className="w-full max-w-[540px] bg-white border border-slate-200 border-t-4 border-t-[#b91c1c] dark:border-t-[#dc2626] rounded-lg p-4 shadow-xs space-y-3.5">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-widest text-[#9a7332]">
              ExergiaLab Live Transition Scorecard
            </div>
            <h1 className="text-lg font-bold text-slate-950 font-[var(--font-serif)] leading-tight">
              {result.name}{' '}
              <span className="font-mono text-sm font-normal text-slate-500">({result.iso3})</span>
            </h1>
          </div>

          <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
            <span className="sr-only">Live scenario toggle</span>
            <select
              value={scenario}
              onChange={(e) => setScenario(e.target.value as ShockScenarioId)}
              className="px-2 py-1 text-[11px] bg-slate-50 border border-slate-300 rounded font-medium text-slate-900"
            >
              {Object.values(SHOCK_SCENARIOS).map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.label}
                </option>
              ))}
            </select>
          </label>
        </header>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              DE-ESI Security
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold font-mono tabular-nums text-blue-700">
                {result.deEsi.toFixed(3)}
              </span>
              <span className="text-[11px] font-mono text-slate-600">
                #{deRank} / {allResults.length}
              </span>
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              SJ-ESI Sustainability
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {result.sjEsi.toFixed(3)}
              </span>
              <span className="text-[11px] font-mono text-slate-600">
                #{sjRank} / {allResults.length}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
          {pillars.map((p) => (
            <div key={p.label} className="space-y-0.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-600">{p.label}</span>
                <span className="font-mono font-semibold text-slate-900">{p.val.toFixed(2)}</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.round(p.val * 100)}%`, backgroundColor: p.color }}
                />
              </div>
            </div>
          ))}
        </div>

        <footer className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-500">
          <span className="font-mono">
            Bayesian TPES {result.bayesianPosteriorEj.toFixed(2)} EJ (±
            {result.bayesianRelativeUncertaintyPct.toFixed(1)}%) · DOI 10.5281/zenodo.exergialab.2026
          </span>
          <a
            href={fullUrl}
            target="_top"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline whitespace-nowrap"
          >
            <span>Open ExergiaLab</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </footer>
      </article>
    </div>
  );
}
