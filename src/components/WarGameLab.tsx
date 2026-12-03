import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ErrorBar,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useChartTheme } from '../hooks/useChartTheme';
import type { WarGameUrlState } from '../engine/urlState';
import type { LiveEmpiricalBundle, LiveEconomyRow, RegionGroup } from '../types/energy';
import { MathFormula, toSciTex } from './MathFormula';

interface WarGameLabProps {
  selectedIso: string;
  onSelectIso: (iso: string) => void;
  onOpenScorecard: () => void;
  warGameState?: WarGameUrlState;
  onChangeWarGameState?: (next: WarGameUrlState) => void;
}

export function WarGameLab({
  selectedIso,
  onSelectIso,
  onOpenScorecard,
  warGameState,
  onChangeWarGameState,
}: WarGameLabProps) {
  const chartTheme = useChartTheme();
  const [bundle, setBundle] = useState<LiveEmpiricalBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sovereignOnly, setSovereignOnly] = useState(true);
  const [regionFilter, setRegionFilter] = useState<RegionGroup>('All');
  const [searchTerm, setSearchTerm] = useState('');

  // Compound Chokepoint & Mineral Recycling War-Game controls (synced to URL when controlled)
  const [localWg, setLocalWg] = useState<WarGameUrlState>({
    hormuzClosurePct: 0,
    mineralEmbargoPct: 0,
    dunkelflauteStressDays: 0,
    recyclingRatePct: 20,
    copperOreGradePct: 0.65,
  });
  const wg = warGameState ?? localWg;
  const updateWg = (patch: Partial<WarGameUrlState>) => {
    const next = { ...wg, ...patch };
    if (onChangeWarGameState) {
      onChangeWarGameState(next);
    } else {
      setLocalWg(next);
    }
  };

  const hormuzClosurePct = wg.hormuzClosurePct;
  const mineralEmbargoPct = wg.mineralEmbargoPct;
  const dunkelflauteStressDays = wg.dunkelflauteStressDays;
  const recyclingRatePct = wg.recyclingRatePct;
  const copperOreGradePct = wg.copperOreGradePct;

  const setHormuzClosurePct = (v: number) => updateWg({ hormuzClosurePct: v });
  const setMineralEmbargoPct = (v: number) => updateWg({ mineralEmbargoPct: v });
  const setDunkelflauteStressDays = (v: number) => updateWg({ dunkelflauteStressDays: v });
  const setRecyclingRatePct = (v: number) => updateWg({ recyclingRatePct: v });
  const setCopperOreGradePct = (v: number) => updateWg({ copperOreGradePct: v });

  // Load-shock archetype explorer
  const [loadArchetype, setLoadArchetype] = useState<
    'AI_DataCenter_24x7' | 'EV_Evening_Peak' | 'Green_H2_Flexible'
  >('AI_DataCenter_24x7');
  const [showEquations, setShowEquations] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`${import.meta.env.BASE_URL}data/exergialab_live.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<LiveEmpiricalBundle>;
      })
      .then((data) => {
        if (active) {
          setBundle(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load live databank');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const simulatedEconomies = useMemo(() => {
    if (!bundle) return [];
    const hormuzShock = hormuzClosurePct / 100;
    const minShock = mineralEmbargoPct / 100;
    const dunkShock = dunkelflauteStressDays / 21;
    const recDelta = (recyclingRatePct - 20) / 100;

    return bundle.economies
      .filter((e) => (!sovereignOnly || e.is_sovereign_tier === 1))
      .filter((e) => regionFilter === 'All' || e.region_group === regionFilter)
      .filter(
        (e) =>
          !searchTerm.trim() ||
          e.iso3_code.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
          e.country_name.toLowerCase().includes(searchTerm.trim().toLowerCase())
      )
      .map((e) => {
        // War-game perturbation anchored to empirical exposure
        const sFosSim = Math.max(
          0.05,
          e.s_fossil * Math.exp(-0.42 * hormuzShock * e.fossil_idr)
        );
        const sMinSim = Math.max(
          0.05,
          Math.min(
            0.995,
            e.s_mineral *
              Math.exp(-0.55 * minShock * (0.4 + 0.6 * e.ren_share) + 0.35 * recDelta)
          )
        );
        const sFlexSim = Math.max(
          0.05,
          e.s_flex * Math.exp(-0.38 * dunkShock * (0.35 + e.dunkelflaute_share))
        );
        const deSim = Math.pow(sFosSim * sMinSim * sFlexSim, 1 / 3);
        return {
          ...e,
          sFosSim,
          sMinSim,
          sFlexSim,
          deSim,
          deltaDe: deSim - e.de_esi,
        };
      })
      .sort((a, b) => b.deSim - a.deSim);
  }, [
    bundle,
    sovereignOnly,
    regionFilter,
    searchTerm,
    hormuzClosurePct,
    mineralEmbargoPct,
    dunkelflauteStressDays,
    recyclingRatePct,
  ]);

  const mineralFeedbackSeries = useMemo(() => {
    if (!bundle) return [];
    const baseGrade = 1.0;
    const rec = recyclingRatePct / 100;
    const relief = 1 - 0.65 * rec;
    const gradePenalty = 1 + 0.85 * 0.42 * (baseGrade / Math.max(copperOreGradePct, 0.25) - 1);
    return [1.0, 0.8, 0.65, 0.5, 0.4].map((g) => {
      const gp = 1 + 0.85 * 0.42 * (baseGrade / g - 1);
      const pvEroi = 1 / (0.046 * gp * relief + 0.014);
      const windEroi = 1 / (0.025 * (1 + 0.72 * 0.42 * (baseGrade / g - 1)) * (1 - 0.72 * 0.65 * rec) + 0.012);
      return {
        gradeLabel: `${g.toFixed(2)}%`,
        pvEroi: Number(pvEroi.toFixed(2)),
        windEroi: Number(windEroi.toFixed(2)),
        currentMarker: Math.abs(g - copperOreGradePct) < 0.09 ? Number((1 / (0.046 * gradePenalty * relief + 0.014)).toFixed(2)) : null,
      };
    });
  }, [bundle, recyclingRatePct, copperOreGradePct]);

  const loadShockData = useMemo(() => {
    if (!bundle) return [];
    type ValidLoadShockRow = LiveEmpiricalBundle['load_shock_counterfactuals'][number] & {
      distortion_pct: number;
    };
    return bundle.load_shock_counterfactuals
      .filter(
        (r): r is ValidLoadShockRow =>
          r.load_archetype === loadArchetype &&
          r.distortion_pct !== null &&
          Number.isFinite(r.distortion_pct)
      )
      .sort((a, b) => Math.abs(b.distortion_pct) - Math.abs(a.distortion_pct))
      .slice(0, 14);
  }, [bundle, loadArchetype]);

  const sdaChartData = useMemo(() => {
    if (!bundle) return [];
    return bundle.sda_decomposition
      .filter((r) => r.region_iso3 !== 'ROW')
      .sort((a, b) => Math.abs(b.delta_total_ej) - Math.abs(a.delta_total_ej))
      .slice(0, 12);
  }, [bundle]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-12 text-sm text-slate-600">
        Loading harmonized empirical databank (217 economies, 41 MRIO regions, 36 ERA5 zones)…
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-12 text-sm text-red-700">
        Could not load live empirical databank: {error}
      </div>
    );
  }

  const activeSelection: (LiveEconomyRow & { deSim: number; deltaDe: number }) | undefined =
    simulatedEconomies.find((e) => e.iso3_code === selectedIso) ?? simulatedEconomies[0];

  const sunabAtt = bundle.sunab_carbon_pricing[0]?.overall_att ?? 0;
  const sunabSe = bundle.sunab_carbon_pricing[0]?.overall_att_se ?? 0;

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Top Empirical Summary Ribbon */}
      <div className="relative overflow-hidden bg-white border border-slate-200 border-t-2 border-t-[#b91c1c] dark:border-t-[#dc2626] rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#b91c1c] dark:text-[#f87171]">
            Live Empirical Databank · Polyglot Pipeline Output
          </div>
          <h1 className="text-2xl font-semibold text-slate-950 font-[var(--font-serif)] mt-1">
            Chokepoint Disruption War-Game, Mineral–EROI Feedback &amp; Causal Evidence
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Backed directly by {bundle.metadata.economies_total} ISO-3 economies (
            {bundle.metadata.sovereign_tier_count} sovereign-tier{' '}
            <MathFormula tex="\ge 10^{6}" /> pop &amp; <MathFormula tex="\ge 80\%" /> observed),{' '}
            {bundle.metadata.mrio_regions}-region Exergy MRIO + SDA, {bundle.metadata.era5_zones} Copernicus ERA5 hourly zones, and{' '}
            {bundle.metadata.bayesian.n_channels}-channel Bayesian harmonization (
            <MathFormula tex={`\\max \\widehat{R} = ${bundle.metadata.bayesian.max_rhat}`} />).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            aria-expanded={showEquations}
            aria-controls="wargame-equations-panel"
            onClick={() => setShowEquations((s) => !s)}
            className="px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            {showEquations ? 'Hide War-Game Equations' : 'Inspect Equations'}
          </button>
          <button
            type="button"
            aria-pressed={sovereignOnly}
            onClick={() => setSovereignOnly((v) => !v)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
              sovereignOnly
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {sovereignOnly
              ? `Sovereign Tier (${bundle.metadata.sovereign_tier_count})`
              : `All Territories (${bundle.metadata.economies_total})`}
          </button>
          <button
            type="button"
            onClick={onOpenScorecard}
            className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer"
          >
            Share Country Card ({selectedIso})
          </button>
        </div>
      </div>

      {showEquations && (
        <section
          id="wargame-equations-panel"
          aria-label="Compound shock perturbation and mineral EROI equations"
          className="bg-slate-900 text-slate-100 rounded-lg p-5 text-xs space-y-3 border border-slate-800"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="text-slate-200 font-semibold">
              Compound Shock Perturbation &amp; Mineral–EROI Feedback Equations
            </div>
            <div className="text-[11px] text-slate-400">
              Live sliders · <MathFormula tex={`\\delta_{\\mathrm{H}}=${(hormuzClosurePct / 100).toFixed(2)},\\;\\delta_{\\mathrm{min}}=${(mineralEmbargoPct / 100).toFixed(2)},\\;r_{\\mathrm{rec}}=${(recyclingRatePct / 100).toFixed(2)},\\;g=${copperOreGradePct.toFixed(2)}\\%`} />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-sky-400">
                Shock-Perturbed DE-ESI Pillars
              </div>
              <MathFormula
                display
                tex={`S_{\\mathrm{fos}}' = S_{\\mathrm{fos}}\\,e^{-0.42\\,\\delta_{\\mathrm{H}}\\,\\mathrm{IDR}_{\\mathrm{fos}}}, \\quad S_{\\mathrm{min}}' = S_{\\mathrm{min}}\\,e^{-0.55\\,\\delta_{\\mathrm{min}}(0.4 + 0.6\\,r_{\\mathrm{ren}}) + 0.35\\,\\Delta r_{\\mathrm{rec}}}`}
              />
              <MathFormula
                display
                tex={`S_{\\mathrm{flex}}' = S_{\\mathrm{flex}}\\,e^{-0.38\\,\\delta_{\\mathrm{dunk}}(0.35 + \\phi_{\\mathrm{dunk}})}, \\qquad \\mathrm{DE\\text{-}ESI}' = \\left(S_{\\mathrm{fos}}'\\cdot S_{\\mathrm{min}}'\\cdot S_{\\mathrm{flex}}'\\right)^{1/3}`}
              />
            </div>
            <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                Ore-Grade Degradation &amp; Circular Recycling EROI Feedback
              </div>
              <MathFormula
                display
                tex={`\\mathrm{EROI}_{\\mathrm{PV}}(g, r_{\\mathrm{rec}}) = \\left[${toSciTex(0.046, 2)}\\left(1 + 0.357\\left(\\frac{g_0}{g} - 1\\right)\\right)(1 - 0.65\\,r_{\\mathrm{rec}}) + ${toSciTex(0.014, 2)}\\right]^{-1}`}
              />
              <MathFormula
                display
                tex={`\\Delta X^{\\mathrm{cons}}_{2005\\to 2024} = \\Delta X_{\\mathrm{int}} + \\Delta X_{\\mathrm{str}} + \\Delta X_{\\mathrm{dem}}`}
              />
            </div>
          </div>
        </section>
      )}

      {/* War-Game Controls + Live Rank Shifts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Compound Shock &amp; Circularity Controls</h2>
            <button
              type="button"
              onClick={() => {
                setHormuzClosurePct(0);
                setMineralEmbargoPct(0);
                setDunkelflauteStressDays(0);
                setRecyclingRatePct(20);
                setCopperOreGradePct(0.65);
              }}
              className="text-xs text-blue-700 hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block cursor-pointer">
              <div className="flex justify-between font-medium text-slate-700 mb-1">
                <span>Hormuz / Maritime Chokepoint Disruption</span>
                <span className="font-mono text-slate-900">{hormuzClosurePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={hormuzClosurePct}
                aria-valuetext={`${hormuzClosurePct} percent`}
                onChange={(e) => setHormuzClosurePct(Number(e.target.value))}
                className="w-full sci-slider"
              />
            </label>

            <label className="block cursor-pointer">
              <div className="flex justify-between font-medium text-slate-700 mb-1">
                <span>Critical Mineral / Polysilicon Embargo</span>
                <span className="font-mono text-slate-900">{mineralEmbargoPct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={mineralEmbargoPct}
                aria-valuetext={`${mineralEmbargoPct} percent`}
                onChange={(e) => setMineralEmbargoPct(Number(e.target.value))}
                className="w-full sci-slider"
              />
            </label>

            <label className="block cursor-pointer">
              <div className="flex justify-between font-medium text-slate-700 mb-1">
                <span>Extended Dunkelflaute Stress Window</span>
                <span className="font-mono text-slate-900">{dunkelflauteStressDays} days</span>
              </div>
              <input
                type="range"
                min={0}
                max={21}
                step={1}
                value={dunkelflauteStressDays}
                aria-valuetext={`${dunkelflauteStressDays} days`}
                onChange={(e) => setDunkelflauteStressDays(Number(e.target.value))}
                className="w-full sci-slider"
              />
            </label>

            <hr className="border-slate-200" />

            <label className="block cursor-pointer">
              <div className="flex justify-between font-medium text-slate-700 mb-1">
                <span>Closed-Loop Mineral Recycling Policy</span>
                <span className="font-mono text-emerald-700">{recyclingRatePct}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={80}
                step={5}
                value={recyclingRatePct}
                aria-valuetext={`${recyclingRatePct} percent`}
                onChange={(e) => setRecyclingRatePct(Number(e.target.value))}
                className="w-full sci-slider"
              />
            </label>

            <label className="block cursor-pointer">
              <div className="flex justify-between font-medium text-slate-700 mb-1">
                <span>Global Copper Ore Head Grade</span>
                <span className="font-mono text-slate-900">{copperOreGradePct.toFixed(2)}%</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1.0}
                step={0.05}
                value={copperOreGradePct}
                aria-valuetext={`${copperOreGradePct.toFixed(2)} percent`}
                onChange={(e) => setCopperOreGradePct(Number(e.target.value))}
                className="w-full sci-slider"
              />
            </label>
          </div>

          {activeSelection && (
            <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5 text-xs">
              <div className="font-semibold text-slate-900 flex items-center justify-between">
                <span>
                  {activeSelection.country_name} ({activeSelection.iso3_code})
                </span>
                <span
                  className={`font-mono font-bold ${
                    activeSelection.deltaDe >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {activeSelection.deltaDe >= 0 ? '+' : ''}
                  {(activeSelection.deltaDe * 100).toFixed(2)} pp
                </span>
              </div>
              <div className="text-slate-600">
                Simulated DE-ESI: <strong>{activeSelection.deSim.toFixed(3)}</strong> (baseline{' '}
                {activeSelection.de_esi.toFixed(3)}) · SJ-ESI:{' '}
                <strong>{activeSelection.sj_esi.toFixed(3)}</strong>
              </div>
              <div className="text-slate-600">
                Bayesian TPES: <strong>{activeSelection.bayesian_post_ej.toFixed(2)} EJ</strong> [
                {activeSelection.bayesian_ci95_low_ej.toFixed(2)},{' '}
                {activeSelection.bayesian_ci95_high_ej.toFixed(2)}]
              </div>
              <div className="text-[11px] text-slate-500">
                SAIDI provenance: <span className="font-mono">{activeSelection.saidi_source}</span>
              </div>
            </div>
          )}
        </div>

        {/* Live Empirical League Table */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <h2 className="text-sm font-bold text-slate-900">
              Empirical League Table ({simulatedEconomies.length} economies shown)
            </h2>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter league table by region"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value as RegionGroup)}
                className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
              >
                <option value="All">All Regions</option>
                <option value="Europe">Europe</option>
                <option value="Americas">Americas</option>
                <option value="Asia-Pacific">Asia-Pacific</option>
                <option value="Africa & MENA">Africa &amp; MENA</option>
              </select>
              <input
                type="search"
                aria-label="Filter league table by ISO3 or country name"
                placeholder="Filter ISO3 or country…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="text-xs border border-slate-300 rounded px-2.5 py-1 w-44"
              />
            </div>
          </div>

          <div className="overflow-x-auto max-h-[370px] border border-slate-200 rounded">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Economy</th>
                  <th className="py-2 px-3 text-right">Sim DE-ESI</th>
                  <th className="py-2 px-3 text-right">
                    <MathFormula tex="\Delta\,\mathrm{Shock}" />
                  </th>
                  <th className="py-2 px-3 text-right">SJ-ESI</th>
                  <th className="py-2 px-3 text-right">TPES (95% CI, EJ)</th>
                  <th className="py-2 px-3">SAIDI Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {simulatedEconomies.slice(0, 60).map((row, idx) => (
                  <tr
                    key={row.iso3_code}
                    tabIndex={0}
                    aria-selected={row.iso3_code === selectedIso}
                    onClick={() => onSelectIso(row.iso3_code)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectIso(row.iso3_code);
                      }
                    }}
                    className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 ${
                      row.iso3_code === selectedIso ? 'bg-blue-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-1.5 px-3 font-mono text-slate-500">{idx + 1}</td>
                    <td className="py-1.5 px-3 font-medium text-slate-900">
                      {row.country_name}{' '}
                      <span className="text-slate-500 font-mono">({row.iso3_code})</span>
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono font-semibold text-slate-900">
                      {row.deSim.toFixed(3)}
                    </td>
                    <td
                      className={`py-1.5 px-3 text-right font-mono ${
                        row.deltaDe >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {row.deltaDe >= 0 ? '+' : ''}
                      {(row.deltaDe * 100).toFixed(1)}pp
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-700">
                      {row.sj_esi.toFixed(3)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono text-slate-600">
                      {row.bayesian_post_ej.toFixed(2)} [{row.bayesian_ci95_low_ej.toFixed(2)},{' '}
                      {row.bayesian_ci95_high_ej.toFixed(2)}]
                    </td>
                    <td className="py-1.5 px-3">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          row.saidi_source === 'income_governance_proxy'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {row.saidi_source === 'income_governance_proxy' ? 'proxy' : 'direct'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 2: Mineral-EROI Feedback + Hourly AI Data Center Load-Shock Counterfactual */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Mineral–EROI Dynamic Feedback (Ore Grade Degradation vs. Recycling)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 mb-3">
            Grid-buffered Solar PV (+4h storage) and Onshore Wind EROI across declining copper head grades at {recyclingRatePct}% closed-loop recycling.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mineralFeedbackSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                <XAxis
                  dataKey="gradeLabel"
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                  domain={[0, 'auto']}
                />
                <Tooltip contentStyle={chartTheme.tooltipStyle} labelStyle={chartTheme.tooltipLabelStyle} />
                <Line type="monotone" dataKey="windEroi" name="Onshore Wind EROI" stroke="#1d4e89" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="pvEroi" name="Solar PV (4h Storage) EROI" stroke="#b07d2b" strokeWidth={2.5} dot={{ r: 4 }} />
                <ReferenceLine
                  y={10}
                  stroke={chartTheme.referenceStroke}
                  strokeDasharray="4 4"
                  label={{ value: 'EROI = 10', fontSize: 10, fill: chartTheme.axisTickFill }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Hourly Marginal vs. Annual-Average Carbon Distortion (36 ERA5 Zones)
              </h3>
              <p className="text-xs text-slate-600">
                Percent error when using annual-average grid factors instead of merit-order hourly MEF.
              </p>
            </div>
            <select
              aria-label="Select electrification load archetype"
              value={loadArchetype}
              onChange={(e) => setLoadArchetype(e.target.value as typeof loadArchetype)}
              className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
            >
              <option value="AI_DataCenter_24x7">24/7 AI Data Center</option>
              <option value="EV_Evening_Peak">EV Evening Peak</option>
              <option value="Green_H2_Flexible">Flexible Green H₂</option>
            </select>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={loadShockData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                <XAxis
                  type="number"
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                  unit="%"
                />
                <YAxis
                  type="category"
                  dataKey="iso3_code"
                  width={42}
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                />
                <Tooltip contentStyle={chartTheme.tooltipStyle} labelStyle={chartTheme.tooltipLabelStyle} />
                <ReferenceLine x={0} stroke={chartTheme.zeroLineStroke} />
                <Bar dataKey="distortion_pct" name="Hourly vs Annual Distortion (%)">
                  {loadShockData.map((entry) => (
                    <Cell
                      key={entry.iso3_code}
                      fill={entry.distortion_pct >= 0 ? '#9f1d35' : '#0f766e'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Quasi-Experimental Causal Evidence + 41-Region SDA Decomposition */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Quasi-Experimental Causal Identification (Event Study &amp; Staggered DiD)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 mb-3">
            2022 Energy-Shock event study (high vs. low pre-2022 fossil <MathFormula tex="\mathrm{IDR}" />, ref = 2021) alongside Sun &amp; Abraham (2021) Carbon-Pricing{' '}
            <strong className="text-emerald-700">
              <MathFormula tex={`\\mathrm{ATT} = +${toSciTex(sunabAtt, 2)}`} />
            </strong>{' '}
            (<MathFormula tex={`\\mathrm{SE} = ${toSciTex(sunabSe, 2)}`} />).
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={bundle.event_study_2022}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                <XAxis
                  dataKey="year"
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                  domain={[-0.01, 0.006]}
                />
                <Tooltip contentStyle={chartTheme.tooltipStyle} labelStyle={chartTheme.tooltipLabelStyle} />
                <ReferenceLine y={0} stroke={chartTheme.zeroLineStroke} />
                <ReferenceLine x={2021} stroke={chartTheme.referenceStroke} strokeDasharray="4 4" />
                <Line type="monotone" dataKey="estimate" name="DE-ESI Event Study Coef" stroke="#1d4e89" strokeWidth={2.5} dot={{ r: 4 }}>
                  <ErrorBar dataKey="std_error" stroke="#1d4e89" width={4} />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900">
            Structural Decomposition Analysis (SDA, 2005–2024 Embodied Exergy Change)
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 mb-3">
            Exact Dietzenbacher–Los polar decomposition{' '}
            <MathFormula tex="\Delta X = \Delta X_{\mathrm{int}} + \Delta X_{\mathrm{str}} + \Delta X_{\mathrm{dem}}" />{' '}
            of consumption exergy change (EJ) into intensity, trade-structure, and final-demand effects.
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sdaChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                <XAxis
                  dataKey="region_iso3"
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                />
                <YAxis
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill }}
                />
                <Tooltip contentStyle={chartTheme.tooltipStyle} labelStyle={chartTheme.tooltipLabelStyle} />
                <ReferenceLine y={0} stroke={chartTheme.zeroLineStroke} />
                <Bar dataKey="delta_intensity_ej" stackId="a" name="Intensity Effect (EJ)" fill="#0f766e" />
                <Bar dataKey="delta_structure_ej" stackId="a" name="Trade Structure Effect (EJ)" fill="#b07d2b" />
                <Bar dataKey="delta_demand_ej" stackId="a" name="Final Demand Effect (EJ)" fill="#1d4ed8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
