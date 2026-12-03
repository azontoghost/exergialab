import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, SlidersHorizontal, X } from 'lucide-react';
import { triggerTextDownload } from '../engine/codeGenerator';
import { computeAllCountries } from '../engine/mathEngine';
import { useAccessibleModal } from '../hooks/useAccessibleModal';
import { useChartTheme } from '../hooks/useChartTheme';
import type { CountryEnergyProfile, ModelParameters } from '../types/energy';

interface SensitivitySweeperModalProps {
  isOpen: boolean;
  onClose: () => void;
  countries: CountryEnergyProfile[];
  params: ModelParameters;
  selectedIso: string;
}

type SweepParamKey =
  | 'sccUsdPerTonne'
  | 'pm25ShadowUsdPerKg'
  | 'alphaOvershoot'
  | 'w1Fossil'
  | 'w2Mineral'
  | 'w3Flex'
  | 'lambdaFlex';

const SWEEP_PARAMS: Record<
  SweepParamKey,
  { label: string; unit: string; defaultMin: number; defaultMax: number; defaultStep: number }
> = {
  sccUsdPerTonne: {
    label: 'Social Cost of Carbon (SCC)',
    unit: '$/tCO₂',
    defaultMin: 50,
    defaultMax: 400,
    defaultStep: 25,
  },
  pm25ShadowUsdPerKg: {
    label: 'PM₂.₅ Mortality Shadow Price',
    unit: '$/kg',
    defaultMin: 40,
    defaultMax: 300,
    defaultStep: 20,
  },
  alphaOvershoot: {
    label: 'Planetary Overshoot Exponent (α)',
    unit: '',
    defaultMin: 1.0,
    defaultMax: 2.5,
    defaultStep: 0.15,
  },
  w1Fossil: {
    label: 'Fossil Security Weight (w₁)',
    unit: '',
    defaultMin: 0.2,
    defaultMax: 2.0,
    defaultStep: 0.2,
  },
  w2Mineral: {
    label: 'Mineral Security Weight (w₂)',
    unit: '',
    defaultMin: 0.2,
    defaultMax: 2.0,
    defaultStep: 0.2,
  },
  w3Flex: {
    label: 'Grid Flexibility Weight (w₃)',
    unit: '',
    defaultMin: 0.2,
    defaultMax: 2.0,
    defaultStep: 0.2,
  },
  lambdaFlex: {
    label: 'Adequacy vs SAIDI Weight (λ)',
    unit: '',
    defaultMin: 0.1,
    defaultMax: 0.9,
    defaultStep: 0.1,
  },
};

