import { useId, useMemo, useState, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { simulateHourlyEra5Grid } from '../engine/mathEngine';
import { useChartTheme } from '../hooks/useChartTheme';
import type {
  CountryEnergyProfile,
  Era5PhysicsParams,
  LoadAdderType,
  ModelParameters,
  SeasonProfile,
} from '../types/energy';
import { InfoTooltip } from './InfoTooltip';
import { MathFormula, toSciTex } from './MathFormula';

interface HourlyGridLabProps {
  countries: CountryEnergyProfile[];
  params: ModelParameters;
  selectedIso: string;
  onSelectIso: (iso3: string) => void;
  onUpdateParams: (updater: (prev: ModelParameters) => ModelParameters) => void;
}

const SEASON_OPTIONS: { id: SeasonProfile; label: string }[] = [
  { id: 'winter_dunkelflaute', label: 'Winter Dunkelflaute' },
  { id: 'summer_peak', label: 'Summer Peak' },
  { id: 'spring_shoulder', label: 'Spring Shoulder' },
  { id: 'autumn_wind', label: 'Autumn High Wind' },
];

const LOAD_ADDERS: { id: LoadAdderType; label: string; desc: string }[] = [
  { id: 'ai_datacenter', label: 'AI Data Center (24/7 Flat)', desc: 'Continuous high-load-factor hyperscale cluster' },
  { id: 'ev_smart', label: 'EV Smart Charging', desc: 'Midday solar soak + overnight off-peak valley' },
  { id: 'green_h2', label: 'Green H₂ Electrolyzer', desc: 'Flexible dispatch tracking high wind/solar hours' },
  { id: 'heat_pump', label: 'Residential Heat Pumps', desc: 'Morning and evening thermal peaks' },
];

export function HourlyGridLab({
  countries,
  params,
  selectedIso,
  onSelectIso,
  onUpdateParams,
}: HourlyGridLabProps) {
  const chartTheme = useChartTheme();
  const [season, setSeason] = useState<SeasonProfile>('winter_dunkelflaute');
  const [loadAdder, setLoadAdder] = useState<LoadAdderType>('ai_datacenter');
  const [addedPeakMw, setAddedPeakMw] = useState(250);
  const [showPhysics, setShowPhysics] = useState(false);
  const loadCapacityId = useId();

  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries]
  );

  const country = useMemo(
    () => countries.find((c) => c.iso3 === selectedIso) ?? countries[0],
    [countries, selectedIso]
  );

  const sim = useMemo(
    () => simulateHourlyEra5Grid(country, season, loadAdder, addedPeakMw, params),
    [country, season, loadAdder, addedPeakMw, params]
  );

  const dunkelflauteSpans = useMemo(() => {
    const spans: { start: string; end: string }[] = [];
    let open: string | null = null;
    for (let i = 0; i < sim.points.length; i++) {
      const pt = sim.points[i];
      if (pt.isDunkelflaute && open === null) {
        open = pt.label;
      } else if (!pt.isDunkelflaute && open !== null) {
        spans.push({ start: open, end: sim.points[i - 1].label });
        open = null;
      }
    }
    if (open !== null) {
      spans.push({ start: open, end: sim.points[sim.points.length - 1].label });
    }
    return spans;
  }, [sim.points]);

  const updateEra5 = <K extends keyof Era5PhysicsParams>(key: K, val: Era5PhysicsParams[K]) => {
    onUpdateParams((p) => ({
      ...p,
      era5: { ...p.era5, [key]: val },
    }));
  };

  return (
    <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
      {/* Header & Season Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1 max-w-3xl">
          <p className="text-xs font-medium text-slate-500">
            Copernicus ERA5 100m Wind &amp; SSRD Physics · Hourly Marginal Emission Factors (MEF) vs. Annual Average (AEF)
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            Hourly Marginal Footprint Nowcaster &amp; ERA5 Physics Engine
          </h1>
        </div>

        <div
          role="group"
          aria-label="Seasonal ERA5 weather profile"
          className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-md self-start lg:self-auto"
        >
          {SEASON_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={season === opt.id}
              onClick={() => setSeason(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                season === opt.id
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Console */}
      <div className="grid grid-cols-1 xl:grid-cols-[330px_1fr] gap-6 items-start">
        {/* Left Physics & Load Control Rail */}
        <aside
          aria-label="Grid and ERA5 physics parameters"
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-5 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto"
        >
          {/* Bidding Zone / Country Selector */}
          <div className="space-y-1.5">
            <label htmlFor="hourly-country-select" className="block text-xs font-semibold text-slate-900">
              Bidding Zone / Country Grid ({countries.length} territories)
            </label>
            <select
              id="hourly-country-select"
              value={selectedIso}
              onChange={(e) => onSelectIso(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 font-medium focus:outline-none focus:border-blue-600 focus:bg-white"
            >
              {sortedCountries.map((c) => (
                <option key={c.iso3} value={c.iso3}>
                  {c.name} ({c.iso3}) — Base {c.hourlyBaseLoadGw} GW
                </option>
              ))}
            </select>
          </div>

          {/* Incremental Electrified Load Profile */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h2 className="text-xs font-semibold text-slate-900">
              Incremental Electrification Load Test
            </h2>
            <div role="group" aria-label="Electrification load profile" className="space-y-1.5">
              {LOAD_ADDERS.map((la) => (
                <button
                  key={la.id}
                  type="button"
                  aria-pressed={loadAdder === la.id}
                  onClick={() => setLoadAdder(la.id)}
                  className={`w-full text-left px-3 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                    loadAdder === la.id
                      ? 'bg-blue-50/70 border-blue-600 text-slate-950'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-semibold">{la.label}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{la.desc}</div>
                </button>
              ))}
            </div>

            <div className="pt-2 space-y-1">
              <div className="flex justify-between text-xs">
                <label htmlFor={loadCapacityId} className="text-slate-700 cursor-pointer">
                  New Load Capacity
                </label>
                <span className="font-mono tabular-nums font-medium text-slate-900">{addedPeakMw} MW</span>
              </div>
              <input
                id={loadCapacityId}
                type="range"
                min={50}
                max={1000}
                step={25}
                value={addedPeakMw}
                aria-valuetext={`${addedPeakMw} megawatts`}
                onChange={(e) => setAddedPeakMw(parseInt(e.target.value, 10))}
                className="w-full sci-slider"
              />
            </div>
          </div>

          {/* ERA5 Physics Constants (Synced to 02_era5_renewable_cf.py) */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div>
              <h2 className="text-xs font-semibold text-slate-900">
                ERA5 Physics Parameters (Synced to Python)
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Adjusting these updates 02_era5_renewable_cf.py and config/params.yaml directly.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="turbine-model" className="block text-[11px] text-slate-500 mb-1">
                  Wind Turbine
                </label>
                <select
                  id="turbine-model"
                  value={params.era5.turbineModel}
                  onChange={(e) =>
                    updateEra5('turbineModel', e.target.value as Era5PhysicsParams['turbineModel'])
                  }
                  className="w-full px-2 py-1.5 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded text-slate-900"
                >
                  <option value="Vestas_V112_3MW">Vestas_V112_3MW</option>
                  <option value="IEA_15MW_Offshore">IEA_15MW_Offshore</option>
                  <option value="Enercon_E126_7MW">Enercon_E126_7MW</option>
                </select>
              </div>
              <div>
                <label htmlFor="pv-model" className="block text-[11px] text-slate-500 mb-1">
                  PV Module
                </label>
                <select
                  id="pv-model"
                  value={params.era5.pvPanelModel}
                  onChange={(e) =>
                    updateEra5('pvPanelModel', e.target.value as Era5PhysicsParams['pvPanelModel'])
                  }
                  className="w-full px-2 py-1.5 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded text-slate-900"
                >
                  <option value="CSi">CSi</option>
                  <option value="CdTe">CdTe</option>
                  <option value="Perovskite_Tandem">Perovskite_Tandem</option>
                </select>
              </div>
            </div>

            <PhysicsSlider
              label={
                <>
                  Cut-in Wind Speed (<MathFormula tex="v_{\mathrm{cut\text{-}in}}" />)
                </>
              }
              value={params.era5.vCutIn}
              min={2.0}
              max={4.5}
              step={0.1}
              display={`${params.era5.vCutIn.toFixed(1)} m/s`}
              onChange={(v) => updateEra5('vCutIn', v)}
            />
            <PhysicsSlider
              label={
                <>
                  Rated Wind Speed (<MathFormula tex="v_{\mathrm{rated}}" />)
                </>
              }
              value={params.era5.vRated}
              min={9.5}
              max={15.0}
              step={0.5}
              display={`${params.era5.vRated.toFixed(1)} m/s`}
              onChange={(v) => updateEra5('vRated', v)}
            />
            <PhysicsSlider
              label={
                <>
                  PV Temp. Derating (<MathFormula tex="\gamma_T" />)
                </>
              }
              value={params.era5.gammaT}
              min={-0.0055}
              max={-0.002}
              step={0.0005}
              display={`${(params.era5.gammaT * 100).toFixed(2)}%/°C`}
              onChange={(v) => updateEra5('gammaT', v)}
            />
            <PhysicsSlider
              label={
                <>
                  PV Performance Ratio (<MathFormula tex="\mathrm{PR}" />)
                </>
              }
              value={params.era5.performanceRatio}
              min={0.72}
              max={0.93}
              step={0.01}
              display={params.era5.performanceRatio.toFixed(2)}
              onChange={(v) => updateEra5('performanceRatio', v)}
            />
          </div>

          <div className="pt-3 border-t border-slate-100">
            <button
              type="button"
              aria-expanded={showPhysics}
              aria-controls="era5-equations-panel"
              onClick={() => setShowPhysics((s) => !s)}
              className="w-full py-2 px-3 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
            >
              {showPhysics ? 'Hide ERA5 Physics Equations' : 'Inspect ERA5 Physics Equations'}
            </button>
          </div>
        </aside>

        {/* Right Charts Stage */}
        <div className="space-y-6 min-w-0">
          {showPhysics && (
            <section
              id="era5-equations-panel"
              aria-label="ERA5 renewable physics equations"
              className="bg-slate-900 text-slate-100 rounded-lg p-5 text-xs space-y-3 border border-slate-800"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="text-slate-200 font-semibold">
                  Copernicus ERA5 Renewable Physics &amp; Marginal Distortion Formulation
                </div>
                <div className="text-[11px] text-slate-400">
                  <MathFormula
                    tex={`\\gamma_T = ${toSciTex(params.era5.gammaT, 2)}\\;^{\\circ}\\mathrm{C}^{-1},\\;\\mathrm{NOCT}=${params.era5.noct}^{\\circ}\\mathrm{C},\\;\\mathrm{PR}=${params.era5.performanceRatio.toFixed(2)}`}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-sky-400">
                    Piecewise Cubic Wind &amp; NOCT Solar PV Models
                  </div>
                  <MathFormula
                    display
                    tex={`\\mathrm{CF}_{\\mathrm{wind}}(v) = \\begin{cases} 0, & v < v_{\\mathrm{cut\\text{-}in}} \\text{ or } v > v_{\\mathrm{cut\\text{-}out}} \\\\ \\dfrac{v^{3} - ${params.era5.vCutIn.toFixed(1)}^{3}}{${params.era5.vRated.toFixed(1)}^{3} - ${params.era5.vCutIn.toFixed(1)}^{3}}, & v_{\\mathrm{cut\\text{-}in}} \\le v < v_{\\mathrm{rated}} \\\\ 1, & v_{\\mathrm{rated}} \\le v \\le v_{\\mathrm{cut\\text{-}out}} \\end{cases}`}
                  />
                  <MathFormula
                    display
                    tex={`T_{\\mathrm{cell}} = T_{\\mathrm{amb}} + \\frac{\\mathrm{NOCT} - 20}{8.0 \\times 10^{2}}\\,G, \\quad \\mathrm{CF}_{\\mathrm{solar}} = \\mathrm{PR}\\cdot\\frac{G}{1.0 \\times 10^{3}}\\left[1 + \\gamma_T(T_{\\mathrm{cell}} - 25)\\right]`}
                  />
                </div>
                <div className="space-y-2 bg-slate-950/60 border border-slate-800/80 rounded-md p-3.5">
                  <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                    Hourly Marginal vs. Annual-Average Carbon Accounting
                  </div>
                  <MathFormula
                    display
                    tex={`E_{\\mathrm{MEF}} = 10^{-3}\\sum_{h=0}^{23} L_h\\,\\mathrm{MEF}_h = ${sim.addedLoadMarginalTonnesCo2.toFixed(1)}\\;\\mathrm{tCO_2\\,day^{-1}}`}
                  />
                  <MathFormula
                    display
                    tex={`\\Delta_{\\mathrm{MEF/AEF}} = \\frac{E_{\\mathrm{MEF}} - E_{\\mathrm{AEF}}}{E_{\\mathrm{AEF}}} \\times 10^{2}\\% = ${sim.distortionPct >= 0 ? '+' : ''}${sim.distortionPct.toFixed(1)}\\%`}
                  />
                </div>
              </div>
            </section>
          )}

          {/* 4-Column Marginal vs Average Carbon Footprint Strip */}
          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="space-y-1">
                <div className="text-xs text-slate-600 font-medium">Marginal Carbon Footprint</div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-950">
                    {sim.addedLoadMarginalTonnesCo2.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-500">
                    <MathFormula tex="\mathrm{tCO_2\,day^{-1}}" />
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-600">
                  Mean <MathFormula tex="\mathrm{MEF}" /> {sim.avgMefGCo2Kwh.toFixed(0)}{' '}
                  <MathFormula tex="\mathrm{gCO_2\,kWh^{-1}}" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-slate-600 font-medium">Legacy Annual-Avg Footprint</div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-700">
                    {sim.addedLoadAverageTonnesCo2.toFixed(1)}
                  </span>
                  <span className="text-xs text-slate-500">
                    <MathFormula tex="\mathrm{tCO_2\,day^{-1}}" />
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-600">
                  Mean <MathFormula tex="\mathrm{AEF}" /> {sim.avgAefGCo2Kwh.toFixed(0)}{' '}
                  <MathFormula tex="\mathrm{gCO_2\,kWh^{-1}}" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-slate-600 font-medium">Average-Factor Distortion Error</div>
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-2xl font-bold font-mono tabular-nums ${
                      Math.abs(sim.distortionPct) > 20 ? 'text-rose-700' : 'text-blue-700'
                    }`}
                  >
                    {sim.distortionPct >= 0 ? '+' : ''}
                    {sim.distortionPct.toFixed(1)}
                  </span>
                  <span className="text-xs font-mono text-slate-500">%</span>
                </div>
                <div className="text-xs text-slate-600">
                  {sim.distortionPct >= 0
                    ? 'Annual average understates true emissions'
                    : 'Flexible load beats grid average'}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-slate-600 font-medium">ERA5 Dunkelflaute Exposure</div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-bold font-mono tabular-nums text-slate-950">
                    {sim.dunkelflauteHours}
                  </span>
                  <span className="text-xs font-mono text-slate-500">hrs / 24h</span>
                </div>
                <div className="text-xs font-mono text-slate-600">
                  <MathFormula tex={`\\mathrm{CF}_{\\mathrm{wind}}=${(sim.meanCfWind * 100).toFixed(1)}\\%`} /> ·{' '}
                  <MathFormula tex={`\\mathrm{CF}_{\\mathrm{solar}}=${(sim.meanCfSolar * 100).toFixed(1)}\\%`} />
                </div>
              </div>
            </div>
          </section>

          {/* Chart 1: Hourly Marginal (MEF) vs Average (AEF) Emission Intensity + Added Load */}
          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-950 flex items-center gap-1.5">
                  <span>
                    Hourly Marginal (MEF) vs. Average (AEF) Grid Carbon Intensity — {country.name}
                  </span>
                  <InfoTooltip termKey="mefAef" />
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shaded rose intervals indicate Dunkelflaute hours (
                  <MathFormula tex="\mathrm{CF}_{\mathrm{wind}} < 5\% \;\land\; \mathrm{CF}_{\mathrm{solar}} < 5\%" />
                  ).
                </p>
              </div>
              <div className="text-xs font-mono text-slate-500">
                Daily Added Energy: {sim.addedLoadMwhDay.toFixed(0)} MWh
              </div>
            </div>

            <div className="h-[275px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={sim.points} margin={{ top: 8, right: 18, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                  <XAxis
                    dataKey="label"
                    stroke={chartTheme.axisStroke}
                    tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                    interval={2}
                  />
                  <YAxis
                    yAxisId="ef"
                    stroke={chartTheme.axisStroke}
                    tick={{ fontSize: 11, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                    label={{
                      value: 'gCO₂e / kWh',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: chartTheme.axisTitleFill },
                    }}
                  />
                  <YAxis
                    yAxisId="load"
                    orientation="right"
                    stroke={chartTheme.axisStroke}
                    tick={{ fontSize: 11, fill: '#14b8a6', fontFamily: 'IBM Plex Mono' }}
                    label={{
                      value: 'Added Load (GW)',
                      angle: 90,
                      position: 'insideRight',
                      style: { fontSize: 11, fill: '#14b8a6' },
                    }}
                  />
                  {dunkelflauteSpans.map((sp, idx) => (
                    <ReferenceArea
                      key={idx}
                      yAxisId="ef"
                      x1={sp.start}
                      x2={sp.end}
                      fill={chartTheme.dunkelflauteFill}
                      fillOpacity={chartTheme.dunkelflauteOpacity}
                    />
                  ))}
                  <Tooltip
                    contentStyle={chartTheme.tooltipStyle}
                    labelStyle={chartTheme.tooltipLabelStyle}
                  />
                  <Legend wrapperStyle={chartTheme.legendStyle} />
                  <Area
                    yAxisId="load"
                    type="monotone"
                    dataKey="addedLoadGw"
                    name="New Electrified Load (GW)"
                    fill="#0f766e"
                    fillOpacity={0.16}
                    stroke="#0f766e"
                    strokeWidth={1.5}
                  />
                  <Line
                    yAxisId="ef"
                    type="monotone"
                    dataKey="mefGCo2Kwh"
                    name="Hourly Marginal EF (MEF)"
                    stroke="#be123c"
                    strokeWidth={2.2}
                    dot={false}
                  />
                  <Line
                    yAxisId="ef"
                    type="monotone"
                    dataKey="aefGCo2Kwh"
                    name="Hourly Average EF (AEF)"
                    stroke="#1d4ed8"
                    strokeWidth={1.8}
                    strokeDasharray="5 4"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Chart 2: ERA5 Renewable Capacity Factors + Merit-Order Dispatch Stack */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-950">
                  ERA5 Gridded Capacity Factors (<MathFormula tex="\mathrm{CF}_{\mathrm{wind}},\,\mathrm{CF}_{\mathrm{solar}}" />)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Computed via piecewise cubic wind curve &amp; NOCT thermal PV derating.
                </p>
              </div>
              <div className="h-[225px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sim.points} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                    <XAxis
                      dataKey="label"
                      stroke={chartTheme.axisStroke}
                      tick={{ fontSize: 10, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                      interval={3}
                    />
                    <YAxis
                      domain={[0, 1]}
                      stroke={chartTheme.axisStroke}
                      tick={{ fontSize: 10, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                    />
                    <Tooltip
                      formatter={(val, name) => [`${(Number(val ?? 0) * 100).toFixed(1)}%`, String(name ?? '')]}
                      contentStyle={chartTheme.tooltipStyle}
                      labelStyle={chartTheme.tooltipLabelStyle}
                    />
                    <Legend wrapperStyle={chartTheme.legendStyle} />
                    <Area type="monotone" dataKey="cfWind" name="Wind CF" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.14} strokeWidth={2} />
                    <Area type="monotone" dataKey="cfSolar" name="Solar PV CF" stroke="#d97706" fill="#d97706" fillOpacity={0.18} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-950">
                  Hourly Merit-Order Dispatch Stack (GW)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Wind &amp; Solar → Nuclear/Hydro → CCGT Gas → Coal peakers setting the margin.
                </p>
              </div>
              <div className="h-[225px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sim.points} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridStroke} />
                    <XAxis
                      dataKey="label"
                      stroke={chartTheme.axisStroke}
                      tick={{ fontSize: 10, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                      interval={3}
                    />
                    <YAxis
                      stroke={chartTheme.axisStroke}
                      tick={{ fontSize: 10, fill: chartTheme.axisTickFill, fontFamily: 'IBM Plex Mono' }}
                    />
                    <Tooltip
                      formatter={(val, name) => [`${Number(val ?? 0).toFixed(1)} GW`, String(name ?? '')]}
                      contentStyle={chartTheme.tooltipStyle}
                      labelStyle={chartTheme.tooltipLabelStyle}
                    />
                    <Legend wrapperStyle={chartTheme.legendStyle} />
                    <Area type="monotone" stackId="1" dataKey="baseloadGenGw" name="Nuclear/Hydro" stroke="#0f766e" fill="#0f766e" fillOpacity={0.65} />
                    <Area type="monotone" stackId="1" dataKey="windGenGw" name="Wind" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.65} />
                    <Area type="monotone" stackId="1" dataKey="solarGenGw" name="Solar PV" stroke="#d97706" fill="#d97706" fillOpacity={0.65} />
                    <Area type="monotone" stackId="1" dataKey="gasGenGw" name="CCGT Gas" stroke="#64748b" fill="#64748b" fillOpacity={0.55} />
                    <Area type="monotone" stackId="1" dataKey="coalGenGw" name="Coal" stroke="#334155" fill="#1e293b" fillOpacity={0.75} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

function PhysicsSlider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const sliderId = useId();
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs gap-2">
        <label htmlFor={sliderId} className="text-slate-700 cursor-pointer">
          {label}
        </label>
        <span className="font-mono tabular-nums font-medium text-slate-900">{display}</span>
      </div>
      <input
        id={sliderId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={display}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full sci-slider"
      />
    </div>
  );
}