export function SensitivitySweeperModal({
  isOpen,
  onClose,
  countries,
  params,
  selectedIso,
}: SensitivitySweeperModalProps) {
  const chartTheme = useChartTheme();
  const dialogRef = useAccessibleModal(isOpen, onClose);
  const [paramKey, setParamKey] = useState<SweepParamKey>('sccUsdPerTonne');
  const [minVal, setMinVal] = useState(50);
  const [maxVal, setMaxVal] = useState(400);
  const [stepVal, setStepVal] = useState(25);
  const [scope, setScope] = useState<'selected' | 'all'>('all');

  const handleParamChange = (nextKey: SweepParamKey) => {
    setParamKey(nextKey);
    const cfg = SWEEP_PARAMS[nextKey];
    setMinVal(cfg.defaultMin);
    setMaxVal(cfg.defaultMax);
    setStepVal(cfg.defaultStep);
  };

  const sweepValues = useMemo(() => {
    const safeStep = Math.max(stepVal, 0.01);
    const vals: number[] = [];
    for (let v = minVal; v <= maxVal + 1e-9 && vals.length < 40; v += safeStep) {
      vals.push(Number(v.toFixed(4)));
    }
    return vals;
  }, [minVal, maxVal, stepVal]);

  const previewSeries = useMemo(() => {
    if (!isOpen) return [];
    const targetCountry = countries.find((c) => c.iso3 === selectedIso) ?? countries[0];
    if (!targetCountry) return [];

    return sweepValues.map((v) => {
      const nextParams: ModelParameters = { ...params, [paramKey]: v };
      const res = computeAllCountries([targetCountry], nextParams)[0];
      return {
        paramValue: v,
        deEsi: Number(res.deEsi.toFixed(4)),
        sjEsi: Number(res.sjEsi.toFixed(4)),
        tTca: Number(res.tTca.toFixed(4)),
      };
    });
  }, [isOpen, countries, selectedIso, sweepValues, params, paramKey]);

  const buildTidyPanel = () => {
    const targetList =
      scope === 'selected'
        ? countries.filter((c) => c.iso3 === selectedIso)
        : countries;

    const rows: {
      sweep_param: string;
      sweep_value: number;
      iso3: string;
      country_name: string;
      region_group: string;
      shock_scenario: string;
      de_esi: number;
      sj_esi: number;
      s_fossil: number;
      s_mineral: number;
      s_flex: number;
      e_safe: number;
      j_just: number;
      t_tca: number;
      de_rank: number;
      sj_rank: number;
    }[] = [];

    for (const v of sweepValues) {
      const nextParams: ModelParameters = { ...params, [paramKey]: v };
      const computed = computeAllCountries(targetList, nextParams);
      const deSorted = [...computed].sort((a, b) => b.deEsi - a.deEsi);
      const sjSorted = [...computed].sort((a, b) => b.sjEsi - a.sjEsi);
      const deRankMap = new Map(deSorted.map((r, i) => [r.iso3, i + 1]));
      const sjRankMap = new Map(sjSorted.map((r, i) => [r.iso3, i + 1]));

      for (const r of computed) {
        rows.push({
          sweep_param: paramKey,
          sweep_value: v,
          iso3: r.iso3,
          country_name: r.name,
          region_group: r.regionGroup,
          shock_scenario: params.shockScenario,
          de_esi: Number(r.deEsi.toFixed(5)),
          sj_esi: Number(r.sjEsi.toFixed(5)),
          s_fossil: Number(r.sFossil.toFixed(5)),
          s_mineral: Number(r.sMineral.toFixed(5)),
          s_flex: Number(r.sFlex.toFixed(5)),
          e_safe: Number(r.eSafe.toFixed(5)),
          j_just: Number(r.jJust.toFixed(5)),
          t_tca: Number(r.tTca.toFixed(5)),
          de_rank: deRankMap.get(r.iso3) ?? 1,
          sj_rank: sjRankMap.get(r.iso3) ?? 1,
        });
      }
    }
    return rows;
  };

  const handleDownloadCsv = () => {
    const rows = buildTidyPanel();
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]) as (keyof (typeof rows)[number])[];
    const csv = [
      headers.join(','),
      ...rows.map((r) =>
        headers
          .map((h) => {
            const val = String(r[h]);
            return val.includes(',') ? `"${val.replace(/"/g, '""')}"` : val;
          })
          .join(',')
      ),
    ].join('\n');
    triggerTextDownload(
      `exergialab_sweep_${paramKey}_${minVal}_to_${maxVal}_${scope}.csv`,
      csv,
      'text/csv'
    );
  };

  const handleDownloadJson = () => {
    const rows = buildTidyPanel();
    triggerTextDownload(
      `exergialab_sweep_${paramKey}_${minVal}_to_${maxVal}_${scope}.json`,
      JSON.stringify(rows, null, 2),
      'application/json'
    );
  };

  if (!isOpen) return null;

  const estimatedRows = sweepValues.length * (scope === 'all' ? countries.length : 1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sweeper-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-700">
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Batch Scenario Sensitivity Sweeper</span>
            </div>
            <h2 id="sweeper-modal-title" className="text-base font-bold text-slate-950 mt-0.5">
              Generate Tidy Panel Dataset for Stata, R, Python, or Parquet
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sensitivity sweeper"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sweep Definition Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label htmlFor="sweep-param" className="block font-medium text-slate-700 mb-1">
              Parameter to Sweep
            </label>
            <select
              id="sweep-param"
              value={paramKey}
              onChange={(e) => handleParamChange(e.target.value as SweepParamKey)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-slate-950 font-medium"
            >
              {(Object.keys(SWEEP_PARAMS) as SweepParamKey[]).map((k) => (
                <option key={k} value={k}>
                  {SWEEP_PARAMS[k].label} {SWEEP_PARAMS[k].unit ? `(${SWEEP_PARAMS[k].unit})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
            <div>
              <label htmlFor="sweep-min" className="block font-medium text-slate-700 mb-1">
                Min
              </label>
              <input
                id="sweep-min"
                type="number"
                step="any"
                value={minVal}
                onChange={(e) => setMinVal(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 font-mono bg-slate-50 border border-slate-300 rounded text-slate-950"
              />
            </div>
            <div>
              <label htmlFor="sweep-max" className="block font-medium text-slate-700 mb-1">
                Max
              </label>
              <input
                id="sweep-max"
                type="number"
                step="any"
                value={maxVal}
                onChange={(e) => setMaxVal(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 font-mono bg-slate-50 border border-slate-300 rounded text-slate-950"
              />
            </div>
            <div>
              <label htmlFor="sweep-step" className="block font-medium text-slate-700 mb-1">
                Step
              </label>
              <input
                id="sweep-step"
                type="number"
                step="any"
                min={0.01}
                value={stepVal}
                onChange={(e) => setStepVal(Math.max(0.01, Number(e.target.value)))}
                className="w-full px-2.5 py-1.5 font-mono bg-slate-50 border border-slate-300 rounded text-slate-950"
              />
            </div>
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
            <div role="group" aria-label="Export panel scope" className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
              <button
                type="button"
                aria-pressed={scope === 'all'}
                onClick={() => setScope('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  scope === 'all' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                All {countries.length} Territories
              </button>
              <button
                type="button"
                aria-pressed={scope === 'selected'}
                onClick={() => setScope('selected')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  scope === 'selected' ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600'
                }`}
              >
                Selected Only ({selectedIso})
              </button>
            </div>
            <span className="font-mono text-[11px] text-slate-600">
              {sweepValues.length} grid points → {estimatedRows.toLocaleString()} tidy panel rows
            </span>
          </div>
        </div>

        {/* Live Response Curve Preview for Selected Economy */}
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
          <div className="text-xs font-semibold text-slate-800">
            Live Sensitivity Curve — {selectedIso} across {SWEEP_PARAMS[paramKey].label}
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={previewSeries} margin={{ top: 6, right: 16, bottom: 6, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                <XAxis
                  dataKey="paramValue"
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                />
                <YAxis
                  domain={[0, 1]}
                  stroke={chartTheme.axisStroke}
                  tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                />
                <Tooltip contentStyle={chartTheme.tooltipStyle} labelStyle={chartTheme.tooltipLabelStyle} />
                <Legend wrapperStyle={chartTheme.legendStyle} />
                <Line type="monotone" dataKey="deEsi" name="DE-ESI" stroke="#1d4ed8" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="sjEsi" name="SJ-ESI" stroke="#0f766e" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="tTca" name="T_tca" stroke="#9f1d35" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Download Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Tidy Panel CSV</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Parquet-Ready JSON</span>
            </button>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            Ready for pandas / tidyverse / Stata xtset
          </span>
        </div>
      </div>
    </div>
  );
}
